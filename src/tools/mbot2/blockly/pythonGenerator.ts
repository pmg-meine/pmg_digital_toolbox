import { Names, type Block, type Workspace } from 'blockly/core';
import { pythonGenerator, PythonGenerator, Order } from 'blockly/python';
import { graphicBlocks } from './graphics';
import shapes from '../python/display/shapes.py?raw';
import { programEntries } from './blocks';
import type { ExecutionLocation } from '../program';

interface Statement {
  readonly blockId: string;
  readonly divisionId?: string;
}

export interface GeneratedProgram {
  readonly source: string;
  readonly sourceMap: ReadonlyMap<number, Statement>;
}

// Blockly formats nested statements before their parent, then appends siblings
// in scrub_. Tag statement boundaries here so indentation, comments and imports
// can still change. Only indices enter the formatter, never workspace IDs.
class MappedGenerator extends PythonGenerator {
  readonly statements: Statement[] = [];

  requireAutorender() {
    // Blockly collects definitions once per program, before all event decorators.
    this.definitions_.autorender = 'cyberpi.screen.enable_autorender()';
  }

  handlerName(name: string) {
    return this.nameDB_!.getDistinctName(name, Names.NameType.PROCEDURE);
  }

  override scrub_(block: Block, code: string, thisOnly?: boolean): string {
    if (block.outputConnection) return super.scrub_(block, code, thisOnly);

    const divisions = block.getChildren(false)
      .filter(child => child.outputConnection)
      .flatMap(child => child.getDescendants(false))
      .filter(child => child.type === 'math_arithmetic' && child.getFieldValue('OP') === 'DIVIDE');
    const index = this.statements.length;
    this.statements.push({ blockId: block.id, divisionId: divisions.length === 1 ? divisions[0].id : undefined });
    return super.scrub_(block, `\0${index}\n${code}\0\n`, thisOnly);
  }
}

const generator = new MappedGenerator();
Object.assign(generator.forBlock, pythonGenerator.forBlock);

generator.addReservedWords('event,time,cyberpi,mbot2,mbuild,on_start,farben,math,zeichenstil,zeichne_form,pixelfarbe');
generator.INDENT = '    ';

function value(block: Block, name: string) {
  return generator.valueToCode(block, name, Order.NONE) || '0';
}

// Keep the sign visible for expressions, but emit ordinary signed literals
// for the simple numeric inputs students see in their first program.
function mirroredSpeed(block: Block, input: string) {
  const speed = value(block, input);
  if (block.getInputTargetBlock(input)?.type === 'math_number' && Number.isFinite(Number(speed))) {
    return String(-Number(speed));
  }
  return `-(${speed})`;
}

function port(block: Block) {
  return block.getFieldValue('MOTOR') === 'left' ? '"EM1"' : '"EM2"';
}

function sensor(block: Block) {
  const name = ['L2', 'L1', 'R1', 'R2'][Number(block.getFieldValue('SENSOR'))];
  return `"${name}", 1`;
}

function statement(type: string, code: (block: Block) => string) {
  generator.forBlock[type] = block => code(block) + '\n';
}

function reading(type: string, code: (block: Block) => string) {
  generator.forBlock[type] = block => [code(block), Order.FUNCTION_CALL];
}

// Keep embedded newlines and control characters inside one literal.
generator.forBlock.text = block => [JSON.stringify(block.getFieldValue('TEXT')), Order.ATOMIC];

for (const item of graphicBlocks) {
  const register = item.output ? reading : statement;
  register(item.type, block => {
    if (item.draws) generator.requireAutorender();
    const args = item.inputs.map(input => {
      if (input.kind === 'choice') {
        const selected = block.getFieldValue(input.name);
        return input.options.find(([, id]) => id === selected)?.[1] ?? input.options[0][1];
      }
      if (input.kind === 'Colour' && !block.getInputTargetBlock(input.name)) return '(255, 255, 255)';
      return value(block, input.name);
    });
    return item.python(...args);
  });
}

statement('robot_display', b => `cyberpi.display.show_label(str(${value(b, 'TEXT')}), 16, "center")`);
statement('robot_clear_display', () => 'cyberpi.display.clear()');
reading('robot_pressed', b => `cyberpi.controller.is_press(${JSON.stringify(b.getFieldValue('KEY'))})`);
statement('robot_led', b => {
  switch (b.getFieldValue('COLOR')) {
    case 'red': return 'cyberpi.led.on(255, 0, 0)';
    case 'green': return 'cyberpi.led.on(0, 255, 0)';
    case 'blue': return 'cyberpi.led.on(0, 0, 255)';
    default: return 'cyberpi.led.off()';
  }
});
statement('robot_motors', b => `mbot2.drive_speed(${value(b, 'LEFT')}, ${mirroredSpeed(b, 'RIGHT')})`);
statement('robot_motor', b => {
  const speed = b.getFieldValue('MOTOR') === 'left' ? value(b, 'SPEED') : mirroredSpeed(b, 'SPEED');
  return `mbot2.EM_set_speed(${speed}, ${port(b)})`;
});
statement('robot_forward', b => `mbot2.forward(abs(${value(b, 'SPEED')}))`);
statement('robot_backward', b => `mbot2.backward(abs(${value(b, 'SPEED')}))`);
statement('robot_stop', () => 'mbot2.EM_stop("all")');
statement('robot_reset_encoder', b => `mbot2.EM_reset_angle(${port(b)})`);
statement('robot_reset_gyro', () => 'cyberpi.reset_rotation("z")');
statement('robot_wait', b => `time.sleep(${value(b, 'SECONDS')})`);
generator.forBlock.robot_forever = block =>
  'while True:\n' + (generator.statementToCode(block, 'DO') || generator.INDENT + 'pass\n');

// Blockly's built-in math_change imports the desktop-only numbers module.
statement('math_change', block => {
  const name = generator.getVariableName(block.getFieldValue('VAR'));
  return `${name} = (${name} if isinstance(${name}, (int, float)) else 0) + (${value(block, 'DELTA')})`;
});
reading('robot_distance', () => 'mbuild.ultrasonic2.get(1)');
reading('robot_line', b => `mbuild.quad_rgb_sensor.is_line(${sensor(b)})`);
reading('robot_color', b => `farben.get(mbuild.quad_rgb_sensor.get_color_sta(${sensor(b)}), "unbekannt")`);
reading('robot_brightness', b => `round(mbuild.quad_rgb_sensor.get_gray(${sensor(b)}) * 255 / 100)`);
reading('robot_encoder', b => b.getFieldValue('MOTOR') === 'left'
  ? 'mbot2.EM_get_angle("EM1")' : '(-mbot2.EM_get_angle("EM2"))');
reading('robot_gyro', () => '(-cyberpi.get_rotation("z"))');
reading('robot_time', () => 'cyberpi.timer.get()');

function generateHandler(entry: Block, counts: Map<string, number>) {
  const first = entry.getNextBlock();
  const key = entry.getFieldValue('KEY');
  const prefix = entry.type === 'robot_start' ? 'on_start' : entry.type === 'robot_button'
    ? 'on_button_' + key : 'on_joystick_' + key;
  const number = (counts.get(prefix) ?? 0) + 1;
  counts.set(prefix, number);
  const name = generator.handlerName(prefix + '_' + number);
  const decorator = key ? '@event.is_press(' + JSON.stringify(key) + ')' : '@event.start';
  const blocks = entry.getDescendants(false);
  const writes = blocks.filter(b => b.type === 'variables_set' || b.type === 'math_change');
  const globals = new Set(writes.map(b => generator.getVariableName(b.getFieldValue('VAR'))));
  const body = first ? String(generator.blockToCode(first)).trimEnd() : '';
  return { entry, name, decorator, globals, body, usesColor: blocks.some(b => b.type === 'robot_color') };
}

function appendHandler(handler: ReturnType<typeof generateHandler>, lines: string[], sourceMap: Map<number, Statement>) {
  const { name, decorator, globals, body } = handler;
  const entry = { blockId: handler.entry.id };
  lines.push('');
  for (const line of [decorator, 'def ' + name + '():']) {
    lines.push(line);
    sourceMap.set(lines.length, entry);
  }
  if (globals.size) lines.push(generator.INDENT + 'global ' + [...globals].join(', '));

  const stack: Statement[] = [];
  for (const line of (body || 'pass').split('\n')) {
    const marker = /^\s*\0(\d*)$/.exec(line);
    if (marker) {
      if (marker[1]) stack.push(generator.statements[Number(marker[1])]);
      else stack.pop();
      continue;
    }
    lines.push(line ? generator.INDENT + line : '');
    const owner = stack.at(-1) ?? (line === 'pass' ? entry : undefined);
    if (owner && line.trim() && !line.trimStart().startsWith('#')) sourceMap.set(lines.length, owner);
  }
}

export function generatePython(workspace: Workspace): GeneratedProgram {
  const entries = programEntries(workspace);
  generator.statements.length = 0;
  generator.init(workspace);
  const counts = new Map<string, number>();
  const handlers = entries.map(entry => generateHandler(entry, counts));
  // finish() gathers all imports, helpers and initial values at module scope.
  const definitions = generator.finish('').trim();
  const lines = ['import event, time, cyberpi, mbot2, mbuild'];
  if (definitions) lines.push(...definitions.split('\n'));
  if (handlers.some(handler => handler.usesColor)) {
    lines.push('farben = {"black": "schwarz", "white": "weiß", "red": "rot", "green": "grün", "blue": "blau"}');
  }
  const types = entries.flatMap(entry => entry.getDescendants(false).map(block => block.type));
  if (types.some(type => type.startsWith('robot_shape_'))) lines.push('', ...shapes.trimEnd().split('\n'));
  if (types.includes('robot_pixel_value')) {
    lines.push('', 'def pixelfarbe(x, y):', '    rgb = cyberpi.screen.get_color(x, y)',
      '    if isinstance(rgb, int):', '        return ((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255)',
      '    return rgb');
  }
  const sourceMap = new Map<number, Statement>();
  for (const handler of handlers) appendHandler(handler, lines, sourceMap);
  return { source: lines.join('\n') + '\n', sourceMap };
}

export function executingBlocks(program: GeneratedProgram, locations: readonly ExecutionLocation[], errorType?: string) {
  const ids = new Set<string>();
  for (const location of locations) {
    if (location.filename !== 'main.py') continue;
    const owner = program.sourceMap.get(location.line);
    if (!owner) continue;
    ids.add(owner.divisionId && errorType === 'ZeroDivisionError' ? owner.divisionId : owner.blockId);
  }
  return [...ids];
}
