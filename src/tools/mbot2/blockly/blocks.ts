import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import { graphicDefinitions, graphics } from './graphics';
import * as German from 'blockly/msg/de';

Blockly.setLocale(Object.fromEntries(Object.entries(German).filter((entry): entry is [string, string] => typeof entry[1] === 'string')));

const motor = { type: 'field_dropdown', name: 'MOTOR', options: [['links', 'left'], ['rechts', 'right']] };
const sensor = { type: 'field_dropdown', name: 'SENSOR', options: ['L2', 'L1', 'R1', 'R2'].map((name, index) => [name, String(index)]) };
const number = (name: string) => ({ type: 'input_value', name, check: 'Number' });
const statement = (type: string, message0: string, args0: object[]) =>
  ({ type, message0, args0, previousStatement: null, nextStatement: null });
const reading = (type: string, message0: string, args0: object[], output: string) =>
  ({ type, message0, args0, output });

export const eventTypes = ['robot_start', 'robot_button', 'robot_joystick'];
const key = (options: string[][]) => ({ type: 'field_dropdown', name: 'KEY', options });

Blockly.defineBlocksWithJsonArray([
  ...graphicDefinitions,
  { type: 'robot_start', message0: 'Wenn das Programm startet', nextStatement: null },
  { type: 'robot_button', message0: 'Wenn Taste %1 gedrückt wird', nextStatement: null,
    args0: [key([['A', 'a'], ['B', 'b']])] },
  { type: 'robot_joystick', message0: 'Wenn der Joystick %1 wird', nextStatement: null,
    args0: [key([
      ['nach oben bewegt', 'up'], ['nach unten bewegt', 'down'], ['nach links bewegt', 'left'],
      ['nach rechts bewegt', 'right'], ['gedrückt', 'middle'],
    ])] },
  reading('robot_pressed', 'Ist %1 gedrückt?', [key([
    ['Taste A', 'a'], ['Taste B', 'b'], ['Joystick ↑', 'up'], ['Joystick ↓', 'down'],
    ['Joystick ←', 'left'], ['Joystick →', 'right'], ['Joystick Mitte', 'middle'],
  ])], 'Boolean'),
  statement('robot_display', 'Zeige %1 auf dem Display', [{ type: 'input_value', name: 'TEXT' }]),
  statement('robot_clear_display', 'Lösche das Display', []),
  statement('robot_led', 'Setze LEDs auf %1', [{ type: 'field_dropdown', name: 'COLOR',
    options: [['Rot', 'red'], ['Grün', 'green'], ['Blau', 'blue'], ['Aus', 'off']] }]),
  statement('robot_motors', 'Motoren links %1 rechts %2 U/min', [number('LEFT'), number('RIGHT')]),
  statement('robot_motor', 'Motor %1 auf %2 U/min', [motor, number('SPEED')]),
  statement('robot_forward', 'Vorwärts mit %1 U/min', [number('SPEED')]),
  statement('robot_backward', 'Rückwärts mit %1 U/min', [number('SPEED')]),
  statement('robot_stop', 'Stoppe Motoren', []),
  reading('robot_distance', 'Ultraschall (cm)', [], 'Number'),
  reading('robot_color', 'Farbe von Bodensensor %1', [sensor], 'String'),
  reading('robot_brightness', 'Helligkeit von Bodensensor %1', [sensor], 'Number'),
  reading('robot_line', 'Bodensensor %1 erkennt Linie', [sensor], 'Boolean'),
  reading('robot_encoder', 'Encoderwinkel von Motor %1 in °', [motor], 'Number'),
  reading('robot_gyro', 'Gyroskopwinkel in °', [], 'Number'),
  statement('robot_reset_encoder', 'Encoder %1 zurücksetzen', [motor]),
  statement('robot_reset_gyro', 'Gyroskop zurücksetzen', []),
  { type: 'robot_forever', message0: 'Wiederhole fortlaufend', message1: '%1', args1: [{ type: 'input_statement', name: 'DO' }], previousStatement: null, nextStatement: null },
  statement('robot_wait', 'Warte %1 Sekunden', [number('SECONDS')]),
  reading('robot_time', 'Simulationszeit in Sekunden', [], 'Number'),
]);

// The dynamic variable flyout builds these three blocks from the workspace.
export const categories = {
  motion: ['robot_motors', 'robot_motor', 'robot_forward', 'robot_backward', 'robot_stop'],
  looks: ['text_print', 'robot_display', 'robot_clear_display', 'robot_led'],
  events: eventTypes,
  control: ['robot_wait', 'controls_repeat_ext', 'robot_forever', 'controls_whileUntil', 'controls_if'],
  sensing: [
    'robot_pressed', 'robot_distance', 'robot_color', 'robot_brightness', 'robot_line', 'robot_encoder',
    'robot_gyro', 'robot_reset_encoder', 'robot_reset_gyro', 'robot_time',
  ],
  operators: [
    'math_number', 'math_arithmetic', 'math_single', 'math_round', 'math_trig',
    'logic_compare', 'logic_boolean', 'logic_operation', 'logic_negate', 'text',
  ],
  display: graphics.display.map(block => block.type),
  drawing: graphics.drawing.map(block => block.type),
  pen: graphics.pen.map(block => block.type),
  charts: graphics.charts.map(block => block.type),
  variables: ['variables_get', 'variables_set', 'math_change'],
};

export const supportedTypes = new Set(Object.values(categories).flat());

export function programEntries(workspace: Blockly.Workspace) {
  // Blockly also serializes in insertion order. Moving a stack has no effect.
  const entries = workspace.getTopBlocks(false).filter(block => eventTypes.includes(block.type));
  if (!entries.length) throw new Error('Füge mindestens einen Ereignisblock hinzu, um das Programm zu starten.');
  for (const entry of entries) {
    for (const block of entry.getDescendants(false)) {
      if (!supportedTypes.has(block.type)) throw new Error('Nicht unterstützter Block: ' + block.type);
    }
  }
  return entries;
}
