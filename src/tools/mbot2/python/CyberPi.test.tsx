// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CyberPi } from './CyberPi';
import { emptyPanel } from './bridge';

afterEach(cleanup);

it('routes shortcuts only during simulation and releases held inputs on blur or pause', () => {
  const onButton = vi.fn();
  const panel = (running: boolean) => <CyberPi state={emptyPanel} onButton={onButton} running={running} />;
  const { rerender } = render(panel(false));
  fireEvent.keyDown(window, { key: 'ArrowUp' });
  expect(onButton).not.toHaveBeenCalled();
  rerender(panel(true));
  for (const [index, key] of ['a', 'b', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'x'].entries()) {
    fireEvent.keyDown(window, { key });
    fireEvent.keyDown(window, { key, repeat: true });
    fireEvent.keyUp(window, { key });
    expect(onButton.mock.calls).toEqual([[index, true], [index, false]]);
    onButton.mockClear();
  }
  fireEvent.keyDown(window, { key: 'ArrowLeft' });
  fireEvent.blur(window);
  fireEvent.keyDown(window, { key: 'ArrowDown' });
  rerender(panel(false));
  expect(onButton.mock.calls).toEqual([[4, true], [4, false], [3, true], [3, false]]);
});

it('preserves editing, native controls, map panning and modified shortcuts', () => {
  const onButton = vi.fn();
  render(<div className="mbot">
    <CyberPi state={emptyPanel} onButton={onButton} running />
    <input /><select /><div className="mbot-programming">Editor</div>
    <div onKeyDown={event => event.preventDefault()}>Karte</div>
  </div>);
  for (const target of [screen.getByRole('textbox'), screen.getByRole('combobox'),
    screen.getByText('Editor'), screen.getByText('Karte')]) {
    fireEvent.keyDown(target, { key: 'ArrowLeft' });
  }
  fireEvent.keyDown(window, { key: 'a', ctrlKey: true });
  fireEvent.keyDown(window, { key: 'ArrowRight', altKey: true });
  expect(onButton).not.toHaveBeenCalled();
});

it('keeps the direction pressed until both keyboard sources release it', () => {
  const onButton = vi.fn();
  render(<div className="mbot"><CyberPi state={emptyPanel} onButton={onButton} running /></div>);
  fireEvent.click(screen.getByLabelText('CyberPi'));
  const up = screen.getByLabelText('Joystick Oben');
  fireEvent.keyDown(up, { key: ' ' });
  fireEvent.keyDown(up, { key: 'ArrowUp' });
  fireEvent.keyUp(up, { key: ' ' });
  expect(up.dataset.held).toBe('true');
  fireEvent.keyUp(up, { key: 'ArrowUp' });
  expect(up.dataset.held).toBe('false');
  expect(onButton.mock.calls).toEqual([[2, true], [2, false]]);
});
