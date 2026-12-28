import type { Workspace, Block } from 'blockly/core';
import { javascriptGenerator as generator, Order } from 'blockly/javascript';
import { supportedTypes } from './blocks';

const operations = [
  'setMotors', 'setMotor', 'forward', 'backward', 'stopMotors', 'distance',
  'groundColor', 'groundBrightness', 'groundLine', 'encoder', 'gyro',
  'resetEncoder', 'resetGyro', 'waitSeconds', 'simulationTime', 'highlightBlock', 'numericAdd', 'printValue',
];
generator.addReservedWords(operations.join(','));
// Blockly's default instrumentation assumes internally generated IDs. Imported
// IDs must be quoted as JavaScript data, including quotes and line breaks.
generator.injectId = (template, block) => template.replace(/%1/g, () => JSON.stringify(block.id));
const value = (block: Block, name: string) => generator.valueToCode(block, name, Order.NONE) || '0';
const field = (block: Block, name: string) => JSON.stringify(block.getFieldValue(name));
const statement = (type: string, code: (block: Block) => string) => {
  generator.forBlock[type] = block => code(block) + ';\n';
};
const reading = (type: string, code: (block: Block) => string) => {
  generator.forBlock[type] = block => [code(block), Order.FUNCTION_CALL];
};
statement('robot_motors', b => `setMotors(${value(b, 'LEFT')}, ${value(b, 'RIGHT')})`);
statement('robot_motor', b => `setMotor(${field(b, 'MOTOR')}, ${value(b, 'SPEED')})`);
statement('robot_forward', b => `forward(${value(b, 'SPEED')})`);
statement('robot_backward', b => `backward(${value(b, 'SPEED')})`);
statement('robot_stop', () => 'stopMotors()');
statement('robot_reset_encoder', b => `resetEncoder(${field(b, 'MOTOR')})`);
statement('robot_reset_gyro', () => 'resetGyro()');
// The standard '+' generator permits string concatenation. Keep the
// beginner mathematics operation numeric, even when a variable holds text.
const standardArithmetic = generator.forBlock.math_arithmetic;
generator.forBlock.math_arithmetic = (block, jsGenerator) =>
  block.getFieldValue('OP') === 'ADD'
    ? [`numericAdd(${value(block, 'A')}, ${value(block, 'B')})`, Order.FUNCTION_CALL]
    : standardArithmetic(block, jsGenerator);

statement('math_change', block => {
  const name = generator.getVariableName(block.getFieldValue('VAR'));
  return `${name} = numericAdd(typeof ${name} === 'number' ? ${name} : 0, ${value(block, 'DELTA')})`;
});

generator.forBlock.robot_forever = block => {
  const body = generator.statementToCode(block, 'DO');
  return `while (true) {
${generator.addLoopTrap(body, block)}}
`;
};

// Override Blockly's browser alert generator. Only the interpreter handles output.
statement('text_print', b => `printValue(${generator.valueToCode(b, 'TEXT', Order.NONE) || "''"})`);
statement('robot_wait', b => `waitSeconds(${value(b, 'SECONDS')})`);
reading('robot_distance', () => 'distance()');
reading('robot_color', b => `groundColor(${field(b, 'SENSOR')})`);
reading('robot_brightness', b => `groundBrightness(${field(b, 'SENSOR')})`);
reading('robot_line', b => `groundLine(${field(b, 'SENSOR')})`);
reading('robot_encoder', b => `encoder(${field(b, 'MOTOR')})`);
reading('robot_gyro', () => 'gyro()');
reading('robot_time', () => 'simulationTime()');

export function generateProgram(workspace: Workspace): string {
  const entries = workspace.getTopBlocks(false).filter(block => block.type === 'robot_start');
  if (entries.length !== 1) throw new Error('Das Programm benötigt genau einen Startblock.');
  for (const block of entries[0].getDescendants(false)) {
    if (!supportedTypes.has(block.type)) throw new Error('Nicht unterstützter Block: ' + block.type);
  }
  generator.STATEMENT_PREFIX = 'highlightBlock(%1);\n';
  generator.INFINITE_LOOP_TRAP = null;
  generator.init(workspace);
  try {
    const first = entries[0].getNextBlock();
    return generator.finish(first ? String(generator.blockToCode(first)) : '');
  } finally {
    generator.STATEMENT_PREFIX = null;
  }
}
