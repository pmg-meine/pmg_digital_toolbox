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
          program.current.start('setMotors(50, 50); waitSeconds(0.5); stopMotors();');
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
  await import('./blockly/BlocklyWorkspace');
  vi.useFakeTimers();
  let nextFrame: FrameRequestCallback;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    nextFrame = callback;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());

  render(<Mbot2 />);
  await act(async () => {
    fireEvent.change(screen.getByLabelText('Steuerung'), { target: { value: 'blockly' } });
    await vi.dynamicImportSettled();
  });
  const workspace = screen.getByTestId('blockly-workspace');
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  act(() => {
    vi.advanceTimersByTime(200);
    nextFrame(200);
  });
  expect(screen.getByText('50 / 50 U/min')).toBeTruthy();
  await act(async () => {
    fireEvent.change(screen.getByLabelText('Ansicht'), { target: { value: '3d' } });
  });
  expect(screen.getByTestId('blockly-workspace')).toBe(workspace);
  expect(screen.getByText('0.2 s')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  act(() => { vi.advanceTimersByTime(1000); });
  expect(screen.getByText('Programm pausiert.')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Ansicht'), { target: { value: '2d' } });
  fireEvent.click(screen.getByRole('button', { name: 'Fortsetzen' }));
  act(() => { vi.advanceTimersByTime(500); });
  expect(screen.getByText('Programm beendet.')).toBeTruthy();
  expect(screen.getByText('0.5 s')).toBeTruthy();
  expect(screen.getByText('150° / 150°')).toBeTruthy();
  expect(screen.getByText('0 / 0 U/min')).toBeTruthy();
  expect(screen.getByTestId('blockly-workspace')).toBe(workspace);
});
