// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { environments } from '../environments';
import { Simulation } from '../simulation';
import { createSimulationScene } from './scene';
import ThreeSimulationView from './ThreeSimulationView';

vi.mock('./scene', () => ({ createSimulationScene: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('selects and resets the camera from the toolbar without rebuilding the scene', () => {
  const scene = { render: vi.fn(), setCamera: vi.fn(), dispose: vi.fn() };
  vi.mocked(createSimulationScene).mockReturnValue(scene);
  const environment = environments[0];
  const snapshot = new Simulation(environment).snapshot();
  const slot = render(<div />).container;
  const toolbar = within(slot);
  const view = (cameraSlot: HTMLElement | null) =>
    <ThreeSimulationView visible environment={environment} snapshot={snapshot}
      path={[]} cameraSlot={cameraSlot} onFallback={vi.fn()}
      overlays={{ grid: true, trajectory: false, zones: true, footprint: false, sensors: true, rays: false }} />;
  const { rerender } = render(view(slot));
  const open = () => fireEvent.click(toolbar.getByRole('button', { name: 'Kamera' }));
  open();
  fireEvent.click(toolbar.getByRole('button', { name: 'Draufsicht' }));
  expect(scene.setCamera).toHaveBeenCalledWith('top', snapshot);
  expect(toolbar.queryByRole('group')).toBeNull();
  rerender(view(null));
  expect(toolbar.queryByRole('button')).toBeNull();
  rerender(view(slot));
  open();
  expect(toolbar.getByRole('button', { name: 'Draufsicht', pressed: true })).toBeTruthy();
  fireEvent.click(toolbar.getByRole('button', { name: 'Kamera zurücksetzen' }));
  expect(scene.setCamera).toHaveBeenLastCalledWith('top', snapshot);
  expect(scene.setCamera).toHaveBeenCalledTimes(2);
  expect(createSimulationScene).toHaveBeenCalledTimes(1);
});

it('suspends drawing when hidden and reuses the camera and a single frame loop on reveal', () => {
  const scene = { render: vi.fn(), setCamera: vi.fn(), dispose: vi.fn() };
  vi.mocked(createSimulationScene).mockReturnValue(scene);
  let id = 0;
  const frames = new Map<number, FrameRequestCallback>();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (handle: number) => frames.delete(handle));

  const environment = environments[0];
  const simulation = new Simulation(environment);
  const props = {
    environment, path: [], cameraSlot: null, onFallback: vi.fn(),
    overlays: { grid: true, trajectory: false, zones: true, footprint: false, sensors: true, rays: false },
  };
  const view = (visible: boolean) =>
    <ThreeSimulationView {...props} visible={visible} snapshot={simulation.snapshot()} />;
  const { rerender, unmount } = render(view(true));
  expect(frames.size).toBe(1);
  rerender(view(false));
  expect(frames.size).toBe(0);
  simulation.step(1 / 60);
  rerender(view(true));
  rerender(view(true));
  expect(frames.size).toBe(1);
  expect(createSimulationScene).toHaveBeenCalledTimes(1);
  act(() => {
    const callback = frames.get(id)!;
    frames.delete(id);
    callback(100);
  });
  expect(scene.render).toHaveBeenCalledWith(expect.objectContaining({ snapshot: simulation.snapshot() }));
  expect(frames.size).toBe(1);
  unmount();
  expect(frames.size).toBe(0);
  expect(scene.dispose).toHaveBeenCalledTimes(1);
});
