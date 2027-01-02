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

const start = (body: Block): Block => chain(block('robot_start'), body);
const press = (key: string, body: Block): Block => {
  const type = key === 'a' || key === 'b' ? 'robot_button' : 'robot_joystick';
  return chain(block(type, {}, { KEY: key }), body);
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

const text = (value: string) => block('text', {}, { TEXT: value });
const paint = (name: string) => block('robot_paint', {}, { NAME: name });
const color = (type: string, name: string) => block('robot_' + type, { COLOR: paint(name) });
const label = (value: Block, position: string, size: number, index: number) =>
  block('robot_label', { TEXT: value, INDEX: num(index) }, { POSITION: position, SIZE: String(size) });
const repeat = (times: Block, body: Block) => block('controls_repeat_ext', { TIMES: times, DO: body });
const turn = (angle: Block) => block('robot_pen_turn', { ANGLE: angle });
const move = (n: Block) => block('robot_pen_move', { N: n });
const to = (x: number, y: number) => block('robot_pen_to', { X: num(x), Y: num(y) });
const speed = () => block('robot_pen_speed', { SPEED: num(10) });
const width = () => block('robot_pen_width', { W: num(2) });
const down = () => block('robot_pen_start');
const math = (op: string, a: Block, b: Block) => block('math_arithmetic', { A: a, B: b }, { OP: op });
const cell = (row: number, column: number, value: Block) =>
  block('robot_cell', { TEXT: value, ROW: num(row), COL: num(column) });
const distance = () => block('math_round', { NUM: block('robot_distance') });
const step = (x: number, y: number) => block(x ? 'robot_pen_dx' : 'robot_pen_dy', { N: num(x || y) });

export const displayExamples = {
  hello: { title: 'Hallo CyberPi', state: program(chain(
    block('robot_clear_display'), color('fill', 'blue'), block('robot_pen_clear'),
    color('brush', 'yellow'), label(text('Hallo'), 'top_mid', 16, 0),
    color('brush', 'white'), label(text('CyberPi'), 'center', 24, 1),
    color('brush', 'cyan'), label(text('Grüße!'), 'bottom_mid', 16, 2),
  )) },
  shapes: { title: 'Geometrische Formen', state: program(chain(
    block('robot_shape_width', { W: num(2) }),
    block('robot_shape_line', { X: num(8), Y: num(10), X2: num(120), Y2: num(10) }),
    color('shape_stroke', 'cyan'),
    block('robot_shape_rect', { X: num(10), Y: num(24), W: num(45), H: num(36) }),
    block('robot_shape_fill', {}, { MODE: 'on' }), color('shape_color', 'blue'),
    block('robot_shape_circle', { X: num(93), Y: num(42), R: num(20) }),
    color('shape_stroke', 'yellow'), color('shape_color', 'orange'),
    block('robot_shape_triangle', { X: num(18), Y: num(115), X2: num(64), Y2: num(70), X3: num(110), Y3: num(115) }),
  )) },
  polygon: { title: 'Quadrat und Vielecke', state: events('Ecken', start(chain(
    speed(), width(), color('pen_color', 'cyan'), to(14, 14), down(),
    repeat(num(4), chain(move(num(40)), turn(num(90)))),
    block('robot_pen_end'), assign(num(6)), color('pen_color', 'yellow'), to(74, 66), down(),
    repeat(read(), chain(move(num(24)), turn(math('DIVIDE', num(360), read())))),
  ))) },
  spiral: { title: 'Farbige Spirale', state: events('Laenge', start(chain(
    speed(), width(), assign(num(2)), down(), repeat(num(44), chain(
      block('robot_pen_color', { COLOR: block('robot_rgb', {
        R: math('MULTIPLY', read(), num(2)), G: num(110), B: num(255),
      }) }),
      move(read()), turn(num(91)), block('math_change', { DELTA: num(2) }, variable), wait(0.03),
    )),
  ))) },
  drawJoystick: { title: 'Zeichnen mit dem Joystick', state: events(null,
    start(chain(speed(), width(), color('pen_color', 'cyan'), down())),
    press('up', step(0, -8)), press('down', step(0, 8)), press('left', step(-8, 0)), press('right', step(8, 0)),
    press('a', color('pen_color', 'yellow')), press('b', block('robot_pen_clear')),
  ) },
  meter: { title: 'Ultraschall-Abstandsmesser', state: events('Abstand', start(chain(
    block('robot_line_step', { STEP: num(5) }),
    label(text('Abstand (cm)'), 'top_mid', 16, 0),
    forever(chain(assign(distance()), block('robot_label_xy', { TEXT: read(), INDEX: num(1), X: num(42), Y: num(20) }, { SIZE: '24' }),
      color('brush', 'cyan'), block('robot_line_add', { VALUE: math('DIVIDE', read(), num(6)) }), wait(0.2))),
  ))) },
  table: { title: 'Sensordaten in einer Tabelle', state: program(chain(
    color('brush', 'cyan'), cell(1, 1, text('cm')), cell(2, 1, text('L1')), cell(3, 1, text('EM1')),
    color('brush', 'white'), forever(chain(cell(1, 2, distance()),
      cell(2, 2, block('robot_brightness', {}, { SENSOR: '1' })),
      cell(3, 2, block('math_round', { NUM: block('robot_encoder') })), wait(0.25))),
  )) },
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
    start(forever(chain(led('blue'), wait(0.5), led('green'), wait(0.5)))),
    start(forever(chain(increment(), printValue(), wait(1)))),
  ) },
  driveButtons: { title: 'Roboter mit Tasten steuern', state: events(null,
    press('a', block('robot_forward', { SPEED: num(40) })),
    press('b', block('robot_stop')),
  ) },
  joystick: { title: 'Joystick-Steuerung', state: events(null,
    press('up', chain(motors(40, 40), display('Vorwärts'))),
    press('down', chain(motors(-40, -40), display('Rückwärts'))),
    press('left', chain(motors(-25, 25), display('Links'))),
    press('right', chain(motors(25, -25), display('Rechts'))),
    press('middle', chain(block('robot_stop'), display('Stopp'))),
  ) },
  counter: { title: 'Gemeinsamer Zähler', state: events('Zaehler',
    start(forever(chain(increment(), wait(1)))),
    start(forever(chain(printValue(), wait(0.5)))),
    press('a', assign(num(0))),
    press('b', chain(led('red'), wait(0.5), led('off'))),
  ) },
  monitor: { title: 'Hindernisüberwachung', state: events('Frei',
    start(forever(chain(
      choose(
        block('logic_compare', { A: block('robot_distance'), B: num(15) }, { OP: 'GT' }),
        chain(assign(block('logic_boolean', {}, { BOOL: 'TRUE' })), led('green')),
        chain(assign(block('logic_boolean', {}, { BOOL: 'FALSE' })), led('red')),
      ),
      wait(0.05),
    ))),
    start(forever(chain(
      choose(read(), block('robot_forward', { SPEED: num(40) }), block('robot_stop')), wait(0.05),
    ))),
  ) },
  ...displayExamples,
};
