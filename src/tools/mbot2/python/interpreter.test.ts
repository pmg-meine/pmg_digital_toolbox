import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as Blockly from 'blockly/core';
import { examples } from '../blockly/examples';
import { generatePython } from '../blockly/pythonGenerator';
import { environments } from '../environments';
import { simulationStep } from '../runtime';
import { Simulation } from '../simulation';
import { applyFrame, readPins, type Frame } from './bridge';
import { runMicroPython } from './interpreter';
import { pythonExamples } from './examples';

const wasm = readFileSync(new URL('./runtime/micropython.wasm', import.meta.url));
beforeAll(() => vi.stubGlobal('self', { location: { href: '' } }));
afterAll(() => vi.unstubAllGlobals());

function generate(example: keyof typeof examples) {
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(examples[example].state, workspace);
    return generatePython(workspace);
  } finally { workspace.dispose(); }
}

async function run(source: string, environment = 'empty', limit = 1200, buttons = () => 0) {
  const robot = new Simulation(environments.find(item => item.id === environment)!);
  const output: string[] = [];
  let steps = 0;
  // Withhold the next clock tick to inspect an infinite program.
  let suspend: (frame: Frame) => void;
  const suspended = new Promise<Frame>(resolve => { suspend = resolve; });
  const result = runMicroPython(source, readPins(robot), async frame => {
    if (++steps >= limit || (environment === 'line' && robot.snapshot().mission === 'Mission erfüllt')) {
      suspend(frame);
      return new Promise<number[]>(() => {});
    }
    output.push(...frame.output);
    applyFrame(robot, frame);
    robot.step(simulationStep);
    return readPins(robot, buttons());
  }, wasm);
  const frame = await Promise.race([result, suspended]);
  output.push(...frame.output);
  applyFrame(robot, frame);
  return { ...frame, output, snapshot: robot.snapshot() };
}

it('runs the Blockly examples in the actual MicroPython VM', async () => {
  for (const name of ['empty', 'movement', 'distance', 'square', 'obstacle', 'line'] as const) {
    const source = generate(name);
    const result = await run(source, name === 'line' ? 'line' : 'obstacle');
    expect(result.status, source + result.message).toBe(name === 'line' ? 'running' : 'finished');
    if (name === 'movement') {
      expect(source).toContain('mbot2.drive_speed(50, -50)');
      expect(result.snapshot.time).toBeCloseTo(2);
      expect(result.snapshot.leftEncoder).toBeCloseTo(600);
      expect(result.snapshot.rightEncoder).toBeCloseTo(600);
    }
    if (name === 'distance') expect(result.output).toEqual(['Abstand in cm', '91.25']);
    if (name === 'obstacle') expect(result.snapshot.distance).toBeLessThan(15);
    if (name === 'line') {
      expect(result.snapshot.collision).toBe(false);
      expect(result.snapshot.mission).toBe('Mission erfüllt');
    }
  }
});

it('supports normal language constructs, exceptions and UTF-8 output', async () => {
  const result = await run(`
def quadrate(werte):
    return {x: x*x for x in werte}
try:
    print(quadrate([1, 2, 3])[3])
    raise ValueError("Grün")
except ValueError as fehler:
    print(fehler)
`);
  expect(result.output, result.message).toEqual(['9', 'Grün']);
});

it('maps EM2, power, measured angles, resets and simulated time', async () => {
  const result = await run(`
import mbot2, time, cyberpi
mbot2.drive_power(25, -25)
time.sleep_ms(1000)
print(mbot2.EM_get_angle(1), mbot2.EM_get_angle("EM2"))
cyberpi.timer.reset()
mbot2.straight(10)
mbot2.turn(90)
print(round(cyberpi.get_rotation("z")), cyberpi.timer.get() > 0)
mbot2.EM_reset_angle()
cyberpi.reset_rotation("z")
print(mbot2.EM_get_angle(2), cyberpi.get_yaw())
`);
  expect(result.output, result.message).toEqual(['300 -300', '-90 True', '0 -90']);
  expect(result.snapshot.x).toBeCloseTo(40 + Math.PI * 6.5 * 50 / 60);
  expect(result.snapshot.leftEncoder).toBe(0);
  expect(result.snapshot.gyro).toBe(0);
});

it('maps the four ground sensors in physical order', async () => {
  const result = await run(`
from mbuild import quad_rgb_sensor as q
for ch in ["L2", "L1", "R1", "R2"]:
    print(q.is_line(ch), q.get_gray(ch), q.get_color_sta(ch))
print(q.get_line_sta("all", 1), q.get_color(4), q.get_blue(1))
`, 'line');
  expect(result.output, result.message).toEqual(['False 100 white', 'True 0 black', 'True 0 black', 'False 100 white', '9 16777215 255']);
});

it('dispatches press edges, updates display and controls all five LEDs', async () => {
  const result = await run(pythonExamples.buttons.source, 'empty', 5, () => 1);
  expect(result.output, result.message).toEqual(['Taste A']);
  expect(result.panel).toEqual({ display: 'Rot', leds: Array(5).fill(0xff0000) });
});

it('yields even in a tight loop with no sleep', async () => {
  expect((await run('while True: pass', 'empty', 4)).snapshot.time).toBeCloseTo(3 / 60);
});

it.each(['js', 'jsffi', 'os', 'socket', 'uctypes', 'machine', 'ffi'])('excludes host module %s', async name => {
  const result = await run('x = 0\nimport ' + name);
  expect(result.status).toBe('error');
  expect(result.message).toContain('Zeile 2');
  expect(result.message).toContain('ImportError');
});

it('reports a syntax error with its location', async () => {
  expect((await run('if True\n    pass')).message).toContain('Zeile 1');
});

it('has no filesystem and preserves a useful line number inside a handler', async () => {
  const result = await run('import event\n@event.start\ndef run():\n    open("main.py")');
  expect(result.message).toContain('Zeile 4');
  expect(result.message).toContain('NameError');
});

it('supports independent motors, joystick polling and bounded output', async () => {
  const result = await run(`
import mbot2, cyberpi, time
mbot2.EM_set_speed(450, "em1")
mbot2.EM_set_speed(-50, "em2")
time.sleep(0.1)
print(mbot2.EM_get_speed(1), mbot2.EM_get_speed(2))
mbot2.EM_stop(1)
print(mbot2.EM_get_speed(1), mbot2.EM_get_speed(2))
print(cyberpi.controller.is_press("up"))
cyberpi.console.println("Grüße")
print("x" * 800)
`, 'empty', 60, () => 4);
  expect(result.output.slice(0, 4), result.message).toEqual(['200 -50', '0 -50', 'True', 'Grüße']);
  expect(result.output[4]).toHaveLength(512);
  expect(result.panel.display).toBe('Grüße\n');
  expect(result.snapshot.left).toBe(0);
  expect(result.snapshot.right).toBe(0);
});

it('survives repeated allocations across clock ticks', async () => {
  const result = await run(`
import time, math
for i in range(5000):
    text = "abc" * 750
    if i % 200 == 0:
        time.sleep(0.01)
print(len(text), round(math.degrees(math.pi)))
`);
  expect(result.output, result.message).toEqual(['2250 180']);
});

it('uses MicroPython-compatible arithmetic, variables and German colour names', async () => {
  const workspace = new Blockly.Workspace();
  try {
    const variable = workspace.getVariableMap().createVariable('messwert');
    const start = workspace.newBlock('robot_start');
    const change = workspace.newBlock('math_change');
    change.setFieldValue(variable.getId(), 'VAR');
    const number = workspace.newBlock('math_number');
    number.setFieldValue(5, 'NUM');
    change.getInput('DELTA')!.connection!.connect(number.outputConnection!);
    start.nextConnection!.connect(change.previousConnection!);
    const get = workspace.newBlock('variables_get');
    get.setFieldValue(variable.getId(), 'VAR');
    let previous = change;
    for (const value of [get, workspace.newBlock('robot_color'), workspace.newBlock('robot_brightness')]) {
      const print = workspace.newBlock('text_print');
      print.getInput('TEXT')!.connection!.connect(value.outputConnection!);
      previous.nextConnection!.connect(print.previousConnection!);
      previous = print;
    }
    const source = generatePython(workspace);
    const result = await run(source);
    expect(result.output, source + result.message).toEqual(['5', 'weiß', '255']);
  } finally { workspace.dispose(); }
});

it('accepts named and abbreviated colours and only exposes the attached sensor', async () => {
  const result = await run(`
from mbuild import quad_rgb_sensor as q
print(q.is_color("k", "any"), q.is_color("white", "L2"))
q.get_gray("R2", 2)
`, 'line');
  expect(result.output).toEqual(['True True']);
  expect(result.message).toContain('Sensor 1');
});

it('runs the text editor examples against the same missions', async () => {
  for (const name of ['movement', 'obstacle', 'line'] as const) {
    const result = await run(pythonExamples[name].source, name === 'movement' ? 'empty' : name);
    expect(result.status, result.message).not.toBe('error');
    expect(result.snapshot.collision).toBe(false);
    if (name === 'movement') expect(result.snapshot.time).toBeCloseTo(2);
    else expect(result.snapshot.mission).toBe('Mission erfüllt');
  }
});
