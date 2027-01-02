import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, vi } from 'vitest';
import { environments } from '../environments';
import { simulationStep } from '../runtime';
import { Simulation } from '../simulation';
import { applyFrame, emptyPanel, readPins, updatePanel, type Frame, type PanelState } from './bridge';
import { runMicroPython } from './interpreter';

const wasm = readFileSync(new URL('./runtime/micropython.wasm', import.meta.url));
beforeAll(() => vi.stubGlobal('self', { location: { href: '' } }));
afterAll(() => vi.unstubAllGlobals());

export async function run(source: string, environment = 'empty', limit = 1200, buttons = () => 0,
  trace?: (frame: Frame & { panel: PanelState }) => void) {
  const robot = new Simulation(environments.find(item => item.id === environment)!);
  const output: string[] = [];
  let panel = emptyPanel;
  let steps = 0;
  // Withhold the next clock tick to inspect an infinite program.
  let suspend: (frame: Frame) => void;
  const suspended = new Promise<Frame>(resolve => { suspend = resolve; });
  const result = runMicroPython(source, readPins(robot), async frame => {
    panel = updatePanel(panel, frame);
    trace?.({ ...frame, panel });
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
  const { screen, ...indicators } = updatePanel(panel, frame);
  return { ...frame, panel: indicators, screen, output, snapshot: robot.snapshot() };
}
