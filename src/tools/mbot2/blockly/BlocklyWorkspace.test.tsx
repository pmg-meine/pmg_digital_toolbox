// @vitest-environment jsdom
import { createRef } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import * as Blockly from 'blockly/core';
import { idleFeedback } from '../program';
import { stubResizeObserver } from '../resizeObserverStub';
import { PythonProgram } from '../python/PythonProgram';
import { Simulation } from '../simulation';
import { environments } from '../environments';
import BlocklyWorkspace, { type ProgrammingHandle } from './BlocklyWorkspace';

// Exercise the real workspace, generator and preview without SVG layout.
const highlight = vi.fn();
let workspace: Blockly.Workspace;
vi.mock('blockly/core', async importOriginal => {
  const { default: core } = await importOriginal<{ default: typeof Blockly }>();
  return { ...core, inject() {
    workspace = new core.Workspace();
    return Object.assign(workspace, { getToolbox: () => null, setTheme: vi.fn(), scroll: vi.fn(), highlightBlock: highlight });
  } };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('shares the exact preview with the worker, editor, download and upload and uses the running map', async () => {
  stubResizeObserver();
  const postMessage = vi.fn();
  vi.stubGlobal('Worker', class { postMessage = postMessage; terminate = vi.fn(); });
  const createObjectURL = vi.fn((_blob: Blob) => 'blob:test');
  vi.stubGlobal('URL', class extends URL { static createObjectURL = createObjectURL; static revokeObjectURL = vi.fn(); });
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const ref = createRef<ProgrammingHandle>();
  const onOpenPython = vi.fn(() => true);
  const props = { ref, onFeedback: vi.fn(), onReady: vi.fn(), onOpenPython, locked: false, feedback: idleFeedback };
  const { rerender } = render(<BlocklyWorkspace {...props} />);
  fireEvent.change(screen.getByLabelText('Beispiele'), { target: { value: 'distance' } });
  const text = workspace.getBlocksByType('text', false)[0];
  text.setFieldValue('  Grüße 💡  ', 'TEXT');
  const print = text.getParent()!;
  const button = workspace.newBlock('robot_button');
  const stop = workspace.newBlock('robot_stop');
  button.nextConnection!.connect(stop.previousConnection!);
  const pixel = workspace.newBlock('robot_pixel');
  stop.nextConnection!.connect(pixel.previousConnection!);
  const trigger = screen.getByRole('button', { name: 'MicroPython-Vorschau' });
  const dialog = trigger.nextElementSibling as HTMLDialogElement;
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; };
  fireEvent.click(trigger);
  const source = dialog.querySelector('pre')!.textContent!;
  expect(source).toContain('  Grüße 💡  ');
  expect(source).not.toContain(print.id);
  expect(source.match(/cyberpi\.screen\.enable_autorender\(\)/g)).toHaveLength(1);
  expect(source).toContain('cyberpi.screen.set_pixel(');
  expect(source).toContain('@event.is_press("a")');
  expect(ref.current!.getPython()).toBe(source);
  fireEvent.click(screen.getByText('main.py herunterladen'));
  expect((download.mock.instances[0] as HTMLAnchorElement).download).toBe('main.py');
  const reader = new FileReader();
  const contents = new Promise(resolve => { reader.onload = () => resolve(reader.result); });
  reader.readAsText(createObjectURL.mock.calls[0][0]);
  expect(await contents).toBe(source);
  fireEvent.click(screen.getByText('Im Editor öffnen'));
  expect(onOpenPython).toHaveBeenCalledWith(source);

  const simulation = new Simulation(environments[0]);
  const program = new PythonProgram(vi.fn(), vi.fn());
  program.start(ref.current!.prepareRun()!, simulation, true);
  expect(postMessage).toHaveBeenCalledWith(expect.objectContaining({ source, traceExecution: true }));
  const location = (code: string) => ({ filename: 'main.py', line: source.split('\n').findIndex(line => line.includes(code)) + 1 });
  const executionLocations = [location('print(')];
  rerender(<BlocklyWorkspace {...props} locked feedback={{ status: 'running', message: '', executionLocations }} />);
  expect(highlight).toHaveBeenLastCalledWith(print.id, true);
  rerender(<BlocklyWorkspace {...props} locked feedback={{ status: 'paused', message: '', executionLocations }} />);
  expect(highlight).toHaveBeenLastCalledWith(print.id, true);
  const other = location('EM_stop');
  const both = { ...idleFeedback, executionLocations: [...executionLocations, other] };
  highlight.mockClear();
  rerender(<BlocklyWorkspace {...props} locked feedback={{ ...both, status: 'running' }} />);
  expect(highlight.mock.calls).toEqual([[stop.id, true]]);
  rerender(<BlocklyWorkspace {...props} locked feedback={{ ...both, status: 'running', executionLocations: [other] }} />);
  expect(highlight.mock.calls).toEqual([[stop.id, true], [print.id, false]]);
  program.stop(simulation);
  rerender(<BlocklyWorkspace {...props} />);
  expect(highlight).toHaveBeenLastCalledWith(null);
  text.setFieldValue('Neu', 'TEXT');
  expect(ref.current!.getPython()).not.toBe(source);
  expect(ref.current!.prepareRun()).toContain('Neu');
});
