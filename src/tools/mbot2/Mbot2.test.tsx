// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Mbot2 from './Mbot2';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('optionally displays the animation frame rate and clears it when paused', () => {
  vi.useFakeTimers();
  let nextFrame: FrameRequestCallback;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    nextFrame = callback;
    return 1;
  });
  const cancelFrame = vi.fn();
  vi.stubGlobal('cancelAnimationFrame', cancelFrame);

  render(<Mbot2 />);
  const checkbox = screen.getByRole('checkbox', { name: 'Bildrate (FPS)' });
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
  default: ({ snapshot }: { snapshot: { time: number } }) => <div data-testid="three-view">{snapshot.time}</div>,
}));

it('switches visualization modes during execution without resetting telemetry or controls', async () => {
  vi.useFakeTimers();
  let nextFrame: FrameRequestCallback;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    nextFrame = callback;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());

  render(<Mbot2 />);
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  act(() => {
    vi.advanceTimersByTime(200);
    nextFrame(200);
  });
  expect(screen.getByText('0.2 s')).toBeTruthy();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Missionszonen' }));
  await act(async () => {
    fireEvent.change(screen.getByLabelText('Ansicht'), { target: { value: '3d' } });
  });
  expect(screen.getByTestId('three-view')).toBeTruthy();
  expect((screen.getByRole('checkbox', { name: 'Missionszonen' }) as HTMLInputElement).checked).toBe(false);
  expect(screen.getByText('0.2 s')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  act(() => {
    vi.advanceTimersByTime(200);
    nextFrame(400);
  });
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  const time = screen.getByText(/^[0-9]+\.[0-9] s$/).textContent;
  expect(Number.parseFloat(time!)).toBeGreaterThan(.2);
  fireEvent.change(screen.getByLabelText('Ansicht'), { target: { value: '2d' } });
  expect(screen.getByText(time!)).toBeTruthy();
  expect(screen.getByRole('img', { name: /Draufsicht/ })).toBeTruthy();
});
