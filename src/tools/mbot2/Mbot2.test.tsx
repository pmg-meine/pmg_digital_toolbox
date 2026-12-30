// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import Mbot2 from './Mbot2';
import type { VisualizationProps } from './viewTypes';
import { stubResizeObserver } from './resizeObserverStub';

beforeEach(() => { stubResizeObserver(); });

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
  click('Einblendungen');
  const checkbox = screen.getByLabelText('Bildrate (FPS)');
  expect(screen.queryByTitle('Bildrate der laufenden Simulation')).toBeNull();

  fireEvent.click(checkbox);
  expect(screen.getByText('– FPS')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));

  act(() => {
    for (let frame = 0; frame <= 30; frame++) nextFrame(frame * 1000 / 60);
  });
  expect(screen.getByText('60 FPS')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  expect(screen.getByText('– FPS')).toBeTruthy();
  expect(cancelFrame).toHaveBeenCalled();

  fireEvent.click(checkbox);
  expect(screen.queryByTitle('Bildrate der laufenden Simulation')).toBeNull();
});

vi.mock('./three/ThreeSimulationView', () => ({
  default: ({ snapshot, path }: VisualizationProps) => <div data-testid="three-view"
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
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  act(() => {
    vi.advanceTimersByTime(200);
    nextFrame(200);
  });
  expect(screen.getByText('0.2 s')).toBeTruthy();
  click('Einblendungen');
  fireEvent.click(screen.getByLabelText('Missionszonen'));
  click('Einblendungen');
  await act(async () => {
    click('3D');
  });
  expect(screen.getByTestId('three-view')).toBeTruthy();
  expect((screen.getByLabelText('Missionszonen') as HTMLInputElement).checked).toBe(false);
  expect(screen.getByText('0.2 s')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  act(() => {
    vi.advanceTimersByTime(200);
    nextFrame(400);
  });
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  const time = screen.getByText(/^[0-9]+\.[0-9] s$/).textContent;
  expect(Number.parseFloat(time!)).toBeGreaterThan(.2);
  click('2D');
  expect(screen.getByText(time!)).toBeTruthy();
  expect(screen.getByRole('img', { name: /Draufsicht/ })).toBeTruthy();
});

vi.mock('./blockly/BlocklyWorkspace', async () => {
  const { forwardRef, useEffect, useImperativeHandle, useRef } = await import('react');
  const { RobotProgram } = await import('./blockly/program');
  type Handle = import('./blockly/BlocklyWorkspace').ProgrammingHandle;
  type Feedback = import('./blockly/program').ProgramFeedback;
  return {
    default: forwardRef<Handle, {
      onReady: (ready: boolean) => void;
      onFeedback: (feedback: Feedback) => void;
    }>(function TestWorkspace({ onReady, onFeedback }, ref) {
      const program = useRef(new RobotProgram(onFeedback));
      useEffect(() => { onReady(true); }, [onReady]);
      useImperativeHandle(ref, () => ({
        start() {
          program.current.start('printValue("Startwert"); setMotors(50, 50); waitSeconds(0.5); stopMotors();');
          return true;
        },
        tick: api => program.current.tick(api),
        pause: () => program.current.pause(),
        resume: () => program.current.resume(),
        stop: api => program.current.stop(api),
      }), []);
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
  click('Einblendungen');
  fireEvent.click(screen.getByLabelText('Fahrspur'));
  click('Einblendungen');
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  act(() => {
    vi.advanceTimersByTime(200);
    nextFrame(200);
  });
  expect(screen.getByText('50 / 50 U/min')).toBeTruthy();
  await act(async () => { click('Beide'); });
  expect(screen.getByRole('img', { name: /Draufsicht/ })).toBeTruthy();
  expect(Number(screen.getByTestId('three-view').textContent)).toBeCloseTo(.2, 1);
  click('Programm');
  expect(screen.queryByRole('img', { name: /Draufsicht/ })).toBeNull();
  expect(document.querySelector('#output')?.hasAttribute('inert')).toBe(true);
  const originalScene = screen.getByTestId('three-view');
  click('Simulationsfenster öffnen');
  const overlay = screen.getByRole('dialog', { name: 'Simulationsfenster' });
  const originalMap = within(overlay).getByRole('img', { name: /Draufsicht/ });
  expect(overlay.contains(originalScene)).toBe(true);
  click('Vollbild im Simulationsfenster');
  const exit = within(overlay).getByRole('button');
  expect(exit.getAttribute('aria-label')).toBe('Vollbild im Simulationsfenster verlassen');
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
  expect(within(overlay).getByRole('button', { name: 'Beide', pressed: true })).toBeTruthy();
  click('Simulationsfenster schließen');
  expect(screen.queryByRole('img', { name: /Draufsicht/ })).toBeNull();
  expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  click('Simulation');
  expect(screen.getByTestId('three-view')).toBe(originalScene);
  expect(document.querySelector('#editor')?.hasAttribute('inert')).toBe(true);
  expect(Number(screen.getByTestId('three-view').textContent)).toBeCloseTo(.3, 1);
  click('Geteilt');
  expect(screen.getByRole('button', { name: 'Beide', pressed: true })).toBeTruthy();
  const map = screen.getByRole('img', { name: /Draufsicht/ });
  const scene = screen.getByTestId('three-view');
  expect(map.querySelector('g[transform]')?.getAttribute('transform')).toContain(scene.dataset.position);
  expect(map.querySelector('polyline')?.getAttribute('points')).toBe(scene.dataset.path);
  expect(screen.getByTestId('blockly-workspace')).toBe(workspace);
  expect(screen.getByText('0.3 s')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  act(() => { vi.advanceTimersByTime(1000); });
  click('Programmausgabe');
  expect(screen.getByText('Programm pausiert.')).toBeTruthy();
  click('Panel einklappen');
  click('Programm');
  click('Geteilt');
  expect(screen.getByRole('button', { name: 'Programmausgabe', pressed: true })).toBeTruthy();
  expect(screen.queryByText('Programm pausiert.')).toBeNull();
  click('Panel ausklappen');
  click('2D');
  fireEvent.click(screen.getByRole('button', { name: 'Fortsetzen' }));
  act(() => { vi.advanceTimersByTime(500); });
  expect(screen.getByText('Programm beendet.')).toBeTruthy();
  expect(screen.getByText('Startwert')).toBeTruthy();
  expect(screen.getByText('0.5 s')).toBeTruthy();
  click('Messwerte');
  expect(screen.getByText('150° / 150°')).toBeTruthy();
  expect(screen.getByText('0 / 0 U/min')).toBeTruthy();
  expect(screen.getByTestId('blockly-workspace')).toBe(workspace);
});

it('keeps layers open for multiple changes and dismisses them before the window', async () => {
  await renderSimulator();
  click('Programm');
  click('Simulationsfenster öffnen');
  const trigger = screen.getByRole('button', { name: 'Einblendungen' });
  const layers = () => screen.queryByRole('group', { name: 'Einblendungen' });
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

it('restores feedback and placement after exiting window fullscreen and clears it on layout changes', async () => {
  await renderSimulator();
  click('Programm');
  click('Simulationsfenster öffnen');
  click('Programmausgabe');
  click('Panel einklappen');
  click('Vollbild im Simulationsfenster');
  expect(screen.queryByRole('button', { name: 'Roboter positionieren' })).toBeNull();
  expect(screen.queryByLabelText(/Fenstergröße ändern/)).toBeNull();
  click('Vollbild im Simulationsfenster verlassen');
  expect(screen.getByRole('button', { name: 'Roboter positionieren' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Programmausgabe', pressed: true })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Panel ausklappen' })).toBeTruthy();
  click('Vollbild im Simulationsfenster');
  click('Geteilt');
  expect(screen.getByRole('button', { name: 'Einblendungen' })).toBeTruthy();
  click('Programm');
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
  await act(async () => { click('Beide'); });
  expect(screen.getByTestId('three-view').dataset.position).toBe('translate(30 76)');

  click('Start');
  expect(placement()).toBeNull();
  act(() => { vi.advanceTimersByTime(200); });
  click('Pause');
  expect(placement()).toBeNull();
  click('Stopp');
  const stopped = screen.getByText(/^[\d.]+ \/ [\d.]+ cm$/).textContent;
  expect(stopped).not.toBe('30.0 / 76.0 cm');
  expect(placement()).toBeTruthy();
  click('Start');
  expect(screen.getByText(stopped!)).toBeTruthy();
  act(() => { vi.advanceTimersByTime(200); });
  click('Stopp');
  expect(screen.queryByText(stopped!)).toBeNull();
  click('Zurücksetzen');
  expect(screen.getByText('30.0 / 75.0 cm')).toBeTruthy();
});
