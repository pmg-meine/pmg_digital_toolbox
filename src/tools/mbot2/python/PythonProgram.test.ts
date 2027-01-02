import { afterEach, expect, it, vi } from 'vitest';
import { environments } from '../environments';
import { Simulation } from '../simulation';
import { PythonProgram } from './PythonProgram';
import { emptyPanel, type Frame } from './bridge';

afterEach(() => vi.unstubAllGlobals());

it('holds responses during pause and discards the worker and pending commands on stop', () => {
  const postMessage = vi.fn();
  const terminate = vi.fn();
  const workers: TestWorker[] = [];
  class TestWorker {
    constructor() { workers.push(this); }
    postMessage = postMessage;
    terminate = terminate;
    onmessage?: (event: { data: Frame }) => void;
  }
  vi.stubGlobal('Worker', TestWorker);
  const api = new Simulation(environments[0]);
  const report = vi.fn();
  const program = new PythonProgram(report, vi.fn());
  program.start('while True: pass', api, true);
  const stale = workers[0].onmessage!;
  expect(postMessage).toHaveBeenCalledOnce();
  const frame: Frame = { status: 'running', message: '', motors: [60, -60],
    executionLocations: [{ filename: 'main.py', line: 1 }],
    resets: [], panel: emptyPanel, output: ['Hallo'] };
  program.pause();
  workers[0].onmessage!({ data: frame });
  program.tick(api);
  program.request(api);
  expect(postMessage).toHaveBeenCalledOnce();
  expect(program.ready).toBe(true);
  expect(api.snapshot().left).toBe(0);
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'paused' }));
  program.resume();
  program.tick(api);
  expect(api.snapshot()).toMatchObject({ left: 60, right: 60 });
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ output: ['Hallo'] }));
  program.pause();
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({
    status: 'paused', executionLocations: frame.executionLocations,
  }));
  program.resume();
  const reports = report.mock.calls.length;
  workers[0].onmessage!({ data: { ...structuredClone(frame), output: [] } });
  program.tick(api);
  expect(report).toHaveBeenCalledTimes(reports);
  program.button(1, true);
  program.button(1, false);
  program.request(api);
  expect(postMessage.mock.calls[1][0][27]).toBe(2);
  workers[0].onmessage!({ data: frame });
  program.button(0, true);
  program.stop(api);
  expect(program.ready).toBe(false);
  expect(terminate).toHaveBeenCalledOnce();
  expect(api.snapshot().left).toBe(0);
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'stopped', executionLocations: [], output: ['Hallo'] }));
  program.start('pass', api);
  expect(workers[0].onmessage).toBeNull();
  expect(workers).toHaveLength(2);
  expect(postMessage.mock.calls.at(-1)![0].pins[27]).toBe(0);
  stale({ data: frame });
  expect(program.ready).toBe(false);
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'running', executionLocations: [] }));
  workers[1].onmessage!({ data: { ...frame, status: 'error', message: 'Fehler', output: [] } });
  program.tick(api);
  expect(terminate).toHaveBeenCalledTimes(2);
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'error', message: 'Fehler', executionLocations: frame.executionLocations }));
  expect(api.snapshot().right).toBe(0);
});

it('bounds console history across frames, clears locations on completion and resets the next run', () => {
  class TestWorker {
    onmessage?: (event: { data: Frame }) => void;
    postMessage = vi.fn();
    terminate = vi.fn();
    constructor() { current = this; }
  }
  let current: TestWorker;
  vi.stubGlobal('Worker', TestWorker);
  const api = new Simulation(environments[0]);
  const report = vi.fn();
  const program = new PythonProgram(report, vi.fn());
  program.start('print(1)', api);
  for (let i = 0; i <= 100; i++) {
    current!.onmessage!({ data: {
      status: i < 100 ? 'running' : 'finished', message: '', motors: [10, 0],
      executionLocations: i < 100 ? [{ filename: 'main.py', line: 1 }] : [],
      resets: [], panel: emptyPanel, output: Array.from({ length: 50 }, (_, j) => String(i * 50 + j)),
    } });
    program.tick(api);
  }
  expect(current!.terminate).toHaveBeenCalledOnce();
  expect(api.snapshot().left).toBe(0);
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({
    status: 'finished', executionLocations: [], outputCount: 5050,
    output: Array.from({ length: 5000 }, (_, i) => String(i + 50)),
  }));
  program.start('pass', api);
  expect(report.mock.calls.at(-1)![0].output).toBeUndefined();
  program.dispose();
});
