const maxLines = 5_000;
const maxBytes = 2 * 1024 * 1024;
const encoder = new TextEncoder();

// Count UTF-8 payload including line breaks, independently of display options.
// Keep sizes alongside the lines so appending never re-encodes the history.
export class OutputHistory<T> {
  private lines: T[] = [];
  private sizes: number[] = [];
  private bytes = 0;
  discarded = 0;

  constructor(private format: (line: T) => string) {}

  append(line: T, previous?: T) {
    const size = encoder.encode(this.format(line)).length;
    const index = previous === undefined ? -1 : this.lines.lastIndexOf(previous);
    if (index >= 0) {
      this.bytes -= this.sizes[index];
      this.lines[index] = line;
      this.sizes[index] = size;
    } else {
      this.lines.push(line);
      this.sizes.push(size);
    }
    this.bytes += size;
    while (this.lines.length > maxLines || this.bytes > maxBytes) {
      this.lines.shift();
      this.bytes -= this.sizes.shift()!;
      this.discarded++;
    }
  }

  snapshot() {
    return this.lines.slice();
  }
}

export function simulationHistory() {
  return new OutputHistory<string>(line => line + '\n');
}
