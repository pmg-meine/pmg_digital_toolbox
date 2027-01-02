import { expect, it } from 'vitest';
import * as Blockly from 'blockly/core';
import { displayExamples } from '../../blockly/examples';
import { generatePython } from '../../blockly/pythonGenerator';
import { graphicBlocks, graphicShadows } from '../../blockly/graphics';
import { run } from '../runTestProgram';
import { displayExamples as python } from './examples';
import { Display } from './Display';
import joystickProbe from './probes/joystick.py?raw';
import { fitWindow } from './useWindow';

const execute = (body: string) => run('import cyberpi as c, time\n' + body);

it('clips packed pixels, reads the pending background synchronously and preserves the alias', async () => {
  const result = await execute(`
s = c.screen
print(s is c.background, c.display.get_width(), c.display.get_height())
s.fill(4, 5, 6)
s.set_pixel(127, 127, 300, -1, 255)
s.set_pixel(-1, 1, "red")
s.set_pixel(128, 0, "red")
print(s.get_color(-1, 0), s.is_color(127, 127, 255, 0, 255))
print(s.get_background_pixel(0, 0))
`);
  expect(result.output).toEqual(['True 128 128', '-1 True', '263430']);
  expect(result.screen!.pixels).toHaveLength(128 * 128);
  expect(result.screen!.pixels.slice(0, -1).every(p => p === 0x040506)).toBe(true);
  expect(result.screen!.pixels.at(-1)).toBe(0xff00ff);
});

it('commits exactly the requested image, with no update on unchanged ticks', async () => {
  const frames: number[] = [];
  const result = await run(`import cyberpi, time
s = cyberpi.screen
s.disable_autorender()
s.fill("red")
time.sleep(0.1)
s.render()
s.set_pixel(0, 0, 255)
time.sleep(0.1)
s.enable_autorender()
time.sleep(0.1)
s.set_pixel(0, 0, 255)
`, 'empty', 60, () => 0, frame => {
    if (frame.screen?.pixels) frames.push(frame.screen.pixels[0]);
  });
  expect(frames).toEqual([0xff0000, 255]);
  expect(result.status).toBe('finished');
});

it('replaces indexed labels and preserves position, Unicode, brightness and rotation', async () => {
  const result = await execute(`
d = c.display
d.set_font(12)
d.show_label("alt")
d.show_label("weg", index=2)
d.show_label("Grüße|!\\n42", 24, "bottom_right", index=0)
d.set_brush(255, 0, 0)
d.show_label(42, x=8, y=12, index=7)
d.clear_label(2)
d.rotate_to(-90)
d.set_bri(45)
d.off()
print(d.get_bri())
`);
  expect(result.output).toEqual(['45']);
  expect(result.panel.display).toBe('');
  expect(result.screen).toMatchObject({ brightness: 45, on: false, rotation: -90, captions: [
    { text: 'Grüße|!\n42', horizontal: 2, vertical: 2, size: 24, color: 0xffffff },
    { text: '42', x: 8, y: 12, size: 12, color: 0xff0000 },
  ] });
});

it('wraps and scrolls the device console independently of program output', async () => {
  const result = await execute(`
c.console.set_font(32)
c.console.println("erste")
c.console.println("zweite")
c.console.print("1234")
c.console.print("56789")
c.console.hide()
c.console.show()
`);
  expect(result.output).toEqual(['erste', 'zweite', '123456789']);
  expect(result.panel.display).toBe('erste\nzweite\n123456\n789');
});

it('layers local sprite geometry, transparent pixels, scaling and sketch ink', async () => {
  const result = await execute(`
s = c.sprite()
s.set_stroke(2)
s.set_color("red")
s.set_fill("green")
s.draw_rectangle(-5, 2, 20, 20)
s.draw_ellipse(60, 30, 20, 10)
s.draw_circle(100, 30, 9)
s.draw_triangle(0, 80, 40, 80, 20, 120)
s.draw_polyline([(60, 60), (60, 90), (80, 90)])
s.draw_line(500000, 126, -500000, 126)
t = c.sprite()
t.draw_pixel([255], 2, 2)
t.set_position(60, 30)
t.set_size(200)
t.hide()
print(c.screen.is_color(58, 28, "green"))
t.show()
c.screen.render()
`);
  expect(result.output, result.message).toEqual(['True']);
  const at = (x: number, y: number) => result.screen!.pixels[y * 128 + x];
  expect(at(0, 5)).toBe(0xff00);
  expect(at(14, 5)).toBe(0xff0000);
  expect(at(58, 28)).toBe(255);
  expect(at(59, 29)).toBe(255);
  expect(at(60, 30)).toBe(0xff00);
  expect(at(109, 30)).toBe(0xff0000);
  expect(at(20, 90)).toBe(0xff00);
  expect(at(73, 90)).toBe(0xff0000);
  expect(at(126, 126)).toBe(0xff0000);
});

it('keeps sprite allocation bounded and lets programs release slots', async () => {
  const result = await execute(`
for i in range(20):
    c.sprite().delete()
a = [c.sprite() for i in range(9)]
`);
  expect(result.errorType).toBe('MemoryError');
  expect((await execute('c.sprite().show()')).status).toBe('finished');
});

it('uses clockwise turtle headings and lets other events run during slow movement', async () => {
  const result = await execute(`
import event
p = c.sketch
@event.start
def draw():
    print(p.get_x(), p.get_y(), p.get_angle(), p.is_start())
    p.start()
    p.move(20)
    p.set_speed(10)
    p.circle(10, 90)
    print(p.get_x(), p.get_y(), p.get_angle())
@event.start
def parallel():
    time.sleep(0.1)
    print(64 < p.get_x() < 84)
    c.screen.set_pixel(0, 0, 12)
`);
  expect(result.output, result.message).toEqual(['64 64 90 False', 'True', '94 74 180']);
  expect(result.screen!.pixels[0]).toBe(12);
  expect(result.screen!.pixels[64 * 128 + 70]).toBe(0xffffff);
});

it('bounds chart history, clips values and replaces table cells', async () => {
  const result = await execute(`
c.linechart.set_range(-1, 1)
c.linechart.set_step(10)
c.linechart.set_data([-10, 20])
c.barchart.add(90)
c.barchart.hide()
c.table.add(4, 3, 10)
c.table.add(4, 3, "neu")
`);
  expect(result.screen!.pixels[128 + 127]).toBe(0xffffff);
  expect(result.screen!.pixels[127 * 128 + 117]).toBe(0xffffff);
  expect(result.screen!.captions).toMatchObject([{ text: 'neu', y: 97 }]);
  const bars = await execute(`
c.barchart.add(100)
for i in range(25):
    c.display.set_brush(0, i, 255)
    c.barchart.add(1)
c.barchart.set_data(80, 1)
`);
  expect(bars.screen!.pixels[50 * 128 + 2]).toBe(0);
  expect(bars.screen!.pixels[50 * 128 + 7]).toBe(0x01ff);
});

it('clears all layers and rejects unsupported features and invalid parameters', async () => {
  const clear = await execute(`
c.display.show_label("abc")
c.screen.fill("red")
c.table.add(1,1,"abc")
c.barchart.add(20)
c.display.clear()
`);
  expect(clear.screen!.captions).toEqual([]);
  expect(clear.screen!.pixels.some(Boolean)).toBe(false);
  expect((await execute('c.table.add(5,1,0)')).errorType).toBe('ValueError');
  expect((await execute('c.piechart.add(0)')).errorType).toBe('AttributeError');
});

it('suppresses duplicate pictures and batches even a full screen of writes', () => {
  const display = new Display();
  for (let i = 0; i < 16384; i++) display.setPixel(i % 128, i >> 7, i);
  expect(display.takeFrame()!.pixels![999]).toBe(999);
  expect(display.takeFrame()).toBeUndefined();
  display.setPixel(0, 0, 1);
  display.setPixel(0, 0, 0);
  expect(display.takeFrame()).toBeUndefined();
});

it('clamps a window to the workspace without losing its restored size', () => {
  const saved = { left: 1200, top: 500, width: 420 };
  expect(fitWindow({ width: 720, height: 510 }, saved)).toEqual({ left: 420, top: 0, width: 300 });
  expect(fitWindow({ width: 900, height: 640 }, saved, true)).toEqual({ left: 235, top: 0, width: 430 });
  expect(fitWindow({ width: 1800, height: 1200 }, saved)).toEqual(saved);
});

it.each(Object.keys(displayExamples) as (keyof typeof displayExamples)[])('renders %s in both editors', async id => {
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(displayExamples[id].state, workspace);
    const draws = id !== 'meter' && id !== 'table';
    const { source } = generatePython(workspace);
    async function example(code: string) {
      const setup = 'cyberpi.screen.enable_autorender()';
      expect(code.split('\n').filter(line => line.includes(setup))).toEqual(draws ? [setup] : []);
      let tick = 0;
      const result = await run(code, 'empty', 240, () => ++tick === 3 ? 32 : 0);
      expect(result.status, result.message).toBe(['meter', 'table', 'drawJoystick'].includes(id) ? 'running' : 'finished');
      return result.screen!;
    }
    const a = await example(source);
    const b = await example(python[id].source);
    expect(a.captions).toEqual(b.captions);
    expect(a.pixels.every((p, i) => p === b.pixels[i])).toBe(true);
    if (id === 'spiral') expect(a.pixels.filter(Boolean).length).toBeGreaterThan(3000);
    if (id === 'shapes') expect(a.pixels[100 * 128 + 64]).toBe(0xff8000);
    if (id === 'drawJoystick') expect(a.pixels[64 * 128 + 70]).toBe(0xdcff);
    if (id === 'table') expect(a.captions).toHaveLength(6);
    if (id === 'hello') expect(a.captions).toHaveLength(3);
  } finally { workspace.dispose(); }
});

it('executes all palette defaults together and reserves helper names', async () => {
  const workspace = new Blockly.Workspace();
  try {
    let next = workspace.newBlock('robot_start').nextConnection!;
    for (const { type, output } of graphicBlocks) {
      const block = Blockly.serialization.blocks.append({ type, inputs: graphicShadows(type) }, workspace);
      const statement = output ? workspace.newBlock('text_print') : block;
      if (output) statement.getInput('TEXT')!.connection!.connect(block.outputConnection!);
      next.connect(statement.previousConnection!);
      next = statement.nextConnection!;
    }
    const variable = workspace.getVariableMap().createVariable('zeichenstil');
    const assignment = workspace.newBlock('variables_set');
    assignment.setFieldValue(variable.getId(), 'VAR');
    next.connect(assignment.previousConnection!);
    const { source } = generatePython(workspace);
    expect(source).not.toContain('zeichenstil = None');
    const result = await run(source);
    expect(result.status, result.message).toBe('finished');
  } finally { workspace.dispose(); }
});

// The interactive probe remains registered for input and needs a scripted sequence.
const probes = import.meta.glob(['./probes/*.py', '!./probes/joystick.py'], {
  eager: true, import: 'default', query: '?raw',
});
it.each(Object.entries(probes))('runs the self-contained hardware probe %s in the simulator', async (_, source) => {
  const result = await run(String(source));
  expect(result.status, result.message).toBe('finished');
  expect(result.screen).toBeDefined();
});

it('updates same-colour bars and preserves each entry in an explicit series', async () => {
  const result = await execute(`
c.barchart.add(90)
c.barchart.add(10)
`);
  expect(result.screen!.pixels[32 * 128 + 32]).toBe(0);
  const series = await execute('c.barchart.set_data([90, 10])');
  expect(series.screen!.pixels[32 * 128 + 32]).toBe(0xffffff);
  expect(series.screen!.pixels[32 * 128 + 96]).toBe(0);
});

it('keeps a frozen manual frame across repeated commits until the next render', () => {
  const display = new Display();
  display.command('auto 0|');
  for (let i = 1; i < 10; i++) {
    display.setPixel(0, 0, i);
    display.command('render |');
  }
  const last = display.takeFrame()!;
  display.setPixel(0, 0, 42);
  expect(display.takeFrame()).toBeUndefined();
  display.command('render |');
  expect(display.takeFrame()!.pixels![0]).toBe(42);
  expect(last.pixels![0]).toBe(9);
});

it('reuses the previous raster on text and brightness changes, including while LEDs change', async () => {
  const updates: boolean[] = [];
  const result = await run(`import cyberpi as c, time
c.screen.fill("green")
time.sleep(0.1)
c.display.show_label("Hallo")
time.sleep(0.1)
c.display.set_bri(60)
time.sleep(0.1)
c.led.on("red")
`, 'empty', 60, () => 0, frame => {
    if (frame.screen) updates.push(!!frame.screen.pixels);
  });
  expect(updates).toEqual([true, false, false]);
  expect(result.panel).toEqual({ leds: Array(5).fill(0xff0000), display: 'Hallo' });
  expect(result.screen!.pixels[0]).toBe(0xff00);
  expect(result.screen!.brightness).toBe(60);
});

it('stages joystick ink until render and redraws subsequent presses in automatic mode', async () => {
  // Right, A, B, Right. Without an explicit mode, the pen moves before the
  // second segment becomes visible. A publishes it. B enables live updates.
  const inputs = [0, 32, 0, 1, 0, 2, 0, 32, 0];
  const frames: number[][] = [];
  const publishedAt: string[] = [];
  const result = await run(joystickProbe, 'empty', 12, () => inputs.shift() ?? 0, frame => {
    if (frame.screen?.pixels) {
      publishedAt.push(...frame.output);
      const row = frame.screen.pixels.subarray(40 * 128);
      frames.push([row[64], row[70], row[78]]);
    }
  });
  expect(result.output).toEqual(['Start 40', 'Rechts 72', 'Bild', 'Automatik', 'Rechts 80']);
  expect(publishedAt).toEqual(['Start 40', 'Bild', 'Rechts 80']);
  expect(frames).toEqual([[0xdcff, 0, 0], [0xdcff, 0xdcff, 0], [0xdcff, 0xdcff, 0xdcff]]);
  expect(result.waiting).toBe(true);
});

it('keeps sprite-only changes pending until an explicit refresh or automatic mode', async () => {
  const frames: number[] = [];
  const result = await run(`import cyberpi, time
s = cyberpi.sprite()
s.draw_pixel([0xff0000], 1, 1)
time.sleep(0.1)
print("render")
cyberpi.screen.render()
s.set_pixel(0, 0, 0xff00)
time.sleep(0.1)
print("auto")
cyberpi.screen.enable_autorender()
time.sleep(0.1)
`, 'empty', 40, undefined, frame => {
    if (!frame.screen?.pixels) return;
    expect(frame.output).toEqual([frames.length ? 'auto' : 'render']);
    frames.push(frame.screen.pixels[64 * 128 + 64]);
  });
  expect(result.status, result.message).toBe('finished');
  expect(frames).toEqual([0xff0000, 0xff00]);
});

it('keeps labels, console, pixels, charts and tables live after waiting for input', async () => {
  let tick = 0;
  const updates: string[] = [];
  const result = await run(`import event, time, cyberpi as c
@event.is_press("a")
def show():
    c.display.show_label("Text")
    time.sleep(0.05)
    c.console.print("Hallo")
    time.sleep(0.05)
    c.screen.set_pixel(127, 1, 255)
    time.sleep(0.05)
    c.linechart.add(50)
    c.linechart.add(50)
    time.sleep(0.05)
    c.table.add(1, 1, "Wert")
`, 'empty', 24, () => ++tick === 3 ? 1 : 0, frame => {
    if (frame.screen) updates.push(frame.panel.display);
  });
  expect(updates).toEqual(['Text', 'Text\nHallo', 'Text\nHallo', 'Text\nHallo', 'Wert\nText\nHallo']);
  expect(result.panel.display).toBe('Wert\nText\nHallo');
  expect(result.screen!.pixels[128 + 127]).toBe(255);
  expect(result.screen!.pixels[63 * 128 + 127]).toBe(0xffffff);
});
