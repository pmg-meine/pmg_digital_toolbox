import { side, Surface, transparent } from './Surface';

export interface Caption {
  text: string;
  size: number;
  color: number;
  x: number;
  y: number;
  width: number;
  height: number;
  // Alignment within the rectangle, from 0 (start) to 2 (end).
  horizontal: number;
  vertical: number;
}

// A producer can supply just RGB pixels, without any firmware or Blockly state.
export interface ScreenFrame {
  pixels: Int32Array;
  captions: Caption[];
  brightness: number;
  rotation: number;
  on: boolean;
}

// Only the first picture and changes to the raster need a pixel payload.
export type ScreenUpdate = Omit<ScreenFrame, 'pixels'> & { pixels?: Int32Array };

interface Sprite {
  surface: Surface;
  x: number;
  y: number;
  visible: boolean;
  scale: number;
}

// Sprite coordinates are local to the bitmap. Sample at the destination so
// even a very large percentage scale costs at most one screen of work.
function sample(sprite: Sprite, x: number, y: number) {
  const { surface, scale } = sprite;
  const left = sprite.x - Math.floor(surface.width * scale / 2);
  const top = sprite.y - Math.floor(surface.height * scale / 2);
  return surface.get(Math.floor((x - left) / scale), Math.floor((y - top) / scale));
}

function caption(text: string, size: number, color: number, x = 0, y = 0,
  width = side, height = side, horizontal = 0, vertical = 0): Caption {
  return { text, size, color, x, y, width, height, horizontal, vertical };
}

class Chart {
  samples: { value: number; color: number }[] = [];
  low = 0;
  high = 100;
  step = 1;
  visible = false;

  constructor(private bars: boolean) {}

  update(action: string, a: number, b: number, color: number) {
    switch (action) {
      case 'hide': this.visible = false; break;
      case 'show': this.visible = true; break;
      case 'clear': this.samples = []; break;
      case 'range': this.low = a; this.high = b; break;
      case 'step': this.step = Math.max(1, Math.min(side, Math.round(b))); break;
      case 'append':
      case 'add': {
        this.visible = true;
        // A series has explicit positions. Single bars use the brush colour as their key.
        const bar = this.bars && action === 'add' && this.samples.find(item => item.color === color);
        if (bar) bar.value = a;
        else this.samples.push({ value: a, color });
        if (this.samples.length > (this.bars ? 25 : side)) this.samples.shift();
        break;
      }
      case 'set':
        if (Number.isInteger(b) && b >= 0 && b < this.samples.length) this.samples[b].value = a;
        break;
    }
  }

  draw(target: Surface) {
    if (!this.visible || !this.samples.length) return;
    const items = this.bars ? this.samples : this.samples.slice(-Math.ceil(side / this.step) - 1);
    const step = this.bars ? side / items.length : this.step;
    let previous = 0;
    for (const [i, { value, color }] of items.entries()) {
      const ratio = Math.max(0, Math.min(1, (value - this.low) / (this.high - this.low)));
      const y = 127 - Math.round(127 * ratio);
      const x = this.bars ? Math.floor(i * step) : 127 - (items.length - i - 1) * step;
      if (this.bars) {
        for (let column = x + 1; column < Math.floor(x + step) - 1; column++) {
          target.line(column, y, column, 127, color, 1);
        }
      } else if (i) target.line(x - step, previous, x, y, color, 1);

      previous = y;
    }
  }
}

class Table {
  cells = new Map<number, { row: number; column: number; text: string; color: number }>();
  visible = false;

  draw(target: Surface): Caption[] {
    if (!this.visible || !this.cells.size) return [];
    const cells = [...this.cells.values()];
    const width = side / Math.max(...cells.map(c => c.column));
    const height = side / Math.max(...cells.map(c => c.row));
    for (let x = 0; x < side; x += width) target.line(Math.floor(x), 0, Math.floor(x), 127, 0x506078, 1);
    for (let y = 0; y < side; y += height) target.line(0, y, 127, y, 0x506078, 1);
    return cells.map(c => caption(c.text, 12, c.color, (c.column - 1) * width + 1,
      (c.row - 1) * height + 1, width - 2, height - 2, 1, 1));
  }
}

export class Display {
  private background = new Surface();
  private ink = new Surface();
  private sprites = new Map<number, Sprite>();
  private labels = new Map<number, Caption>();
  private table = new Table();
  private lines = new Chart(false);
  private bars = new Chart(true);
  private console?: Caption;
  private power = true;
  private brightness = 100;
  private rotation = 0;
  private mode: 'default' | 'automatic' | 'manual' = 'default';
  private interactive = false;
  private dirty = false;
  private refreshRequested = false;
  private pending?: ScreenFrame;
  private manualSurface?: Surface;
  private published?: ScreenFrame;

  constructor() {
    this.background.pixels.fill(0);
  }

  read(x: number, y: number, backgroundOnly = false) {
    const base = this.background.get(x, y);
    if (backgroundOnly) return base;
    let color = this.ink.get(x, y);
    if (color === transparent) color = base;
    for (const sprite of this.sprites.values()) {
      if (!sprite.visible) continue;
      const pixel = sample(sprite, x, y);
      if (pixel !== transparent) color = pixel;
    }
    return color;
  }

  setPixel(x: number, y: number, color: number) {
    if (this.background.get(x, y) === color) return;
    this.background.set(x, y, color);
    this.changed('pixel');
  }

  // The first wait for input separates startup from later joystick drawing.
  // This is a conservative approximation only for programs without a mode.
  beginInteraction() {
    this.interactive = true;
  }

  private changed(operation: string) {
    this.dirty = true;
    if (this.mode === 'manual') return;
    if (this.mode === 'default') {
      if (operation === 'sprite') return;
      if (this.interactive && (operation === 'pen' || operation === 'wipe')) return;
    }
    this.refreshRequested = true;
  }

  private compose(target = new Surface()): ScreenFrame {
    target.pixels.set(this.background.pixels);
    for (let i = 0; i < target.pixels.length; i++) {
      if (this.ink.pixels[i] !== transparent) target.pixels[i] = this.ink.pixels[i];
    }
    for (const sprite of this.sprites.values()) {
      if (!sprite.visible) continue;
      for (let i = 0; i < target.pixels.length; i++) {
        const color = sample(sprite, i % side, Math.floor(i / side));
        if (color !== transparent) target.pixels[i] = color;
      }
    }
    this.lines.draw(target);
    this.bars.draw(target);
    const captions = this.table.draw(target);
    captions.push(...this.labels.values());
    if (this.console) captions.push(this.console);
    return { pixels: target.pixels, captions, on: this.power, brightness: this.brightness, rotation: this.rotation };
  }

  // At most one immutable update per simulation tick. In manual mode a render
  // freezes the current picture even if drawing continues in the same slice.
  takeFrame(): ScreenUpdate | undefined {
    const frame = this.refreshRequested ? this.compose() : this.pending;
    if (this.refreshRequested) this.dirty = false;
    this.refreshRequested = false;
    this.pending = undefined;
    this.manualSurface = undefined;
    if (!frame) return;
    const last = this.published;
    const samePixels = last && frame.pixels.every((color, i) => color === last.pixels[i]);
    if (samePixels && last.brightness === frame.brightness && last.rotation === frame.rotation &&
        last.on === frame.on && JSON.stringify(last.captions) === JSON.stringify(frame.captions)) return;
    this.published = frame;
    return samePixels ? { ...frame, pixels: undefined } : frame;
  }

  // The WASM port emits one bounded, synchronous call. Numeric arguments are
  // separate from free-form text, which can itself contain pipes and newlines.
  command(message: string) {
    const split = message.indexOf('|');
    const text = split < 0 ? '' : message.slice(split + 1, split + 2049);
    const [op, ...fields] = (split < 0 ? message : message.slice(0, split)).split(' ');
    const args = fields.map(Number);
    if (args.length > 260 || args.some(value => !Number.isFinite(value))) return;
    if (op !== 'line' && op !== 'bar' &&
        args.some(value => !Number.isInteger(value) || Math.abs(value) > 0x7fffffff)) return;
    const [a, b, c, d, e, f, g] = args;
    if (op === 'line' || op === 'bar') {
      if (args.length !== 3 || (text === 'range' && a >= b)) return;
    }
    if (op === 'sprite' && args.length < 4) return;
    switch (op) {
      case 'auto':
        if (!a && this.refreshRequested) this.commit();
        this.mode = a ? 'automatic' : 'manual';
        this.refreshRequested = !!a && this.dirty;
        return;
      case 'render':
        if (this.dirty) this.commit();
        return;
      case 'clear':
        this.labels.clear();
        this.console = undefined;
        this.background.pixels.fill(0);
        this.ink.pixels.fill(transparent);
        this.lines = new Chart(false);
        this.bars = new Chart(true);
        this.table = new Table();
        this.sprites.clear();
        break;
      case 'power': this.power = !!a; break;
      case 'brightness': this.brightness = Math.max(0, Math.min(100, a)); break;
      case 'rotate': this.rotation = a; break;
      case 'fill': this.background.pixels.fill(a); break;
      case 'label':
        if (args.length === 7 && a >= 0 && a < 8 && b > 0 && b <= 32) {
          this.labels.set(a, caption(text, b, c, d, e, side, side, f, g));
        }
        break;
      case 'erase': this.labels.delete(a); break;
      case 'console': this.console = text && a > 0 && a <= 32 ? caption(text, a, b) : undefined; break;
      case 'pen': this.ink.line(a, b, c, d, e, Math.min(side, f)); break;
      case 'wipe': this.ink.pixels.fill(transparent); break;
      case 'line': case 'bar': {
        const chart = op === 'line' ? this.lines : this.bars;
        chart.update(text, a, b, c);
        break;
      }
      case 'cell':
        if (a >= 1 && a <= 4 && b >= 1 && b <= 3) {
          this.table.cells.set(4 * a + b, { row: a, column: b, text, color: c });
          this.table.visible = true;
        }
        break;
      case 'table':
        if (text === 'clear') this.table.cells.clear();
        this.table.visible = text !== 'hide';
        break;
      case 'sprite': this.sprite(args, text); break;
      default: return;
    }
    this.changed(op);
  }

  private commit() {
    // Successive explicit renders within this tick replace the same buffer.
    this.manualSurface ??= new Surface();
    this.pending = this.compose(this.manualSurface);
    this.dirty = false;
    this.refreshRequested = false;
  }

  private sprite([id, stroke, weight, fill, ...points]: number[], action: string) {
    if (id < 0 || id >= 8 || weight < 1 || weight > side) return;
    const [x, y, w, h] = points;
    if (['line', 'polygon'].includes(action) && points.length % 2) return;
    if (action === 'delete') {
      this.sprites.delete(id);
      return;
    }
    const sprite = this.sprites.get(id) ?? { surface: new Surface(), x: 64, y: 64, visible: true, scale: 1 };
    this.sprites.set(id, sprite);
    const surface = sprite.surface;
    switch (action) {
      case 'resize':
        if (x > 0 && x <= side && y > 0 && y <= side) sprite.surface = new Surface(x, y);
        break;
      case 'scale':
        if (x > 0) sprite.scale = x / 100;
        break;
      case 'move': sprite.x = x; sprite.y = y; break;
      case 'visible': sprite.visible = !!x; break;
      case 'pixel': surface.set(x, y, stroke); break;
      case 'ellipse': surface.ellipse(x, y, w, h, stroke, weight, fill); break;
      case 'rect':
        surface.polygon([x, y, x + w - 1, y, x + w - 1, y + h - 1, x, y + h - 1], stroke, weight, fill);
        break;
      case 'polygon': case 'line':
        surface.polygon(points, stroke, weight, fill, action === 'polygon');
        break;
    }
  }
}
