import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as German from 'blockly/msg/de';

Blockly.setLocale(Object.fromEntries(Object.entries(German).filter((entry): entry is [string, string] => typeof entry[1] === 'string')));

const motor = { type: 'field_dropdown', name: 'MOTOR', options: [['links', 'left'], ['rechts', 'right']] };
const sensor = { type: 'field_dropdown', name: 'SENSOR', options: ['L2', 'L1', 'R1', 'R2'].map((name, index) => [name, String(index)]) };
const number = (name: string) => ({ type: 'input_value', name, check: 'Number' });
const statement = (type: string, message0: string, args0: object[], colour: number) =>
  ({ type, message0, args0, colour, previousStatement: null, nextStatement: null });
const reading = (type: string, message0: string, args0: object[], output: string) =>
  ({ type, message0, args0, output, colour: 175 });

Blockly.defineBlocksWithJsonArray([
  { type: 'robot_start', message0: 'Wenn das Programm startet', nextStatement: null, colour: 45 },
  statement('robot_motors', 'Motoren links %1 rechts %2 U/min', [number('LEFT'), number('RIGHT')], 210),
  statement('robot_motor', 'Motor %1 auf %2 U/min', [motor, number('SPEED')], 210),
  statement('robot_forward', 'Vorwärts mit %1 U/min', [number('SPEED')], 210),
  statement('robot_backward', 'Rückwärts mit %1 U/min', [number('SPEED')], 210),
  statement('robot_stop', 'Stoppe Motoren', [], 210),
  reading('robot_distance', 'Ultraschallabstand in cm', [], 'Number'),
  reading('robot_color', 'Farbe von Bodensensor %1', [sensor], 'String'),
  reading('robot_brightness', 'Helligkeit von Bodensensor %1', [sensor], 'Number'),
  reading('robot_line', 'Bodensensor %1 erkennt Linie', [sensor], 'Boolean'),
  reading('robot_encoder', 'Encoderwinkel von Motor %1 in °', [motor], 'Number'),
  reading('robot_gyro', 'Gyroskopwinkel in °', [], 'Number'),
  statement('robot_reset_encoder', 'Encoder %1 zurücksetzen', [motor], 175),
  statement('robot_reset_gyro', 'Gyroskop zurücksetzen', [], 175),
  { type: 'robot_forever', message0: 'Wiederhole fortlaufend %1', args0: [{ type: 'input_statement', name: 'DO' }], previousStatement: null, nextStatement: null, colour: 120 },
  statement('robot_wait', 'Warte %1 Sekunden', [number('SECONDS')], 290),
  reading('robot_time', 'Simulationszeit in Sekunden', [], 'Number'),
]);

const numericDefaults: Record<string, Record<string, number>> = {
  robot_motors: { LEFT: 50, RIGHT: 50 },
  robot_motor: { SPEED: 50 },
  robot_forward: { SPEED: 50 },
  robot_backward: { SPEED: 50 },
  robot_wait: { SECONDS: 1 },
  controls_repeat_ext: { TIMES: 4 },
};

const category = (name: string, colour: string, types: string[]) => ({
  kind: 'category', name, colour,
  contents: types.map(type => ({
    kind: 'block', type,
    inputs: Object.fromEntries(Object.entries(numericDefaults[type] ?? {}).map(([name, value]) => [
      name, { shadow: { type: 'math_number', fields: { NUM: value } } },
    ])),
  })),
});

export const toolbox = {
  kind: 'categoryToolbox',
  contents: [
    category('Bewegung', '210', ['robot_motors', 'robot_motor', 'robot_forward', 'robot_backward', 'robot_stop']),
    category('Sensoren', '175', ['robot_distance', 'robot_color', 'robot_brightness', 'robot_line', 'robot_encoder', 'robot_gyro', 'robot_reset_encoder', 'robot_reset_gyro']),
    category('Zeit', '290', ['robot_wait', 'robot_time']),
    {
      kind: 'category', name: 'Ausgabe', colour: '20',
      contents: [
        { kind: 'block', type: 'text_print', inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'Hallo!' } } } } },
        { kind: 'block', type: 'text' },
      ],
    },
    category('Schleifen', '120', ['controls_repeat_ext', 'robot_forever', 'controls_whileUntil']),
    category('Logik', '200', ['controls_if', 'logic_compare', 'logic_boolean', 'logic_operation', 'logic_negate']),
    category('Mathematik', '230', ['math_number', 'math_arithmetic', 'math_single', 'math_round', 'math_trig']),
    { kind: 'category', name: 'Variablen', colour: '330', custom: 'VARIABLE' },
  ],
};

export const supportedTypes = new Set([
  'robot_start', 'variables_get', 'variables_set', 'math_change',
  ...toolbox.contents.flatMap(category => category.contents?.map(block => block.type) ?? []),
]);

export function programEntry(workspace: Blockly.Workspace) {
  const entries = workspace.getTopBlocks(false).filter(block => block.type === 'robot_start');
  if (entries.length !== 1) throw new Error('Das Programm benötigt genau einen Startblock.');
  for (const block of entries[0].getDescendants(false)) {
    if (!supportedTypes.has(block.type)) throw new Error('Nicht unterstützter Block: ' + block.type);
  }
  return entries[0].getNextBlock();
}
