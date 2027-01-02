import { expect, it } from 'vitest';
import * as Blockly from 'blockly/core';
import { examples } from '../blockly/examples';
import { executingBlocks, generatePython } from '../blockly/pythonGenerator';
import { simulationStep } from '../runtime';
import { run } from './runTestProgram';
import { pythonExamples } from './examples';

function generate(example: keyof typeof examples) {
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(examples[example].state, workspace);
    return generatePython(workspace);
  } finally { workspace.dispose(); }
}

// Reference snapshots from the original runner. Stop sampling the line
// follower on the first successful step, before applying the next command.
const reference = [
  // example, environment, ticks, x, y, gyro, left/right encoder, distance
  ['empty', 'empty', 0, 30, 75, 0, 0, 0, 161.25],
  ['movement', 'empty', 120, 64.03392, 75, 0, 600, 600, 127.21608],
  ['distance', 'obstacle', 0, 30, 75, 0, 0, 0, 91.25],
  ['square', 'empty', 608, 30.52038, 74.49133, 361.73913, 3040, 1760, 160.73410],
  ['obstacle', 'obstacle', 270, 106.57632, 75, 0, 1350, 1350, 14.67368],
  ['line', 'line', 656, 150.16704, 95.32690, -1.13043, 2294, 2298, 41.08813],
] as const;

it.each(reference)('reproduces the %s example with and without tracing', async (
  name, environment, ticks, x, y, gyro, leftEncoder, rightEncoder, distance,
) => {
  const program = generate(name);
  const lines: number[] = [];
  const result = await run(program.source, environment, 1200, undefined, frame => {
    lines.push(frame.executionLocations[0]?.line);
  });
  const plain = await run(program.source, environment);
  expect(plain.executionLocations).toEqual([]);
  expect(plain.snapshot).toEqual(result.snapshot);
  expect(result.status, result.message).toBe(name === 'line' ? 'running' : 'finished');
  expect(result.output).toEqual(name === 'distance' ? ['Abstand in cm', '91.25'] : []);
  expect(result.snapshot).toMatchObject({
    left: name === 'line' ? 25 : 0, right: name === 'line' ? 45 : 0, collision: false,
    mission: name === 'line' || name === 'obstacle' ? 'Mission erfüllt' : 'Noch nicht erreicht',
  });
  expect(result.snapshot.sensors.map(sensor => sensor.color)).toEqual(Array(4).fill(name === 'obstacle' ? 'grün' : 'weiß'));
  const expected = { x, y, gyro, heading: gyro * Math.PI / 180, leftEncoder, rightEncoder, distance, time: ticks * simulationStep };
  for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
    expect(result.snapshot[key], key).toBeCloseTo(expected[key], 4);
  }
  expect(lines.every(line => program.sourceMap.has(line))).toBe(true);
  if (name === 'movement') {
    expect(program.source).toContain('mbot2.drive_speed(50, -50)');
    expect(lines).toEqual(Array(120).fill(6));
  }
  if (name === 'square') {
    const waits = [...program.sourceMap.keys()].filter(line => program.source.split('\n')[line - 1].includes('time.sleep'));
    expect(lines).toEqual(Array(4).fill([...Array(120).fill(waits[0]), ...Array(32).fill(waits[1])]).flat());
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
    const source = generatePython(workspace).source;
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

it('samples only user frames across nested calls and firmware waits', async () => {
  const lines: number[] = [];
  const result = await run('import time\ndef wait():\n    time.sleep_ms(50)\nwait()\ntime.sleep(0.02)',
    'empty', 20, undefined, frame => lines.push(frame.executionLocations[0].line));
  expect(lines).toEqual([3, 3, 3, 5, 5]);
  expect(result.executionLocations).toEqual([]);
});

it('bounds tight nested loops and output while tracking the user line', async () => {
  const result = await run('while True:\n    while True:\n        print("x" * 800)', 'empty', 3, undefined, () => {});
  expect(result.status).toBe('running');
  expect(result.executionLocations[0].line).toBeGreaterThanOrEqual(2);
  expect(result.output.length).toBeGreaterThan(300);
  expect(result.output.length).toBeLessThanOrEqual(3 * Math.floor(2 * 1024 * 1024 / 513));
  expect(result.output.every(line => line.length === 512)).toBe(true);
});

it('recovers in a clean VM after memory exhaustion', async () => {
  const failed = await run('secret = "a"\nprint(secret * 4000000)');
  expect(failed.message).toMatch(/Speicher.*MemoryError/);
  expect(failed.executionLocations).toEqual([{ filename: 'main.py', line: 2 }]);
  expect((await run('print(secret)')).message).toContain('NameError');
});

it('attributes a firmware error to the Blockly wait that called it', async () => {
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(examples.movement.state, workspace);
    const wait = workspace.getBlocksByType('robot_wait', false)[0];
    wait.getInputTargetBlock('SECONDS')!.setFieldValue(-1, 'NUM');
    const program = generatePython(workspace);
    const result = await run(program.source);
    expect(result.message).toContain('Wartezeit');
    expect(executingBlocks(program, result.executionLocations, result.errorType)).toEqual([wait.id]);
    expect(result.snapshot.left).toBe(0);
  } finally { workspace.dispose(); }
});

it.each(['blockly', 'python'])('runs the five concurrent %s examples through the same firmware', async mode => {
  function source(name: 'parallel' | 'counter' | 'driveButtons' | 'joystick' | 'monitor') {
    return mode === 'blockly' ? generate(name).source : pythonExamples[name].source;
  }
  const parallel = await run(source('parallel'), 'empty', 96);
  expect(parallel.output, parallel.message).toEqual(['1', '2']);
  expect(parallel.panel.leds).toEqual(Array(5).fill(0x00ff00));

  const counter = await run(source('counter'), 'empty', 32, () => 3);
  expect(counter.output, counter.message).toEqual(['1', '0']);
  expect(counter.panel.leds).toEqual(Array(5).fill(0));
  const buttons = [0, 1, 0, 2];
  const drive = await run(source('driveButtons'), 'empty', 6, () => buttons.shift() ?? 0);
  expect(drive.status).toBe('running');
  expect(drive.snapshot.leftEncoder).toBeCloseTo(8);
  expect(drive.snapshot.left).toBe(0);
  const keys = [4, 8, 16, 32, 64];
  const speeds: number[][] = [];
  const displays: string[] = [];
  await run(source('joystick'), 'empty', 6, () => keys.shift() ?? 0, frame => {
    speeds.push(frame.motors);
    displays.push(frame.panel.display);
  });
  expect(displays).toEqual(['', 'Vorwärts', 'Rückwärts', 'Links', 'Rechts', 'Stopp']);
  expect(speeds).toEqual([[0, 0], [40, -40], [-40, 40], [-25, -25], [25, 25], [0, 0]]);

  const monitor = await run(source('monitor'), 'obstacle', 500);
  expect(monitor.status, monitor.message).toBe('running');
  expect(monitor.snapshot).toMatchObject({ collision: false, left: 0, mission: 'Mission erfüllt' });
  expect(monitor.snapshot.right).toBeCloseTo(0);
  expect(monitor.panel.leds).toEqual(Array(5).fill(0xff0000));
});
