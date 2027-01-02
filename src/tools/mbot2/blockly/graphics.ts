// Each input carries its Blockly type and its palette default. The generator
// receives expressions in the same order as the slots in the German label.
type Input =
  | { name: string; kind: 'Number'; value: number }
  | { name: string; kind: 'Colour' | 'any'; value: string }
  | { name: string; kind: 'choice'; options: string[][] };

interface Graphic {
  type: string;
  label: string;
  tooltip: string;
  inputs: Input[];
  python: (...args: string[]) => string;
  draws?: boolean;
  output?: 'Number' | 'Colour' | 'Boolean';
}

const number = (name: string, value: number): Input => ({ name, value, kind: 'Number' });
const choice = (name: string, options: string[][]): Input => ({ name, options, kind: 'choice' });
const text: Input = { name: 'TEXT', value: 'Hallo!', kind: 'any' };
const color: Input = { name: 'COLOR', value: 'cyan', kind: 'Colour' };
const size = choice('SIZE', ['16', '12', '24', '32'].map(value => [value, value]));
const index = number('INDEX', 0);
const onOff = choice('MODE', [['ein', 'on'], ['aus', 'off']]);
const position = choice('POSITION', [
  ['Mitte', 'center'], ['oben', 'top_mid'], ['unten', 'bottom_mid'],
  ['links', 'mid_left'], ['rechts', 'mid_right'], ['links oben', 'top_left'],
  ['rechts oben', 'top_right'], ['links unten', 'bottom_left'], ['rechts unten', 'bottom_right'],
]);
const colors = {
  cyan: ['🟦 Türkis', 0, 220, 255], red: ['🟥 Rot', 255, 0, 0], green: ['🟩 Grün', 0, 255, 0],
  blue: ['🟦 Blau', 0, 0, 255], yellow: ['🟨 Gelb', 255, 255, 0], orange: ['🟧 Orange', 255, 128, 0],
  purple: ['🟪 Lila', 255, 0, 255], white: ['⬜ Weiß', 255, 255, 255], black: ['⬛ Schwarz', 0, 0, 0],
};
const xy = (x = 0, y = 0) => [number('X', x), number('Y', y)];

function graphic(type: string, label: string, tooltip: string, inputs: Input[],
  python: Graphic['python'], output?: Graphic['output']): Graphic {
  return { type: 'robot_' + type, label, tooltip, inputs, python, output };
}

// Mark operations that can draw, independently of their toolbox category.
// Reporters, style settings and explicit rendering controls need no setup.
function draw(...args: Parameters<typeof graphic>): Graphic {
  return { ...graphic(...args), draws: true };
}

function call(path: string) {
  return (...args: string[]) => 'cyberpi.' + path + '(' + args.join(', ') + ')';
}

const display = [
  graphic('label', 'Zeige %1 %2 Größe %3 Nr. %4', 'Ersetzt nur diese Beschriftung (0 bis 7).',
    [text, position, size, index], (t, p, s, i) => `cyberpi.display.show_label(str(${t}), ${s}, "${p}", index=${i})`),
  graphic('label_xy', 'Zeige %1 x %2 y %3 Größe %4 Nr. %5', 'Linke obere Textecke in Pixeln. Nummer 0 bis 7.',
    [text, ...xy(), size, index], (t, x, y, s, i) => `cyberpi.display.show_label(str(${t}), ${s}, ${x}, ${y}, index=${i})`),
  graphic('erase_label', 'Lösche Beschriftung Nr. %1', 'Entfernt nur den Text mit dieser Nummer.', [index], call('display.clear_label')),
  graphic('brush', 'Textfarbe %1', 'Farbe für neue Texte und Diagrammwerte.', [color], c => `cyberpi.display.set_brush(*${c})`),
  draw('background', 'Hintergrundfarbe %1', 'Färbt den Hintergrund hinter der Zeichnung.', [color],
    c => `cyberpi.screen.set_background_color(*${c})`),
  graphic('light', 'Displayhelligkeit %1 %%', '0 ist dunkel, 100 ist die volle Helligkeit.',
    [number('VALUE', 100)], call('display.set_bri')),
  graphic('light_value', 'Displayhelligkeit', 'Liest die Helligkeit in Prozent.', [], call('display.get_bri'), 'Number'),
  graphic('rotation', 'Drehe Display auf %1 °', 'Dreht das Bild in Vierteldrehungen.',
    [choice('ANGLE', ['90', '180', '-90', '0'].map(a => [a, a]))], call('display.rotate_to')),
  graphic('power', 'Display %1', 'Schaltet den Bildschirm ein oder aus.', [onOff], mode => `cyberpi.display.${mode}()`),
  graphic('console', 'Schreibe %1 in die Konsole', 'Schreibt auf dem CyberPi in derselben Zeile weiter.',
    [text], t => `cyberpi.console.print(str(${t}))`),
  graphic('println', 'Schreibe %1 mit Zeilenumbruch', 'Beginnt danach eine neue Zeile auf dem CyberPi.',
    [text], t => `cyberpi.console.println(str(${t}))`),
  graphic('console_font', 'Konsolenschrift Größe %1', 'Wählt die Größe für Konsolentext.', [size], call('console.set_font')),
  graphic('console_clear', 'Lösche die Konsole', 'Löscht den Konsolentext auf dem CyberPi.', [], call('console.clear')),
];

const drawing = [
  graphic('paint', 'Farbe %1', 'Wähle eine Farbe für Display, Stift oder LEDs.',
    [choice('NAME', Object.entries(colors).map(([id, [label]]) => [String(label), id]))],
    name => '(' + colors[name as keyof typeof colors].slice(1).join(', ') + ')', 'Colour'),
  graphic('rgb', 'Rot %1 Grün %2 Blau %3', 'Mischt drei Farbanteile von 0 bis 255.',
    [number('R', 255), number('G', 80), number('B', 0)], (r, g, b) => `(${r}, ${g}, ${b})`, 'Colour'),
  graphic('led_color', 'LEDs %1', 'Setzt alle fünf LEDs auf dieselbe Farbe.', [color], c => `cyberpi.led.on(*${c})`),
  draw('pixel', 'Pixel x %1 y %2 auf %3', 'Färbt einen Bildpunkt. Links oben ist (0, 0).',
    [...xy(), color], (x, y, c) => `cyberpi.screen.set_pixel(${x}, ${y}, *${c})`),
  graphic('pixel_value', 'Pixelfarbe x %1 y %2', 'Liest die RGB-Farbe an dieser Stelle.',
    xy(), (x, y) => `pixelfarbe(${x}, ${y})`, 'Colour'),
  graphic('pixel_check', 'Pixel x %1 y %2 ist %3 ?', 'Vergleicht den Bildpunkt mit der gewählten Farbe.',
    [...xy(), color], (x, y, c) => `cyberpi.screen.is_color(${x}, ${y}, *${c})`, 'Boolean'),
  draw('fill', 'Fülle Display mit %1', 'Färbt alle Hintergrundpixel.', [color], c => `cyberpi.background.fill(*${c})`),
  draw('shape_line', 'Linie x %1 y %2 bis x %3 y %4', 'Verbindet die Punkte in der Linienfarbe.',
    [...xy(), number('X2', 127), number('Y2', 127)], shape('Linie')),
  draw('shape_rect', 'Rechteck x %1 y %2 Breite %3 Höhe %4', 'Startet links oben. Maße in Pixeln.',
    [...xy(10, 10), number('W', 40), number('H', 30)], shape('Rechteck')),
  draw('shape_circle', 'Kreis x %1 y %2 Radius %3', 'Zeichnet um den Mittelpunkt (x, y).',
    [...xy(64, 64), number('R', 20)], shape('Kreis')),
  draw('shape_ellipse', 'Ellipse x %1 y %2 Radien %3 und %4', 'Waagerechter und senkrechter Radius in Pixeln.',
    [...xy(64, 64), number('RX', 30), number('RY', 15)], shape('Ellipse')),
  draw('shape_triangle', 'Dreieck (%1, %2) (%3, %4) (%5, %6)', 'Drei Eckpunkte, jeweils x und y.',
    [...xy(64, 10), number('X2', 10), number('Y2', 110), number('X3', 118), number('Y3', 110)], shape('Dreieck')),
  graphic('shape_stroke', 'Linienfarbe %1', 'Farbe der Umrisse.', [color], c => 'zeichenstil[0] = ' + c),
  graphic('shape_color', 'Füllfarbe %1', 'Farbe im Inneren bei eingeschalteter Füllung.', [color], c => 'zeichenstil[1] = ' + c),
  graphic('shape_width', 'Linienbreite %1', 'Breite von 1 bis 10 Pixeln.', [number('W', 1)], w => 'zeichenstil[2] = ' + w),
  graphic('shape_fill', 'Füllung %1', 'Zeichnet ausgefüllte Formen oder nur Umrisse.', [onOff],
    mode => 'zeichenstil[3] = ' + (mode === 'on' ? 'True' : 'False')),
  graphic('auto', 'Automatisch aktualisieren %1', 'Bei „aus“ das Display selbst aktualisieren.',
    [onOff], mode => `cyberpi.screen.${mode === 'on' ? 'enable' : 'disable'}_autorender()`),
  graphic('render', 'Aktualisiere Display', 'Zeigt das vorbereitete Bild.', [], call('screen.render')),
];

function shape(name: string) {
  return (...args: string[]) => `zeichne_form("${name}", ${args.join(', ')})`;
}

const radius = number('R', 20);
const pen = [
  draw('pen_start', 'Starte das Zeichnen', 'Senkt den Stift.', [], call('sketch.start')),
  graphic('pen_end', 'Beende das Zeichnen', 'Hebt den Stift an.', [], call('sketch.end')),
  draw('pen_move', 'Gehe %1 Schritte %2', 'Ein Schritt ist ein Pixel.', [number('N', 20),
    choice('WAY', [['vorwärts', 'forward'], ['rückwärts', 'backward']])],
    (n, way) => call('sketch.move')(way === 'forward' ? n : `-(${n})`)),
  graphic('pen_turn', 'Drehe um %1 ° nach %2', 'Ändert die Richtung ohne Bewegung.', [number('ANGLE', 90),
    choice('WAY', [['rechts', 'cw'], ['links', 'ccw']])], (angle, way) => call('sketch.' + way)(angle)),
  draw('pen_to', 'Gehe zu x %1 y %2', 'Bewegt den Stift zum angegebenen Punkt.', xy(64, 64), call('sketch.move_to')),
  draw('pen_dx', 'Ändere x um %1', 'Positive Werte gehen nach rechts.', [number('N', 5)], call('sketch.move_x')),
  draw('pen_dy', 'Ändere y um %1', 'Positive Werte gehen nach unten.', [number('N', 5)], call('sketch.move_y')),
  graphic('pen_color', 'Stiftfarbe %1', 'Wählt die Farbe der nächsten Linie.', [color], c => `cyberpi.sketch.set_color(*${c})`),
  graphic('pen_width', 'Stiftbreite %1', 'Breite von 1 bis 10 Pixeln.', [number('W', 2)], call('sketch.set_size')),
  graphic('pen_speed', 'Zeichengeschwindigkeit %1', '1 ist langsam, 10 ist schnell.', [number('SPEED', 10)], call('sketch.set_speed')),
  graphic('pen_angle', 'Richtung %1 °', '0 zeigt nach oben, 90 nach rechts.', [number('ANGLE', 90)], call('sketch.set_angle')),
  draw('pen_circle', 'Kreis mit Radius %1', 'Ein ganzer Kreis rechts vom Stift.', [radius], r => call('sketch.circle')(r, '360')),
  draw('pen_arc', 'Bogen Radius %1 Winkel %2 °', 'Dreht beim Zeichnen um diesen Winkel.',
    [radius, number('ANGLE', 90)], call('sketch.circle')),
  graphic('pen_x', 'Stift x', 'Waagerechte Position.', [], call('sketch.get_x'), 'Number'),
  graphic('pen_y', 'Stift y', 'Senkrechte Position.', [], call('sketch.get_y'), 'Number'),
  graphic('pen_heading', 'Stiftrichtung', 'Winkel im Uhrzeigersinn ab oben.', [], call('sketch.get_angle'), 'Number'),
  draw('pen_clear', 'Lösche die Zeichnung', 'Entfernt die Stiftspuren.', [], call('sketch.clear')),
  draw('pen_reset', 'Setze den Stift zurück', 'Stift anheben und zur Mitte zurückkehren.', [], call('sketch.reset')),
];

function chart(name: string, title: string) {
  const path = name + 'chart.';
  return [
    graphic(name + '_add', title + ' Wert %1',
      name === 'bar' ? 'Wähle für jeden Balken eine andere Textfarbe.' : 'Fügt einen Messwert hinzu.',
      [number('VALUE', 0)], call(path + 'add')),
    graphic(name + '_range', title + ' von %1 bis %2', 'Untergrenze und Obergrenze für die Messwerte.',
      [number('LOW', 0), number('HIGH', 100)], call(path + 'set_range')),
    ...visibility(name, title, path),
  ];
}

function visibility(name: string, title: string, path: string) {
  return [
    graphic(name + '_clear', title + ' löschen', 'Entfernt die gespeicherten Werte.', [], call(path + 'clear_data')),
    graphic(name + '_visible', title + ' %1', 'Blendet die Werte ein oder aus.',
      [choice('MODE', [['anzeigen', 'show'], ['ausblenden', 'hide']])], mode => call(path + mode)()),
  ];
}

const charts = [
  ...chart('line', 'Liniendiagramm'),
  graphic('line_step', 'Schrittweite %1 Pixel', 'Abstand zwischen zwei Punkten im Liniendiagramm.',
    [number('STEP', 1)], call('linechart.set_step')),
  ...chart('bar', 'Balkendiagramm'),
  graphic('cell', 'Schreibe %1 in Zeile %2 Spalte %3', 'Tabelle mit bis zu vier Zeilen und drei Spalten.',
    [text, number('ROW', 1), number('COL', 1)], (t, row, col) => call('table.add')(row, col, `str(${t})`)),
  ...visibility('table', 'Tabelle', 'table.'),
];

export const graphics = { display, drawing, pen, charts };
export const graphicBlocks = Object.values(graphics).flat();
export const graphicDefinitions = graphicBlocks.map(({ type, label, tooltip, inputs, output }) => ({
  type, message0: label, tooltip, inputsInline: true,
  args0: inputs.map(input => input.kind === 'choice'
    ? { type: 'field_dropdown', name: input.name, options: input.options }
    : { type: 'input_value', name: input.name, check: input.kind === 'any' ? null : input.kind }),
  ...(output ? { output } : { previousStatement: null, nextStatement: null }),
}));

export function graphicShadows(type: string) {
  const item = graphicBlocks.find(block => block.type === type);
  if (!item) return;
  const inputs: Record<string, { shadow: { type: string; fields: Record<string, number | string> } }> = {};
  for (const input of item.inputs) {
    if (input.kind === 'choice') continue;
    const shadow: { type: string; fields: Record<string, number | string> } = input.kind === 'Number' ? { type: 'math_number', fields: { NUM: input.value } }
      : input.kind === 'Colour' ? { type: 'robot_paint', fields: { NAME: input.value } }
        : { type: 'text', fields: { TEXT: input.value } };
    inputs[input.name] = { shadow };
  }
  return inputs;
}
