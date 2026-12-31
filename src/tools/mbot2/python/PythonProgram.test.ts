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
  program.start('while True: pass', api);
  expect(postMessage).toHaveBeenCalledOnce();
  const frame: Frame = { status: 'running', message: '', motors: [60, -60],
    resets: [], panel: emptyPanel, output: ['Hallo'] };
  program.pause();
  workers[0].onmessage!({ data: frame });
  expect(program.ready).toBe(true);
  expect(api.snapshot().left).toBe(0);
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'paused' }));
  program.resume();
  program.tick(api);
  expect(api.snapshot()).toMatchObject({ left: 60, right: 60 });
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ output: ['Hallo'] }));
  program.button(1, true);
  program.button(1, false);
  program.request(api);
  expect(postMessage.mock.calls[1][0][27]).toBe(2);
  workers[0].onmessage!({ data: frame });
  program.stop(api);
  expect(program.ready).toBe(false);
  expect(terminate).toHaveBeenCalledOnce();
  expect(api.snapshot().left).toBe(0);
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'stopped', output: ['Hallo'] }));
  program.start('pass', api);
  expect(workers[0].onmessage).toBeNull();
  expect(workers).toHaveLength(2);
  workers[1].onmessage!({ data: { ...frame, status: 'error', message: 'Fehler', output: [] } });
  program.tick(api);
  expect(terminate).toHaveBeenCalledTimes(2);
  expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'error', message: 'Fehler' }));
  expect(api.snapshot().right).toBe(0);
});
