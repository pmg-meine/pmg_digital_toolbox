import { OutputHistory } from '../OutputHistory';
import type { Chunk } from './protocol/api';
import { bytes } from './protocol/wire';

type Entry = { time: string; text: string; stream?: string };
const time = () => new Date().toLocaleTimeString('de-DE');
const maxPending = 65536;

export class ConsoleBuffer {
  timestamps = true;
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
  private history = new OutputHistory<Entry>(line => line.text);
  private systemDiscarded = 0;
  private system: Entry[] = [];
  private listeners = new Set<() => void>();
  private snapshot = this.getSnapshot();

  private getSnapshot() {
    return {
      lines: this.history.snapshot(), discarded: this.history.discarded,
      system: this.system, systemDiscarded: this.systemDiscarded,
    };
  }

  read = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  log(text: string) {
    if (this.system.length === 100) this.systemDiscarded++;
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
    for (const { text, stream = '', droppedBytes } of this.pending) {
      const lost = this.dropped + droppedBytes;
      if (lost) {
        this.history.append({ time: now, text: '[' + lost + ' Byte fehlen]\n' });
        this.partial.clear();
        this.dropped = 0;
      }
      for (const part of text.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
        const previous = this.partial.get(stream);
        const line = { time: previous?.time ?? now, text: ((previous?.text ?? '') + part).slice(-4096), stream };
        this.history.append(line, previous);
        if (part.endsWith('\n')) this.partial.delete(stream);
        else this.partial.set(stream, line);
      }
    }
    this.pending = [];
    this.size = 0;
    this.snapshot = this.getSnapshot();
    for (const listener of this.listeners) listener();
  }

  resetStream() {
    this.flush();
    this.partial.clear();
  }

  clear(system: boolean) {
    if (system) {
      this.system = [];
      this.systemDiscarded = 0;
    } else {
      this.pending = [];
      this.size = 0;
      this.history = new OutputHistory<Entry>(line => line.text);
      this.partial.clear();
      this.dropped = 0;
    }
    this.flush();
  }
}
