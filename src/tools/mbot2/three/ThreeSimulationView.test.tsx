// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { environments } from '../environments';
import { defaultLayers } from '../ViewControls';
import { Simulation } from '../simulation';
import { createSimulationScene } from './scene';
import ThreeSimulationView from './ThreeSimulationView';

vi.mock('./scene', () => ({ createSimulationScene: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('zooms, selects and resets the camera in the 3D view without rebuilding the scene', () => {
  const scene = { render: vi.fn(), setCamera: vi.fn(), zoom: vi.fn(), dispose: vi.fn() };
  vi.mocked(createSimulationScene).mockReturnValue(scene);
  const environment = environments[0];
  const snapshot = new Simulation(environment).snapshot();
  const view = (fullscreen: boolean) =>
    <ThreeSimulationView visible fullscreen={fullscreen} environment={environment} snapshot={snapshot}
      path={[]} onFallback={vi.fn()} overlays={defaultLayers} onOverlays={vi.fn()} frameRate={null} />;
  const { rerender } = render(view(false));
  fireEvent.click(screen.getByRole('button', { name: '3D vergrößern' }));
  fireEvent.click(screen.getByRole('button', { name: '3D verkleinern' }));
  expect(scene.zoom.mock.calls).toEqual([[.8], [1.25]]);
  const open = () => fireEvent.click(screen.getByRole('button', { name: 'Kamera 3D' }));
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Draufsicht' }));
  expect(scene.setCamera).toHaveBeenCalledWith('top', snapshot);
  expect(screen.queryByRole('group')).toBeNull();
  rerender(view(true));
  expect(screen.queryByRole('button')).toBeNull();
  rerender(view(false));
  open();
  expect(screen.getByRole('button', { name: 'Draufsicht', pressed: true })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Kamera zurücksetzen' }));
  expect(scene.setCamera).toHaveBeenLastCalledWith('top', snapshot);
  expect(scene.setCamera).toHaveBeenCalledTimes(2);
  expect(createSimulationScene).toHaveBeenCalledTimes(1);
});

it('suspends drawing when hidden and reuses the camera and a single frame loop on reveal', () => {
  const scene = { render: vi.fn(), setCamera: vi.fn(), zoom: vi.fn(), dispose: vi.fn() };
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
    environment, path: [], fullscreen: false, onFallback: vi.fn(),
    overlays: defaultLayers, onOverlays: vi.fn(), frameRate: null,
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
