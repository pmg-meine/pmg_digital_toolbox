import type { Chunk } from './protocol/api';
import { bytes } from './protocol/wire';

type Entry = { time: string; text: string; stream?: string };
const time = () => new Date().toLocaleTimeString('de-DE');
const maxPending = 65536;

export class ConsoleBuffer {
  clearedThrough = 0;
  simulationTimes: string[] = [];
  private count = 0;

  recordSimulation(count: number, retained: number) {
    if (!count || count < this.count) {
      this.clearedThrough = this.count = 0;
      this.simulationTimes = [];
    }
    const added = Math.min(count - this.count, retained);
    if (added) {
      this.simulationTimes = [...this.simulationTimes, ...Array(added).fill(time())].slice(-retained);
    }
    this.count = count;
  }

  private timer?: ReturnType<typeof setTimeout>;
  private pending: Chunk[] = [];
  private size = 0;
  private dropped = 0;
  private partial = new Map<string, Entry>();
  private lines: Entry[] = [];
  private system: Entry[] = [];
  private listeners = new Set<() => void>();
  private snapshot = { lines: this.lines, system: this.system };
  read = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  log(text: string) {
    this.system = [...this.system.slice(-99), { time: time(), text }];
    this.schedule();
  }

  append(chunk: Chunk) {
    const length = bytes(chunk.text);
    if (length > 4096) return;
    this.pending.push(chunk);
    this.size += length;
    while (this.size > maxPending || this.pending.length > 1024) {
      const removed = this.pending.shift()!;
      const count = bytes(removed.text);
      this.size -= count;
      this.dropped += count + removed.droppedBytes;
    }
    this.schedule();
  }

  private schedule() {
    this.timer ??= setTimeout(() => this.flush(), 100);
  }

  private flush() {
    clearTimeout(this.timer);
    this.timer = undefined;
    const now = time();
    const lines = [...this.lines];
    for (const { text, stream = '', droppedBytes } of this.pending) {
      const lost = this.dropped + droppedBytes;
      if (lost) {
        lines.push({ time: now, text: '[' + lost + ' Byte fehlen]\n' });
        this.partial.clear();
        this.dropped = 0;
      }
      for (const part of text.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
        const previous = this.partial.get(stream);
        const line = { time: previous?.time ?? now, text: ((previous?.text ?? '') + part).slice(-4096), stream };
        const index = previous ? lines.lastIndexOf(previous) : -1;
        if (index >= 0) lines[index] = line;
        else lines.push(line);
        if (part.endsWith('\n')) this.partial.delete(stream);
        else this.partial.set(stream, line);
      }
    }
    this.pending = [];
    this.size = 0;
    this.lines = lines.slice(-200);
    this.snapshot = { lines: this.lines, system: this.system };
    for (const listener of this.listeners) listener();
  }

  resetStream() {
    this.flush();
    this.partial.clear();
  }

  clear(system: boolean) {
    if (system) this.system = [];
    else {
      this.pending = [];
      this.lines = [];
      this.partial.clear();
      this.dropped = 0;
    }
    this.flush();
  }
}
