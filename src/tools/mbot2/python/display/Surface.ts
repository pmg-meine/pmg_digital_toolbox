export const side = 128;
export const transparent = -1;

// Packed RGB, with a separate transparent value for local sprite surfaces.
// Clip the iteration bounds too, so very large off-screen shapes stay cheap.
export class Surface {
  readonly pixels: Int32Array;

  constructor(readonly width = side, readonly height = side) {
    this.pixels = new Int32Array(width * height).fill(transparent);
  }

  get(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return transparent;
    return this.pixels[y * this.width + x];
  }

  set(x: number, y: number, color: number) {
    if (x >= 0 && y >= 0 && x < this.width && y < this.height) this.pixels[y * this.width + x] = color;
  }

  private span(y: number, left: number, right: number, color: number) {
    const start = Math.max(0, Math.ceil(left));
    const end = Math.min(this.width, Math.floor(right) + 1);
    if (start < end) this.pixels.fill(color, y * this.width + start, y * this.width + end);
  }

  line(x: number, y: number, endX: number, endY: number, color: number, width: number) {
    const dx = endX - x;
    const dy = endY - y;
    const length = Math.max(Math.abs(dx), Math.abs(dy), 1);
    const horizontal = Math.abs(dx) >= Math.abs(dy);
    const direction = (horizontal ? dx : dy) >= 0 ? 1 : -1;
    const start = direction * (horizontal ? x : y);
    const radius = Math.floor(width / 2);
    for (let i = Math.max(0, -side - radius - start); i <= Math.min(length, side + radius - start); i++) {
      const px = Math.round(x + dx * i / length);
      const py = Math.round(y + dy * i / length);
      for (let row = Math.max(0, py - radius); row < Math.min(this.height, py - radius + width); row++) {
        this.span(row, px - radius, px - radius + width - 1, color);
      }
    }
  }

  ellipse(x: number, y: number, rx: number, ry: number, stroke: number, width: number, fill: number) {
    for (let row = Math.max(0, y - ry); row <= Math.min(this.height - 1, y + ry); row++) {
      const dy = row - y;
      const half = Math.round(rx * Math.sqrt(1 - (dy / Math.max(1, ry)) ** 2));
      if (fill !== transparent) this.span(row, x - half, x + half, fill);
      if (stroke === transparent) continue;
      if (Math.abs(dy) >= ry - width || rx <= width) this.span(row, x - half, x + half, stroke);
      else {
        const inner = Math.round((rx - width) * Math.sqrt(1 - (dy / (ry - width)) ** 2));
        this.span(row, x - half, x - inner, stroke);
        this.span(row, x + inner, x + half, stroke);
      }
    }
  }

  polygon(points: number[], stroke: number, width: number, fill: number, closed = true) {
    if (closed && fill !== transparent) {
      for (let row = 0; row < this.height; row++) {
        const intersections: number[] = [];
        for (let i = 0; i < points.length; i += 2) {
          const j = (i + 2) % points.length;
          const y = points[i + 1], end = points[j + 1];
          if ((y > row) === (end > row)) continue;
          intersections.push(points[i] + (row - y) * (points[j] - points[i]) / (end - y));
        }
        intersections.sort((a, b) => a - b);
        for (let i = 1; i < intersections.length; i += 2) {
          this.span(row, intersections[i - 1], intersections[i], fill);
        }
      }
    }
    if (stroke === transparent) return;
    for (let i = closed ? 0 : 2; i < points.length; i += 2) {
      const j = i || points.length;
      this.line(points[j - 2], points[j - 1], points[i], points[i + 1], stroke, width);
    }
  }
}
