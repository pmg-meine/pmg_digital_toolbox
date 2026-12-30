import { expect, it } from 'vitest';
import * as Blockly from 'blockly/core';
import { examples } from './examples';
import { generateProgram } from './generator';
import { decodeProgram, encodeProgram } from './serialization';
import { RobotProgram, type ProgramFeedback } from './program';
import { environments } from '../environments';
import { Simulation } from '../simulation';
import { SimulationRuntime, simulationStep } from '../runtime';

function codeFor(example: keyof typeof examples) {
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(examples[example].state, workspace);
    const code = generateProgram(workspace);
    const restored = decodeProgram(encodeProgram(workspace));
    Blockly.serialization.workspaces.load(restored, workspace);
    expect(generateProgram(workspace)).toBe(code);
    return code;
  } finally { workspace.dispose(); }
}
function setup(code: string, environment = 'empty') {
  const simulation = new Simulation(environments.find(item => item.id === environment)!);
  const runtime = new SimulationRuntime(simulation);
  let feedback: ProgramFeedback;
  const program = new RobotProgram(value => { feedback = value; });
  program.start(code);
  const advance = (seconds: number, interval = simulationStep) => {
    for (let time = 0; time < seconds - 1e-9; time += interval) {
      if (!runtime.advance(interval, program.tick, () => program.status === 'running')) break;
    }
  };
  return { simulation, program, advance, feedback: () => feedback };
}
it('serializes every example and generates runnable ES5 code', () => {
  for (const example of Object.keys(examples) as (keyof typeof examples)[]) {
    expect(setup(codeFor(example)).program.status).toBe('running');
  }
});
it('executes a movement example using simulated waiting and stops on completion', () => {
  const run = setup(codeFor('movement'));
  run.advance(1);
  expect(run.simulation.snapshot().left).toBe(50);
  expect(run.feedback().block).toBeTruthy();
  run.program.pause();
  const paused = run.simulation.snapshot();
  run.advance(5);
  expect(run.simulation.snapshot()).toEqual(paused);
  run.program.resume();
  run.advance(2);
  expect(run.program.status).toBe('finished');
  expect(run.simulation.snapshot().left).toBe(0);
  expect(run.simulation.snapshot().time).toBeCloseTo(2);
});
it('runs the square example with deterministic scheduling', () => {
  const a = setup(codeFor('square'));
  const b = setup(codeFor('square'));
  a.advance(15);
  b.advance(15, 1 / 30);
  expect(a.program.status).toBe('finished');
  expect(a.simulation.snapshot()).toEqual(b.simulation.snapshot());
  expect(a.simulation.snapshot().x).toBeCloseTo(30, -1);
  expect(a.simulation.snapshot().y).toBeCloseTo(75, -1);
});
it('stops at the obstacle using sensor polling', () => {
  const run = setup(codeFor('obstacle'), 'obstacle');
  run.advance(12);
  expect(run.program.status).toBe('finished');
  expect(run.simulation.snapshot().collision).toBe(false);
  expect(run.simulation.snapshot().distance).toBeLessThan(15);
  expect(run.simulation.snapshot().mission).toBe('Mission erfüllt');
});
it('follows the curved line with only ground sensor readings', () => {
  const run = setup(codeFor('line'), 'line');
  for (let i = 0; i < 16 * 60; i++) {
    run.advance(simulationStep);
    if (run.simulation.snapshot().mission === 'Mission erfüllt') break;
  }
  expect(run.simulation.snapshot().mission).toBe('Mission erfüllt');
  expect(run.simulation.snapshot().collision).toBe(false);
});
it('bounds infinite loops, validates arguments and cancels pending waits', () => {
  const loop = setup('var i = 0; while (true) { i++; }');
  loop.advance(1);
  expect(loop.simulation.getTimeSeconds()).toBeCloseTo(1);
  expect(loop.program.status).toBe('running');
  const error = setup('setMotors(50, 50); setMotor("unknown", 40);');
  error.advance(1);
  expect(error.program.status).toBe('error');
  expect(error.simulation.snapshot().left).toBe(0);
  const wait = setup('setMotors(50, 50); waitSeconds(10);');
  wait.advance(1);
  wait.program.stop(wait.simulation);
  wait.advance(1);
  expect(wait.simulation.snapshot().left).toBe(0);
  expect(wait.program.status).toBe('stopped');
});
it('rejects unsupported blocks and ignores disconnected blocks', () => {
  expect(() => decodeProgram(JSON.stringify({ version: 1, workspace: { blocks: { blocks: [{ type: 'unknown' }] } } }))).toThrow();
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(examples.empty.state, workspace);
    workspace.newBlock('robot_forward');
    expect(generateProgram(workspace)).not.toContain('forward(');
  } finally { workspace.dispose(); }
});

it('executes variables, individual motors and sensor resets', () => {
  const run = setup(`
    var speed = 25;
    repeatMovement: for (var index = 0; index < 2; index++) {
      speed = numericAdd(speed, 5);
      setMotor("left", speed);
      setMotor("right", speed);
      waitSeconds(0.5);
    }
    if (groundBrightness("0") === 255 && groundColor("0") === "weiß" &&
        !groundLine("0") && encoder("left") > 0) {
      resetEncoder("left");
      resetGyro();
    }
  `);
  run.advance(2);
  expect(run.program.status).toBe('finished');
  expect(run.simulation.snapshot().leftEncoder).toBe(0);
  expect(run.simulation.snapshot().rightEncoder).toBeGreaterThan(0);
});

it('treats imported block IDs as data and rejects non-numeric addition', () => {
  const workspace = new Blockly.Workspace();
  try {
    const start = workspace.newBlock('robot_start');
    const stop = workspace.newBlock('robot_stop', "x'); setMotors(200, 200); //");
    start.nextConnection!.connect(stop.previousConnection!);
    const code = generateProgram(workspace);
    const run = setup(code);
    run.advance(1);
    expect(run.program.status).toBe('finished');
    expect(run.simulation.getTimeSeconds()).toBe(0);
  } finally { workspace.dispose(); }
  const invalid = setup('setMotors(20, 20); numericAdd("a", "b");');
  invalid.advance(1);
  expect(invalid.program.status).toBe('error');
  expect(invalid.simulation.snapshot().left).toBe(0);
});

it('keeps browser and wall-clock APIs outside the supported runtime', () => {
  const run = setup(`
    if (typeof document !== 'undefined' || typeof window.document !== 'undefined' ||
        typeof fetch !== 'undefined' || typeof Date !== 'undefined' ||
        typeof setTimeout !== 'undefined') {
      setMotors(100, 100);
      waitSeconds(10);
    }
  `);
  run.advance(1);
  expect(run.program.status).toBe('finished');
  expect(run.simulation.getTimeSeconds()).toBe(0);
});

it('generates standard variable assignment, change and comparison blocks', () => {
  const workspace = new Blockly.Workspace();
  try {
    const number = (value: number) => ({ block: { type: 'math_number', fields: { NUM: value } } });
    const variable = { id: 'speed-id' };
    Blockly.serialization.workspaces.load({
      variables: [{ name: 'Geschwindigkeit', id: variable.id }],
      blocks: { languageVersion: 0, blocks: [{
        type: 'robot_start', next: { block: {
          type: 'variables_set', fields: { VAR: variable }, inputs: { VALUE: number(20) },
          next: { block: {
            type: 'math_change', fields: { VAR: variable }, inputs: { DELTA: number(10) },
            next: { block: {
              type: 'controls_if', inputs: {
                IF0: { block: { type: 'logic_compare', fields: { OP: 'EQ' }, inputs: {
                  A: { block: { type: 'variables_get', fields: { VAR: variable } } }, B: number(30),
                } } },
                DO0: { block: { type: 'robot_forward', inputs: {
                  SPEED: { block: { type: 'variables_get', fields: { VAR: variable } } },
                }, next: { block: { type: 'robot_wait', inputs: { SECONDS: number(1) } } } } },
              },
            } },
          } },
        } },
      }] },
    }, workspace);
    const code = generateProgram(workspace);
    const restored = decodeProgram(encodeProgram(workspace));
    Blockly.serialization.workspaces.load(restored, workspace);
    expect(generateProgram(workspace)).toBe(code);
    const run = setup(code);
    run.advance(0.5);
    expect(run.simulation.snapshot().left).toBe(30);
    run.advance(1);
    expect(run.program.status).toBe('finished');
  } finally { workspace.dispose(); }
});

it('rejects imported if mutators that could allocate an unbounded number of blocks', () => {
  const file = { version: 1, workspace: { blocks: { blocks: [{
    type: 'robot_start', next: { block: { type: 'controls_if', extraState: { elseIfCount: 1e9 } } },
  }] } } };
  expect(() => decodeProgram(JSON.stringify(file))).toThrow('Ungültige Blockerweiterung');
});

it('serializes print blocks and sends text and live readings only to the program output', () => {
  const code = codeFor('distance');
  expect(code).toContain('printValue(distance())');
  expect(code).not.toContain('alert(');
  const run = setup(code, 'obstacle');
  run.advance(1);
  expect(run.feedback().output).toEqual(['Abstand in cm', '91.25']);
  expect(run.program.status).toBe('finished');
});

it('bounds output from a printing loop and retains it across pause and stop until a new run', () => {
  const run = setup('var i = 0; while (true) { printValue(i++); }');
  run.advance(1);
  const output = run.feedback().output!;
  expect(output).toHaveLength(100);
  expect(run.feedback().outputCount).toBe(Number(output[99]) + 1);
  expect(Number(output[99]) - Number(output[0])).toBe(99);
  run.program.pause();
  expect(run.feedback().output).toEqual(output);
  run.program.stop(run.simulation);
  expect(run.feedback().output).toEqual(output);
  run.program.start('printValue(false); printValue("' + 'x'.repeat(600) + '");');
  run.advance(1);
  expect(run.feedback().output).toEqual(['false', 'x'.repeat(511) + '…']);
  expect(run.feedback().outputCount).toBe(2);
});
