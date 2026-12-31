import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, vi } from 'vitest';
import { environments } from '../environments';
import { simulationStep } from '../runtime';
import { Simulation } from '../simulation';
import { applyFrame, readPins, type Frame } from './bridge';
import { runMicroPython } from './interpreter';

const wasm = readFileSync(new URL('./runtime/micropython.wasm', import.meta.url));
beforeAll(() => vi.stubGlobal('self', { location: { href: '' } }));
afterAll(() => vi.unstubAllGlobals());

export async function run(source: string, environment = 'empty', limit = 1200, buttons = () => 0,
  trace?: (frame: Frame) => void) {
  const robot = new Simulation(environments.find(item => item.id === environment)!);
  const output: string[] = [];
  let steps = 0;
  // Withhold the next clock tick to inspect an infinite program.
  let suspend: (frame: Frame) => void;
  const suspended = new Promise<Frame>(resolve => { suspend = resolve; });
  const result = runMicroPython(source, readPins(robot), async frame => {
    trace?.(frame);
    if (++steps >= limit || (environment === 'line' && robot.snapshot().mission === 'Mission erfüllt')) {
      suspend(frame);
      return new Promise<number[]>(() => {});
    }
    output.push(...frame.output);
    applyFrame(robot, frame);
    robot.step(simulationStep);
    return readPins(robot, buttons());
  }, wasm, !!trace);
  const frame = await Promise.race([result, suspended]);
  output.push(...frame.output);
  if (frame.status !== 'running') applyFrame(robot, frame);
  return { ...frame, output, snapshot: robot.snapshot() };
}
