import { afterEach, expect, it, vi } from 'vitest';
import { simulationHistory } from './OutputHistory';
import { ConsoleBuffer } from './hardware/ConsoleBuffer';

afterEach(() => { vi.useRealTimers(); });

it('keeps exactly 2 MiB including multibyte characters and line endings', () => {
  const history = simulationHistory();
  const line = '💡'.repeat(255) + 'äx';
  for (let i = 0; i < 2048; i++) history.append(line);
  expect(history.discarded).toBe(0);
  history.append('new');
  expect(history.discarded).toBe(1);
  expect(history.snapshot()).toHaveLength(2048);
  expect(history.snapshot().at(-1)).toBe('new');
});

it('bounds robot lines across chunks and resets the eviction counter on clear', () => {
  const buffer = new ConsoleBuffer();
  const append = (text: string) => buffer.append({ subscriptionId: 'test', text, droppedBytes: 0 });
  for (let i = 0; i < 5; i++) append('x\n'.repeat(1000));
  append('Hal');
  append('lo\n');
  buffer.resetStream();
  expect(buffer.read().lines).toHaveLength(5000);
  expect(buffer.read().lines.at(-1)?.text).toBe('Hallo\n');
  expect(buffer.read().discarded).toBe(1);
  buffer.clear(false);
  expect(buffer.read().discarded).toBe(0);
  expect(buffer.read().lines).toHaveLength(0);
});

it('counts UTF-8 bytes of completed robot lines only once across flushes', () => {
  const buffer = new ConsoleBuffer();
  const append = (text: string) => buffer.append({ subscriptionId: 'test', text, droppedBytes: 0 });
  for (let i = 0; i < 32; i++) {
    for (let j = 0; j < 16; j++) append('ä'.repeat(2047) + 'x\n');
    buffer.resetStream();
  }
  expect(buffer.read().discarded).toBe(0);
  vi.useFakeTimers();
  append('a');
  vi.advanceTimersByTime(100);
  append('b\n');
  buffer.resetStream();
  expect(buffer.read().discarded).toBe(1);
  expect(buffer.read().lines.at(-1)?.text).toBe('ab\n');
});
