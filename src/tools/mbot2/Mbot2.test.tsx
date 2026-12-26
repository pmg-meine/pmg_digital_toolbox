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
