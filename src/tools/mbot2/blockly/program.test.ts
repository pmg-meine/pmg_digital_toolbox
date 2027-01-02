import { expect, it } from 'vitest';
import * as Blockly from 'blockly/core';
import { examples } from './examples';
import { executingBlocks, generatePython } from './pythonGenerator';
import { decodeProgram, encodeProgram } from './serialization';
import { run } from '../python/runTestProgram';

it.each(Object.keys(examples) as (keyof typeof examples)[])('round trips %s without changing source or mappings', example => {
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(examples[example].state, workspace);
    const program = generatePython(workspace);
    expect(program.source).toMatchSnapshot();
    expect(generatePython(workspace)).toEqual(program);
    Blockly.serialization.workspaces.load(decodeProgram(encodeProgram(workspace)), workspace);
    expect(generatePython(workspace)).toEqual(program);
  } finally { workspace.dispose(); }
});

it('rejects unsupported blocks and ignores disconnected blocks', () => {
  expect(() => decodeProgram(JSON.stringify({ version: 1, workspace: { blocks: { blocks: [{ type: 'unknown' }] } } }))).toThrow();
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(examples.empty.state, workspace);
    workspace.newBlock('robot_forward');
    expect(generatePython(workspace).source).not.toContain('forward(');
  } finally { workspace.dispose(); }
});

it('generates standard variable assignment, change and comparison blocks', async () => {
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
    const { source, sourceMap } = generatePython(workspace);
    const restored = decodeProgram(encodeProgram(workspace));
    Blockly.serialization.workspaces.load(restored, workspace);
    expect(generatePython(workspace).source).toBe(source);
    expect(source).not.toContain('import numbers');
    const mapped = source.split('\n').map((_, i) => workspace.getBlockById(sourceMap.get(i + 1)?.blockId ?? '')?.type);
    expect(mapped.filter(Boolean)).toEqual([
      'robot_start', 'robot_start', 'variables_set', 'math_change', 'controls_if', 'robot_forward', 'robot_wait',
    ]);
    const result = await run(source);
    expect(result.status, result.message).toBe('finished');
    expect(result.snapshot.leftEncoder).toBeCloseTo(180);
  } finally { workspace.dispose(); }
});

it('rejects imported if mutators that could allocate an unbounded number of blocks', () => {
  const file = { version: 1, workspace: { blocks: { blocks: [{
    type: 'robot_start', next: { block: { type: 'controls_if', extraState: { elseIfCount: 1e9 } } },
  }] } } };
  expect(() => decodeProgram(JSON.stringify(file))).toThrow('Ungültige Blockerweiterung');
});

type State = Blockly.serialization.blocks.State;
const input = (type: string, fields = {}, inputs = {}) => ({ block: { type, fields, inputs } });
const number = (NUM: number) => input('math_number', { NUM });
const print = (TEXT: { block: State }) => input('text_print', {}, { TEXT }).block;

function generate(...statements: State[]) {
  const workspace = new Blockly.Workspace();
  try {
    const start = [{ type: 'robot_start', id: 'entry' }, ...statements].reduceRight<State>(
      (next, current) => ({ ...current, next: { block: next } }), { type: 'robot_stop' });
    Blockly.serialization.workspaces.load({ blocks: { blocks: [start] } }, workspace);
    return generatePython(workspace);
  } finally { workspace.dispose(); }
}

it('maps formatted nested branches and empty bodies without leaking imported IDs', async () => {
  const id = "x');\n# Hallo 💡";
  const program = generate({
    type: 'controls_repeat_ext', id: 'outer', inputs: {
      TIMES: number(2),
      DO: { block: { type: 'controls_if', id: 'branch', extraState: { hasElse: true }, inputs: {
        IF0: input('logic_boolean', { BOOL: 'FALSE' }),
        ELSE: { block: { id, type: 'robot_wait', inputs: { SECONDS: number(0.02) } } },
      } } },
    },
  }, print(input('robot_color')));
  expect(program.source).not.toContain(id);
  expect(program.source).not.toContain('\0');
  const lines = program.source.split('\n');
  const owner = (text: string) => program.sourceMap.get(lines.findIndex(line => line.includes(text)) + 1)?.blockId;
  expect(owner('import event')).toBeUndefined();
  expect(owner('farben =')).toBeUndefined();
  expect(owner('@event')).toBe('entry');
  expect(owner('def on_start')).toBe('entry');
  expect(owner('for ')).toBe('outer');
  expect(owner('if ')).toBe('branch');
  expect(owner('pass')).toBe('branch');
  expect(owner('else:')).toBe('branch');
  expect(owner('time.sleep')).toBe(id);
  const hits: string[] = [];
  const result = await run(program.source, 'empty', 10, undefined, frame => {
    hits.push(...executingBlocks(program, frame.executionLocations, frame.errorType));
  });
  expect(result.status, result.message).toBe('finished');
  expect(hits).toEqual([id, id, id, id]);
  expect(executingBlocks(program, [{ filename: 'event', line: 5 }, { filename: 'main.py', line: 1 }], '')).toEqual([]);
});

it('highlights a nested expression on division by zero', async () => {
  const division = { block: { id: 'divide', type: 'math_arithmetic', fields: { OP: 'DIVIDE' },
    inputs: { A: number(1), B: number(0) } } };
  const program = generate({ type: 'robot_forever', inputs: { DO: { block: print(division) } } });
  const result = await run(program.source);
  expect(result.message).toMatch(/null.*ZeroDivisionError/);
  expect(executingBlocks(program, result.executionLocations, result.errorType)).toEqual(['divide']);
});

it('keeps a tight nested Blockly loop interruptible and mapped', async () => {
  const program = generate({ type: 'robot_forever', id: 'outer', inputs: {
    DO: { block: { type: 'robot_forever', id: 'inner' } },
  } });
  const result = await run(program.source, 'empty', 4, undefined, () => {});
  expect(result.status).toBe('running');
  expect(result.snapshot.time).toBeCloseTo(3 / 60);
  expect(executingBlocks(program, result.executionLocations, result.errorType)).toEqual(['inner']);
});

it('executes arithmetic, trigonometry and rounding with MicroPython semantics', async () => {
  const program = generate(
    print(input('math_arithmetic', { OP: 'DIVIDE' }, { A: number(5), B: number(2) })),
    print(input('math_round', { OP: 'ROUND' }, { NUM: number(2.5) })),
    print(input('math_trig', { OP: 'SIN' }, { NUM: number(90) })),
    print(input('math_single', { OP: 'ROOT' }, { NUM: number(9) })),
    print(input('text', { TEXT: '  Grüße "💡"  ' })),
  );
  expect(program.sourceMap.has(program.source.split('\n').findIndex(line => line.includes('import math')) + 1)).toBe(false);
  const result = await run(program.source);
  expect(result.output, result.message).toEqual(['2.5', '2', '1.0', '3.0', '  Grüße "💡"  ']);
});

it('uses forward-positive wheels, mirrored encoders, gyro reset and simulated seconds', async () => {
  const program = generate(
    input('robot_motor', { MOTOR: 'left' }, { SPEED: number(50) }).block,
    input('robot_motor', { MOTOR: 'right' }, { SPEED: number(-50) }).block,
    input('robot_wait', {}, { SECONDS: number(0.5) }).block,
    print(input('robot_encoder', { MOTOR: 'left' })),
    print(input('robot_encoder', { MOTOR: 'right' })),
    print(input('robot_gyro')),
    input('robot_reset_encoder', { MOTOR: 'right' }).block,
    input('robot_reset_gyro').block,
    print(input('robot_time')),
    input('robot_backward', {}, { SPEED: number(50) }).block,
    input('robot_wait', {}, { SECONDS: number(0.5) }).block,
  );
  const result = await run(program.source);
  const [left, right, angle, time] = result.output.map(Number);
  expect([left, right], result.message).toEqual([150, -150]);
  expect(angle).toBeCloseTo(85, 0);
  expect(time).toBeCloseTo(0.5);
  expect(result.snapshot.gyro).toBeCloseTo(0);
  expect(result.snapshot.rightEncoder).toBeCloseTo(-150);
});

it('accepts empty drafts, unlocks saved starts and requires an event only when generating', () => {
  const workspace = new Blockly.Workspace();
  try {
    const load = () => Blockly.serialization.workspaces.load(decodeProgram(encodeProgram(workspace)), workspace);
    load();
    expect(() => generatePython(workspace)).toThrow('mindestens einen Ereignisblock');
    workspace.newBlock('robot_start').setDeletable(false);
    load();
    expect(workspace.getTopBlocks(false)[0].isDeletable()).toBe(true);
    workspace.clear();
    workspace.newBlock('robot_stop');
    load();
    expect(() => generatePython(workspace)).toThrow('mindestens einen Ereignisblock');
    workspace.newBlock('robot_button');
    workspace.newBlock('robot_button');
    workspace.newBlock('robot_joystick').setFieldValue('middle', 'KEY');
    const before = generatePython(workspace);
    expect(before.source).not.toContain('EM_stop');
    expect(before.source).toContain('@event.is_press("a")\ndef on_button_a_1():\n    pass');
    expect(before.source).toContain('def on_button_a_2():');
    expect(before.source).toContain('@event.is_press("middle")\ndef on_joystick_middle_1():');
    workspace.getTopBlocks(false)[1].moveBy(300, 400);
    load();
    expect(generatePython(workspace)).toEqual(before);
    expect(new Set([...before.sourceMap.values()].map(item => item.blockId)).size).toBe(3);
  } finally { workspace.dispose(); }
});

it('reserves generated handler and module names and shares only one set of definitions', async () => {
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(examples.counter.state, workspace);
    for (const name of ['on_start_1', 'event', 'on_button_a_1', 'farben']) {
      const variables = workspace.getVariableMap();
      variables.renameVariable(variables.getVariableById('shared')!, name);
      const { source, sourceMap } = generatePython(workspace);
      expect(source.match(/ = None/g)).toHaveLength(1);
      expect(source.match(/    global /g)).toHaveLength(2);
      expect(source.match(/import event/g)).toHaveLength(1);
      const lines = source.split('\n');
      lines.forEach((line, index) => {
        if (line.includes('global ') || line.includes('None')) expect(sourceMap.has(index + 1)).toBe(false);
        if (line.startsWith('def ')) expect(sourceMap.get(index + 1)).toEqual(sourceMap.get(index));
      });
      const result = await run(source, 'empty', 35, () => 1);
      expect(result.output, source + result.message).toEqual(['1', '0']);
    }
  } finally { workspace.dispose(); }
});

it('maps concurrent waits and a failing nested call in another event stack', async () => {
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(examples.parallel.state, workspace);
    const entries = workspace.getTopBlocks(false);
    const [first, second] = entries.map(entry => entry.getDescendants(false).find(b => b.type === 'robot_wait')!);
    const third = workspace.newBlock('robot_button');
    const loop = workspace.newBlock('robot_forever');
    const wait = workspace.newBlock('robot_wait');
    const duration = workspace.newBlock('math_number');
    duration.setFieldValue(-1, 'NUM');
    wait.getInput('SECONDS')!.connection!.connect(duration.outputConnection!);
    third.nextConnection!.connect(loop.previousConnection!);
    loop.getInput('DO')!.connection!.connect(wait.previousConnection!);
    const program = generatePython(workspace);
    const frames: string[][] = [];
    const result = await run(program.source, 'empty', 5, () => 1, frame => {
      frames.push(executingBlocks(program, frame.executionLocations));
    });
    expect(frames).toEqual([[first.id, second.id]]);
    expect(result.message).toMatch(/Ereignis 3.*Wartezeit/);
    expect(executingBlocks(program, result.executionLocations)).toEqual([wait.id]);
  } finally { workspace.dispose(); }
});

it('reads the held joystick and writes and clears the CyberPi display independently of print', async () => {
  const workspace = new Blockly.Workspace();
  try {
    const start = workspace.newBlock('robot_joystick');
    start.setFieldValue('right', 'KEY');
    const display = workspace.newBlock('robot_display');
    const pressed = workspace.newBlock('robot_pressed');
    pressed.setFieldValue('right', 'KEY');
    display.getInput('TEXT')!.connection!.connect(pressed.outputConnection!);
    start.nextConnection!.connect(display.previousConnection!);
    const clear = workspace.newBlock('robot_button');
    clear.nextConnection!.connect(workspace.newBlock('robot_clear_display').previousConnection!);

    const program = generatePython(workspace);
    Blockly.serialization.workspaces.load(decodeProgram(encodeProgram(workspace)), workspace);
    expect(generatePython(workspace)).toEqual(program);
    const keys = [32, 32, 0, 1];
    const screens: string[] = [];
    const result = await run(program.source, 'empty', 5, () => keys.shift() ?? 0,
      frame => screens.push(frame.panel.display));
    expect(screens, result.message).toEqual(['', 'True', 'True', 'True', '']);
    expect(result.output).toEqual([]);
  } finally { workspace.dispose(); }
});

const autorender = 'cyberpi.screen.enable_autorender()';

it('prepares drawing once before all entries in a saved multi-stack project', async () => {
  const workspace = new Blockly.Workspace();
  try {
    const stacks = ['robot_pixel', 'robot_shape_line'].map((type, i) => ({
      type: 'robot_start', deletable: false, next: { block: {
        type: 'controls_repeat_ext', inputs: {
          TIMES: number(2), DO: { block: { type, id: 'draw' + i, next: {
            block: { type: 'robot_wait', id: 'wait' + i, inputs: { SECONDS: number(0.1) } },
          } } },
        },
      } },
    }));
    const saved = JSON.stringify({ version: 1, workspace: { blocks: { languageVersion: 0, blocks: stacks } } });
    Blockly.serialization.workspaces.load(decodeProgram(saved), workspace);
    const program = generatePython(workspace);
    const lines = program.source.split('\n');
    expect(lines.filter(line => line.includes(autorender))).toEqual([autorender]);
    expect(lines.indexOf(autorender)).toBeLessThan(lines.indexOf('@event.start'));
    expect(program.sourceMap.has(lines.indexOf(autorender) + 1)).toBe(false);
    expect(program.source).not.toContain('screen.render()');
    for (const [i, code] of ['cyberpi.screen.set_pixel(', 'zeichne_form("Linie"'].entries()) {
      const line = lines.findIndex(line => line.includes(code)) + 1;
      expect(program.sourceMap.get(line)?.blockId).toBe('draw' + i);
    }
    const active: string[][] = [];
    const result = await run(program.source, 'empty', 60, undefined, frame => {
      active.push(executingBlocks(program, frame.executionLocations));
    });
    expect(result.status, result.message).toBe('finished');
    expect(active).toContainEqual(['wait0', 'wait1']);
  } finally { workspace.dispose(); }
});

it('initialises an event-only drawing program and ignores disconnected graphics', async () => {
  const workspace = new Blockly.Workspace();
  try {
    const right = workspace.newBlock('robot_joystick');
    right.setFieldValue('right', 'KEY');
    const pixel = workspace.newBlock('robot_pixel');
    expect(generatePython(workspace).source).not.toContain(autorender);
    right.nextConnection!.connect(pixel.previousConnection!);
    const { source } = generatePython(workspace);
    expect(source.split(autorender)).toHaveLength(2);
    expect(source.indexOf(autorender)).toBeLessThan(source.indexOf('@event.is_press'));
    let tick = 0;
    const result = await run(source, 'empty', 8, () => ++tick === 3 ? 32 : 0);
    expect(result.screen!.pixels[0]).toBe(0xffffff);
  } finally { workspace.dispose(); }
});

it('leaves text, LED, chart, table, colour and read-only programs alone', () => {
  const program = generate(
    input('robot_console').block, input('robot_display').block, input('robot_led_color').block,
    input('robot_line_add').block, input('robot_bar_add').block, input('robot_cell').block,
    print(input('robot_pen_x')), print(input('robot_pixel_value')), print(input('robot_rgb')),
  );
  expect(program.source).not.toContain(autorender);
});

it('respects manual Blockly frame boundaries and an explicit later return to automatic mode', async () => {
  const mode = (MODE: string) => input('robot_auto', { MODE }).block;
  const fill = (NAME: string) => input('robot_fill', {}, { COLOR: input('robot_paint', { NAME }) }).block;
  const wait = input('robot_wait', {}, { SECONDS: number(0.1) }).block;
  const { source } = generate(mode('off'), fill('red'), wait, input('robot_render').block,
    fill('green'), wait, mode('on'), wait, fill('blue'), wait);
  expect(source.split('\n').filter(line => line.includes('cyberpi.screen.'))).toEqual([
    autorender, '    cyberpi.screen.disable_autorender()', '    cyberpi.screen.render()', '    ' + autorender,
  ]);
  const frames: number[] = [];
  const result = await run(source, 'empty', 60, undefined, frame => {
    if (frame.screen?.pixels) frames.push(frame.screen.pixels[0]);
  });
  expect(result.status, result.message).toBe('finished');
  expect(frames).toEqual([0xff0000, 0x00ff00, 0x0000ff]);
});
