// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { togglePanes, toggleViews } from './visibilityTestHelpers';
import { FloatingOutput } from './Readings';
import { WindowMode } from './OutputWindow';
import Mbot2 from './Mbot2';
import type { VisualizationProps } from './viewTypes';
import { emptyPanel, type Frame } from './python/bridge';
import { stubResizeObserver } from './resizeObserverStub';

class SimulationWorker {
  static runs: SimulationWorker[] = [];
  onmessage?: (event: { data: Frame }) => void;
  terminate = vi.fn();
  private steps = 0;

  constructor() { SimulationWorker.runs.push(this); }

  postMessage = vi.fn(() => {
    const status = this.steps === 30 ? 'finished' : 'running';
    this.onmessage?.({ data: {
      status, message: status === 'finished' ? 'Programm beendet.' : '',
      executionLocations: status === 'finished' ? [] : [{ filename: 'main.py', line: 4 }],
      motors: [50, -50], resets: [], panel: emptyPanel, output: this.steps++ ? [] : ['Startwert'],
    } });
  });
}

beforeEach(() => {
  stubResizeObserver();
  SimulationWorker.runs = [];
  vi.stubGlobal('Worker', SimulationWorker);
});

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function renderSimulator() {
  render(<Mbot2 />);
  await act(async () => {
    await vi.dynamicImportSettled();
    await import('./blockly/BlocklyWorkspace');
  });
}

it('optionally displays the animation frame rate and clears it when paused', async () => {
  vi.useFakeTimers();
  let nextFrame: FrameRequestCallback;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    nextFrame = callback;
    return 1;
  });
  const cancelFrame = vi.fn();
  vi.stubGlobal('cancelAnimationFrame', cancelFrame);

  await renderSimulator();
  click('Einblendungen 2D');
  const checkbox = screen.getByLabelText('Bildrate (FPS)');
  expect(screen.queryByTitle('Bildrate der laufenden Simulation')).toBeNull();

  fireEvent.click(checkbox);
  expect(screen.getByText('– FPS')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Simulation starten' }));

  act(() => {
    for (let frame = 0; frame <= 30; frame++) nextFrame(frame * 1000 / 60);
  });
  expect(screen.getByText('60 FPS')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Simulation pausieren' }));
  expect(screen.getByText('– FPS')).toBeTruthy();
  expect(cancelFrame).toHaveBeenCalled();

  fireEvent.click(checkbox);
  expect(screen.queryByTitle('Bildrate der laufenden Simulation')).toBeNull();
});

vi.mock('./three/ThreeSimulationView', () => ({
  default: ({ snapshot, path, overlays }: VisualizationProps) => <div data-testid="three-view"
    data-zones={overlays.zones}
    data-position={`translate(${snapshot.x} ${snapshot.y})`}
    data-path={path.map(point => `${point.x},${point.y}`).join(' ')}>
    {snapshot.time}
  </div>,
}));

it('switches visualization modes during execution without resetting telemetry or controls', async () => {
  vi.useFakeTimers();
  let nextFrame: FrameRequestCallback;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    nextFrame = callback;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());

  await renderSimulator();
  fireEvent.click(screen.getByRole('button', { name: 'Simulation starten' }));
  act(() => {
    vi.advanceTimersByTime(200);
    nextFrame(200);
  });
  expect(screen.getByText('0.2 s')).toBeTruthy();
  click('Einblendungen 2D');
  fireEvent.click(screen.getByLabelText('Missionszonen'));
  click('Einblendungen 2D');
  toggleViews('3D', '2D');
  await act(async () => { await vi.dynamicImportSettled(); });
  expect(screen.getByTestId('three-view').dataset.zones).toBe('true');
  expect(screen.queryByRole('img', { name: /Draufsicht/ })).toBeNull();
  expect(screen.getByText('0.2 s')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Simulation pausieren' })).toBeTruthy();
  act(() => {
    vi.advanceTimersByTime(200);
    nextFrame(400);
  });
  fireEvent.click(screen.getByRole('button', { name: 'Simulation pausieren' }));
  const time = screen.getByText(/^[0-9]+\.[0-9] s$/).textContent;
  expect(Number.parseFloat(time!)).toBeGreaterThan(.2);
  toggleViews('2D', '3D');
  click('Einblendungen 2D');
  expect(screen.getByRole('checkbox', { name: 'Missionszonen', checked: false })).toBeTruthy();
  expect(screen.getByText(time!)).toBeTruthy();
  expect(screen.getByRole('img', { name: /Draufsicht/ })).toBeTruthy();
});

vi.mock('./blockly/BlocklyWorkspace', async () => {
  const { forwardRef, useEffect, useImperativeHandle } = await import('react');
  type Handle = import('./blockly/BlocklyWorkspace').ProgrammingHandle;
  const source = () => 'import time, mbot2\nprint("Startwert")\nmbot2.forward(50)\ntime.sleep(0.5)';
  return {
    default: forwardRef<Handle, {
      onReady: (ready: boolean) => void;
    }>(function TestWorkspace({ onReady }, ref) {
      useEffect(() => { onReady(true); }, [onReady]);
      useImperativeHandle(ref, () => ({ getPython: source, prepareRun: source }), []);
      return <div data-testid="blockly-workspace" />;
    }),
  };
});

it('keeps Blockly execution and workspace intact while switching views', async () => {
  vi.useFakeTimers();
  let nextFrame: FrameRequestCallback;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    nextFrame = callback;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());

  await renderSimulator();
  expect((screen.getByLabelText('Steuerung') as HTMLSelectElement).value).toBe('blockly');
  expect(screen.queryByText('Manuell')).toBeNull();
  expect(screen.getByLabelText('Szenario').closest('#output')).toBeTruthy();
  const workspace = screen.getByTestId('blockly-workspace');
  click('Einblendungen 2D');
  fireEvent.click(screen.getByLabelText('Fahrspur'));
  click('Einblendungen 2D');
  fireEvent.click(screen.getByRole('button', { name: 'Simulation starten' }));
  act(() => {
    vi.advanceTimersByTime(200);
    nextFrame(200);
  });
  expect(screen.getByText('50 / 50 U/min')).toBeTruthy();
  toggleViews('3D');
  await act(async () => { await vi.dynamicImportSettled(); });
  expect(screen.getByRole('img', { name: /Draufsicht/ })).toBeTruthy();
  expect(Number(screen.getByTestId('three-view').textContent)).toBeCloseTo(.2, 1);
  togglePanes('Simulation');
  expect(screen.queryByRole('img', { name: /Draufsicht/ })).toBeNull();
  expect(document.querySelector('#output')?.hasAttribute('inert')).toBe(true);
  const originalScene = screen.getByTestId('three-view');
  click('Simulationsfenster öffnen');
  const overlay = screen.getByRole('dialog', { name: 'Simulationsfenster' });
  const originalMap = within(overlay).getByRole('img', { name: /Draufsicht/ });
  expect(overlay.contains(originalScene)).toBe(true);
  click('Vollbild im Simulationsfenster');
  expect(within(overlay).getByRole('button', { name: 'Vollbild im Simulationsfenster verlassen' })).toBeTruthy();
  expect(within(overlay).getByRole('button', { name: 'CyberPi' })).toBeTruthy();
  expect(within(overlay).queryByRole('combobox')).toBeNull();
  expect(within(overlay).getByRole('img')).toBe(originalMap);
  expect(within(overlay).getByTestId('three-view')).toBe(originalScene);
  act(() => {
    vi.advanceTimersByTime(100);
    nextFrame(300);
  });
  expect(Number(originalScene.textContent)).toBeCloseTo(.3, 1);
  fireEvent.keyDown(originalMap, { key: 'Escape' });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Vollbild im Simulationsfenster' }));
  expect(within(overlay).getByText('2D + 3D')).toBeTruthy();
  click('Simulationsfenster schließen');
  expect(screen.queryByRole('img', { name: /Draufsicht/ })).toBeNull();
  expect(screen.getByRole('button', { name: 'Simulation pausieren' })).toBeTruthy();
  togglePanes('Simulation', 'Programm');
  expect(screen.getByTestId('three-view')).toBe(originalScene);
  expect(document.querySelector('#editor')?.hasAttribute('inert')).toBe(true);
  expect(Number(screen.getByTestId('three-view').textContent)).toBeCloseTo(.3, 1);
  togglePanes('Programm');
  expect(screen.getByText('2D + 3D')).toBeTruthy();
  const map = screen.getByRole('img', { name: /Draufsicht/ });
  const scene = screen.getByTestId('three-view');
  expect(map.querySelector('g[transform]')?.getAttribute('transform')).toContain(scene.dataset.position);
  expect(map.querySelector('polyline')?.getAttribute('points')).toBe(scene.dataset.path);
  expect(screen.getByTestId('blockly-workspace')).toBe(workspace);
  expect(screen.getByText('0.3 s')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Simulation pausieren' }));
  act(() => { vi.advanceTimersByTime(1000); });
  click('Programmausgabe');
  expect(screen.getByText('Programm pausiert.')).toBeTruthy();
  click('Panel einklappen');
  togglePanes('Simulation');
  togglePanes('Simulation');
  expect(screen.getByRole('button', { name: 'Programmausgabe', pressed: true })).toBeTruthy();
  expect(screen.queryByText('Programm pausiert.')).toBeNull();
  click('Panel ausklappen');
  toggleViews('3D');
  fireEvent.click(screen.getByRole('button', { name: 'Simulation fortsetzen' }));
  act(() => { vi.advanceTimersByTime(500); });
  expect(screen.getByText('Programm beendet.')).toBeTruthy();
  expect(screen.getByText(/^\[\d{2}:\d{2}:\d{2}\] Startwert$/)).toBeTruthy();
  expect(screen.getByText('0.5 s')).toBeTruthy();
  click('Messwerte');
  expect(screen.getByText('150° / 150°')).toBeTruthy();
  expect(screen.getByText('0 / 0 U/min')).toBeTruthy();
  expect(screen.getByTestId('blockly-workspace')).toBe(workspace);
});

it('keeps layers open for multiple changes and dismisses them before the window', async () => {
  await renderSimulator();
  togglePanes('Simulation');
  click('Simulationsfenster öffnen');
  const trigger = screen.getByRole('button', { name: 'Einblendungen 2D' });
  const layers = () => screen.queryByRole('group', { name: 'Einblendungen 2D' });
  expect(layers()).toBeNull();
  fireEvent.click(trigger);
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  const grid = within(layers()!).getByRole('checkbox', { name: 'Raster' });
  fireEvent.click(grid);
  fireEvent.click(within(layers()!).getByRole('checkbox', { name: 'Fahrspur' }));
  fireEvent.keyDown(grid, { key: 'Escape' });
  expect(layers()).toBeNull();
  expect(document.activeElement).toBe(trigger);
  fireEvent.click(trigger);
  expect(within(layers()!).getByRole('checkbox', { name: 'Raster', checked: false })).toBeTruthy();
  fireEvent.pointerDown(screen.getByRole('img', { name: /Draufsicht/ }));
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  expect(screen.getByRole('dialog', { name: 'Simulationsfenster' })).toBeTruthy();
});

it('allows placement in window fullscreen, restores feedback on exit and leaves fullscreen on layout changes', async () => {
  await renderSimulator();
  togglePanes('Simulation');
  click('Simulationsfenster öffnen');
  click('Programmausgabe');
  click('Panel einklappen');
  click('Vollbild im Simulationsfenster');
  const robot = screen.getByRole('button', { name: 'Roboter positionieren' });
  fireEvent.keyDown(robot, { key: 'ArrowDown' });
  expect(screen.getByLabelText('Fenstergröße ändern (oben links)')).toBeTruthy();
  click('Vollbild im Simulationsfenster verlassen');
  expect(screen.getByRole('button', { name: 'Roboter positionieren' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Programmausgabe', pressed: true })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Panel ausklappen' })).toBeTruthy();
  click('Messwerte');
  expect(screen.getByText('30.0 / 76.0 cm')).toBeTruthy();
  click('Vollbild im Simulationsfenster');
  togglePanes('Simulation');
  expect(screen.getByRole('button', { name: 'Einblendungen 2D' })).toBeTruthy();
  togglePanes('Simulation');
  click('Simulationsfenster öffnen');
  expect(screen.getByRole('button', { name: 'Vollbild im Simulationsfenster' })).toBeTruthy();
});

it('allows placement only between runs and restarts from the stopped pose', async () => {
  vi.useFakeTimers();
  await renderSimulator();
  const placement = () => screen.queryByRole('button', { name: 'Roboter positionieren' });
  fireEvent.keyDown(placement()!, { key: 'ArrowDown' });
  click('15° nach links drehen');
  expect(screen.getByText('30.0 / 76.0 cm')).toBeTruthy();
  expect(screen.getAllByText('345°')).toHaveLength(2);
  expect(screen.getByText('-15°')).toBeTruthy();
  toggleViews('3D');
  await act(async () => { await vi.dynamicImportSettled(); });
  expect(screen.getByTestId('three-view').dataset.position).toBe('translate(30 76)');

  click('Simulation starten');
  expect(placement()).toBeNull();
  act(() => { vi.advanceTimersByTime(200); });
  click('Simulation pausieren');
  expect(placement()).toBeNull();
  click('Simulation stoppen');
  const stopped = screen.getByText(/^[\d.]+ \/ [\d.]+ cm$/).textContent;
  expect(stopped).not.toBe('30.0 / 76.0 cm');
  expect(placement()).toBeTruthy();
  click('Simulation starten');
  expect(screen.getByText(stopped!)).toBeTruthy();
  act(() => { vi.advanceTimersByTime(200); });
  click('Simulation stoppen');
  expect(screen.queryByText(stopped!)).toBeNull();
  click('Zurücksetzen');
  expect(screen.getByText('30.0 / 75.0 cm')).toBeTruthy();
});

it('zooms out past the whole map, clamps the scale and resets pan and zoom through the camera menu', async () => {
  await renderSimulator();
  const map = screen.getByLabelText('2D-Karte verschieben');
  const initial = map.getAttribute('viewBox');
  click('2D verkleinern');
  click('2D verkleinern');
  expect(map.getAttribute('viewBox')).toBe('-100 -75 400 300');
  expect(screen.getByRole('button', { name: '2D verkleinern' }).hasAttribute('disabled')).toBe(true);
  fireEvent.keyDown(map, { key: 'ArrowDown' });
  click('Kamera 2D');
  click('Kamera zurücksetzen');
  expect(map.getAttribute('viewBox')).toBe(initial);
});

it('overlays recent prints only in window fullscreen and keeps console history after expiry', async () => {
  vi.useFakeTimers();
  await renderSimulator();
  togglePanes('Simulation');
  click('Simulationsfenster öffnen');
  click('Simulation starten');
  act(() => { vi.advanceTimersByTime(100); });
  click('Simulation pausieren');
  expect(screen.queryByText('Startwert')).toBeNull();
  click('Vollbild im Simulationsfenster');
  expect(screen.getByText('Startwert')).toBeTruthy();
  click('Vollbild im Simulationsfenster verlassen');
  expect(screen.queryByText('Startwert')).toBeNull();
  click('Simulationsfenster schließen');
  act(() => { vi.advanceTimersByTime(3000); });
  click('Simulationsfenster öffnen');
  click('Vollbild im Simulationsfenster');
  expect(screen.queryByText('Startwert')).toBeNull();
  click('Vollbild im Simulationsfenster verlassen');
  click('Programmausgabe');
  expect(screen.getByText(/^\[\d{2}:\d{2}:\d{2}\] Startwert$/)).toBeTruthy();
});

it('expires floating lines independently after three seconds even when paused or the log rolls over', () => {
  vi.useFakeTimers();
  const print = (outputCount: number, output: string[]) =>
    <WindowMode.Provider value="fullscreen">
      <FloatingOutput feedback={{ status: 'paused', message: '', executionLocations: [], outputCount, output }} />
    </WindowMode.Provider>;
  const { rerender } = render(print(100, ['Wert']));
  act(() => { vi.advanceTimersByTime(1800); });
  rerender(print(102, ['Wert', 'Wert', 'Ende']));
  expect(screen.getAllByText('Wert')).toHaveLength(2);
  act(() => { vi.advanceTimersByTime(1200); });
  expect(screen.getAllByText('Wert')).toHaveLength(1);
  expect(screen.getByText('Ende')).toBeTruthy();
  act(() => { vi.advanceTimersByTime(1800); });
  expect(screen.queryByText('Ende')).toBeNull();
  expect(screen.queryByText('Wert')).toBeNull();
});

it('releases pending workers on reset, scenario and language changes and teardown', async () => {
  vi.useFakeTimers();
  await renderSimulator();
  const runs = SimulationWorker.runs;
  click('Simulation starten');
  expect(runs[0].postMessage).toHaveBeenCalledWith(expect.objectContaining({ traceExecution: true }));
  click('Zurücksetzen');
  expect(runs[0].terminate).toHaveBeenCalledOnce();
  click('Simulation starten');
  fireEvent.change(screen.getByLabelText('Szenario'), { target: { value: '1' } });
  expect(runs[1].terminate).toHaveBeenCalledOnce();
  click('Simulation starten');
  const controller = screen.getByLabelText('Steuerung');
  fireEvent.change(controller, { target: { value: 'python' } });
  expect(runs[2].terminate).toHaveBeenCalledOnce();
  click('Simulation starten');
  expect(runs[3].postMessage).toHaveBeenCalledWith(expect.objectContaining({ traceExecution: true }));
  fireEvent.change(controller, { target: { value: 'blockly' } });
  expect(runs[3].terminate).toHaveBeenCalledOnce();
  click('Simulation starten');
  cleanup();
  expect(runs[4].terminate).toHaveBeenCalledOnce();
});
