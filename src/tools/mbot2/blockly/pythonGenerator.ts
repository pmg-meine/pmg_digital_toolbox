import type { Block, Workspace } from 'blockly/core';
import { pythonGenerator as generator, Order } from 'blockly/python';
import { programEntry } from './blocks';

generator.addReservedWords('event,time,cyberpi,mbot2,mbuild,on_start,farben,math');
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

export function generatePython(workspace: Workspace): string {
  const first = programEntry(workspace);
  generator.init(workspace);
  const body = generator.finish(first ? String(generator.blockToCode(first)) : 'pass').trim();
  const colors = first?.getDescendants(false).some(block => block.type === 'robot_color')
    ? 'farben = {"black": "schwarz", "white": "weiß", "red": "rot", "green": "grün", "blue": "blau"}\n\n'
    : '';
  return `import event, time, cyberpi, mbot2, mbuild

${colors}@event.start
def on_start():
${generator.prefixLines(body || 'pass', generator.INDENT)}
`;
}
