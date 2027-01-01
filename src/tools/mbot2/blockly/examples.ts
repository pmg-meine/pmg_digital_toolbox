import type { serialization } from 'blockly/core';

type Block = serialization.blocks.State;
const block = (type: string, inputs: Record<string, Block> = {}, fields: Block['fields'] = {}): Block =>
  ({ type, fields, inputs: Object.fromEntries(Object.entries(inputs).map(([name, value]) => [name, { block: value }])) });
const num = (value: number) => block('math_number', {}, { NUM: value });
const chain = (...items: Block[]): Block => items.reduceRight((next, current) => ({ ...current, next: { block: next } }));
const motors = (left: number, right: number) => block('robot_motors', { LEFT: num(left), RIGHT: num(right) });
const wait = (seconds: number) => block('robot_wait', { SECONDS: num(seconds) });
const line = (index: number) => block('robot_line', {}, { SENSOR: String(index) });
const forever = (body: Block) => block('robot_forever', { DO: body });
const program = (body?: Block) => ({
  blocks: { languageVersion: 0, blocks: [{ type: 'robot_start', x: 25, y: 25, ...(body ? { next: { block: body } } : {}) }] },
});

const start = (y: number, body: Block): Block => ({ ...chain(block('robot_start'), body), x: 25, y });
const press = (key: string, y: number, body: Block): Block => {
  const type = key === 'a' || key === 'b' ? 'robot_button' : 'robot_joystick';
  return { ...chain(block(type, {}, { KEY: key }), body), x: 25, y };
};
const display = (text: string) => block('robot_display', { TEXT: block('text', {}, { TEXT: text }) });
const led = (color: string) => block('robot_led', {}, { COLOR: color });
const variable = { VAR: { id: 'shared' } };
const read = () => block('variables_get', {}, variable);
const assign = (value: Block) => block('variables_set', { VALUE: value }, variable);
const increment = () => block('math_change', { DELTA: num(1) }, variable);
const printValue = () => block('text_print', { TEXT: read() });
const events = (name: string | null, ...blocks: Block[]) => ({
  variables: name ? [{ id: 'shared', name }] : [],
  blocks: { languageVersion: 0, blocks },
});
const choose = (condition: Block, yes: Block, no: Block) => ({
  ...block('controls_if', { IF0: condition, DO0: yes, ELSE: no }), extraState: { hasElse: true },
});

const lineBranches: Block = {
  ...block('controls_if', {
    IF0: line(0), DO0: motors(5, 65),
    IF1: line(3), DO1: motors(65, 5),
    IF2: block('logic_operation', { A: line(1), B: block('logic_negate', { BOOL: line(2) }) }, { OP: 'AND' }),
    DO2: motors(25, 45),
    IF3: block('logic_operation', { A: line(2), B: block('logic_negate', { BOOL: line(1) }) }, { OP: 'AND' }),
    DO3: motors(45, 25),
    ELSE: motors(35, 35),
  }),
  extraState: { elseIfCount: 3, hasElse: true },
};

export const examples = {
  empty: { title: 'Leeres Programm', state: program() },
  movement: { title: 'Geradeaus fahren', state: program(chain(motors(50, 50), wait(2), block('robot_stop'))) },
  distance: { title: 'Abstand ausgeben', state: program(chain(
    block('text_print', { TEXT: block('text', {}, { TEXT: 'Abstand in cm' }) }),
    block('text_print', { TEXT: block('robot_distance') }),
  )) },
  square: { title: 'Quadrat fahren', state: program(block('controls_repeat_ext', {
    TIMES: num(4), DO: chain(motors(50, 50), wait(2), motors(50, -50), wait(0.53)),
  })) },
  obstacle: { title: 'Hindernis erkennen', state: program(chain(
    motors(50, 50),
    block('controls_whileUntil', {
      BOOL: block('logic_compare', { A: block('robot_distance'), B: num(15) }, { OP: 'LT' }),
      DO: wait(0.02),
    }, { MODE: 'UNTIL' }),
    block('robot_stop'),
  )) },
  line: { title: 'Linie folgen', state: program(forever(chain(lineBranches, wait(0.016)))) },
  parallel: { title: 'Zwei Aufgaben gleichzeitig', state: events('Zahl',
    start(25, forever(chain(led('blue'), wait(0.5), led('green'), wait(0.5)))),
    start(270, forever(chain(increment(), printValue(), wait(1)))),
  ) },
  driveButtons: { title: 'Roboter mit Tasten steuern', state: events(null,
    press('a', 25, block('robot_forward', { SPEED: num(40) })),
    press('b', 140, block('robot_stop')),
  ) },
  joystick: { title: 'Joystick-Steuerung', state: events(null,
    press('up', 25, chain(motors(40, 40), display('Vorwärts'))),
    press('down', 170, chain(motors(-40, -40), display('Rückwärts'))),
    press('left', 315, chain(motors(-25, 25), display('Links'))),
    press('right', 460, chain(motors(25, -25), display('Rechts'))),
    press('middle', 605, chain(block('robot_stop'), display('Stopp'))),
  ) },
  counter: { title: 'Gemeinsamer Zähler', state: events('Zaehler',
    start(25, forever(chain(increment(), wait(1)))),
    start(192, forever(chain(printValue(), wait(0.5)))),
    press('a', 359, assign(num(0))),
    press('b', 451, chain(led('red'), wait(0.5), led('off'))),
  ) },
  monitor: { title: 'Hindernisüberwachung', state: events('Frei',
    start(25, forever(chain(
      choose(
        block('logic_compare', { A: block('robot_distance'), B: num(15) }, { OP: 'GT' }),
        chain(assign(block('logic_boolean', {}, { BOOL: 'TRUE' })), led('green')),
        chain(assign(block('logic_boolean', {}, { BOOL: 'FALSE' })), led('red')),
      ),
      wait(0.05),
    ))),
    start(355, forever(chain(
      choose(read(), block('robot_forward', { SPEED: num(40) }), block('robot_stop')), wait(0.05),
    ))),
  ) },
};
