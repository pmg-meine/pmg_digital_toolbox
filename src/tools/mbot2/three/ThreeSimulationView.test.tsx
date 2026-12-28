// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { environments } from '../environments';
import { Simulation } from '../simulation';
import { createSimulationScene } from './scene';
import ThreeSimulationView from './ThreeSimulationView';

vi.mock('./scene', () => ({ createSimulationScene: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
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
    environment, path: [], onFallback: vi.fn(),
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
