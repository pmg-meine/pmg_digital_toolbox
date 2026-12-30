// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { togglePanes } from './visibilityTestHelpers';
import { Workspace } from './Workspace';
import { stubResizeObserver } from './resizeObserverStub';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mountWorkspace() {
  const resize = stubResizeObserver();
  // jsdom has no layout engine. Give both panels measurable space for keyboard resizing.
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(450);
  render(<Workspace programming toolbar={null} editor={<input aria-label="Entwurf" />}
    output={visible => <div>{visible ? 'Sichtbar' : 'Ausgeblendet'}</div>} />);
  return (width: number, height: number) => act(() => resize(document.querySelector('.mbot-space')!, width, height));
}

function choose(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

function divider() {
  return screen.getByRole('separator', { name: 'Größe der Programmierfläche' });
}

function percentage() {
  return Number(divider().getAttribute('aria-valuenow'));
}

it('restores user splits separately after focus changes, rotation and compact layouts', () => {
  const resize = mountWorkspace();
  resize(1200, 680);
  expect(percentage()).toBe(50);
  fireEvent.keyDown(divider(), { key: 'ArrowRight' });
  const landscape = percentage();
  expect(landscape).toBeGreaterThan(50);
  const draft = screen.getByLabelText('Entwurf');
  togglePanes('Simulation');
  expect(screen.getByText('Ausgeblendet')).toBeTruthy();
  togglePanes('Simulation', 'Programm');
  expect(draft.closest('[inert]')).toBeTruthy();
  togglePanes('Programm');
  expect(screen.getByLabelText('Entwurf')).toBe(draft);
  expect(percentage()).toBe(landscape);

  resize(730, 900);
  expect(divider().getAttribute('aria-orientation')).toBe('horizontal');
  expect(percentage()).toBe(50);
  fireEvent.keyDown(divider(), { key: 'ArrowUp' });
  const portrait = percentage();
  expect(portrait).toBeLessThan(50);
  resize(450, 480);
  expect(screen.queryByRole('separator')).toBeNull();
  choose('Arbeitsbereich');
  expect(screen.getByRole('checkbox', { name: 'Programm', checked: true }).hasAttribute('disabled')).toBe(true);
  choose('Arbeitsbereich');
  resize(1200, 680);
  expect(percentage()).toBe(landscape);
  expect(screen.queryByText('50/50')).toBeNull();
  resize(730, 900);
  expect(percentage()).toBe(portrait);
});

it('switches directly between panes when the split cannot fit and returns focus to the dropdown', () => {
  const resize = mountWorkspace();
  resize(390, 600);
  choose('Arbeitsbereich');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Simulation' }));
  expect(screen.getByText('Sichtbar')).toBeTruthy();
  expect(screen.getByLabelText('Entwurf').closest('[inert]')).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Arbeitsbereich', expanded: false }));
  choose('Arbeitsbereich');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Programm' }));
  expect(screen.getByText('Ausgeblendet')).toBeTruthy();
  expect(screen.getByLabelText('Entwurf').closest('[inert]')).toBeNull();
});

it('offers a closed simulation window only in program focus and returns focus on dismissal', () => {
  const resize = mountWorkspace();
  resize(1200, 680);
  const launcher = () => screen.queryByRole('button', { name: 'Simulationsfenster öffnen' });
  const overlay = () => screen.queryByRole('dialog', { name: 'Simulationsfenster' });
  expect(launcher()).toBeNull();

  togglePanes('Simulation');
  expect(overlay()).toBeNull();
  const draft = screen.getByLabelText('Entwurf');
  const output = screen.getByText('Ausgeblendet');
  choose('Simulationsfenster öffnen');
  expect(overlay()?.contains(output)).toBe(true);
  expect(screen.getByText('Sichtbar')).toBe(output);
  expect(draft.closest('[inert]')).toBeNull();
  expect(output.closest('[inert]')).toBeNull();
  const handle = screen.getByLabelText('Simulationsfenster verschieben');
  expect(document.activeElement).toBe(handle);
  fireEvent.keyDown(handle, { key: 'ArrowRight' });
  expect(overlay()?.style.left).toContain('10px');
  fireEvent.keyDown(handle, { key: 'Escape' });
  expect(overlay()).toBeNull();
  expect(document.activeElement).toBe(launcher());
  expect(output.closest('[inert]')).toBeTruthy();

  choose('Simulationsfenster öffnen');
  expect(overlay()?.style.left).toContain('10px');
  choose('Simulationsfenster schließen');
  expect(document.activeElement).toBe(launcher());
  choose('Simulationsfenster öffnen');
  togglePanes('Simulation', 'Programm');
  expect(overlay()).toBeNull();
  expect(launcher()).toBeNull();
  expect(screen.getByText('Sichtbar')).toBe(output);
  togglePanes('Programm', 'Simulation');
  expect(overlay()).toBeNull();
  expect(screen.getByLabelText('Entwurf')).toBe(draft);
});

it('keeps the window available in compact mode and restores the previous split when space returns', () => {
  const resize = mountWorkspace();
  resize(1200, 680);
  fireEvent.keyDown(divider(), { key: 'ArrowRight' });
  const previous = percentage();
  resize(390, 600);
  choose('Simulationsfenster öffnen');
  expect(screen.getByText('Sichtbar')).toBeTruthy();
  resize(1200, 680);
  expect(percentage()).toBe(previous);
  expect(screen.queryByRole('dialog')).toBeNull();
  resize(390, 600);
  expect(screen.getByText('Ausgeblendet')).toBeTruthy();
});

function pointerOn(handle: HTMLElement) {
  handle.setPointerCapture = vi.fn();

  // jsdom does not yet implement PointerEvent or pointer capture.
  return function pointer(type: string, x: number, y: number) {
    const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
    fireEvent(handle, Object.assign(event, { pointerId: 7, isPrimary: true }));
  };
}

it('drags the window from its title bar and stops when pointer capture ends', () => {
  mountWorkspace();
  togglePanes('Simulation');
  choose('Simulationsfenster öffnen');
  const handle = screen.getByLabelText('Simulationsfenster verschieben');
  const overlay = screen.getByRole('dialog', { name: 'Simulationsfenster' });
  vi.spyOn(overlay, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 200, 480, 500));
  const pointer = pointerOn(handle);
  pointer('pointerdown', 130, 220);
  expect(handle.setPointerCapture).toHaveBeenCalledWith(7);
  pointer('pointermove', 300, 180);
  expect(overlay.style.left).toContain('270px');
  expect(overlay.style.top).toContain('160px');
  pointer('lostpointercapture', 300, 180);
  pointer('pointermove', 420, 230);
  expect(overlay.style.left).toContain('270px');
});

it('resizes from the upper left without moving the lower right or replacing the output', () => {
  mountWorkspace();
  togglePanes('Simulation');
  choose('Simulationsfenster öffnen');
  const overlay = screen.getByRole('dialog', { name: 'Simulationsfenster' });
  const output = screen.getByText('Sichtbar');
  vi.spyOn(overlay, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 200, 480, 500));
  const pointer = pointerOn(screen.getByLabelText('Fenstergröße ändern (oben links)'));
  pointer('pointerdown', 120, 220);
  pointer('pointermove', 60, 130);
  expect(overlay.style.left).toContain('40px');
  expect(overlay.style.top).toContain('110px');
  expect(overlay.style.getPropertyValue('--window-width')).toContain('540px');
  expect(overlay.style.getPropertyValue('--window-height')).toContain('590px');
  pointer('pointermove', -50, -10);
  expect(overlay.style.getPropertyValue('--window-width')).toContain('580px');
  expect(overlay.style.getPropertyValue('--window-height')).toContain('700px');
  pointer('lostpointercapture', -50, -10);
  expect(screen.getByText('Sichtbar')).toBe(output);
  choose('Simulationsfenster schließen');
  choose('Simulationsfenster öffnen');
  expect(overlay.style.getPropertyValue('--window-width')).toContain('580px');
  expect(overlay.style.getPropertyValue('--window-height')).toContain('700px');
  togglePanes('Simulation');
  expect(overlay.style.getPropertyValue('--window-width')).toBe('');
  expect(screen.queryByLabelText(/Fenstergröße ändern/)).toBeNull();
});

it('limits lower-right resizing to the viewport and keeps the controls usable', () => {
  mountWorkspace();
  togglePanes('Simulation');
  choose('Simulationsfenster öffnen');
  const overlay = screen.getByRole('dialog', { name: 'Simulationsfenster' });
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024);
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768);
  vi.spyOn(overlay, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 200, 480, 500));
  const grip = screen.getByLabelText('Fenstergröße ändern (unten rechts)');
  fireEvent.keyDown(grip, { key: 'ArrowRight', shiftKey: true });
  expect(overlay.style.getPropertyValue('--window-width')).toContain('530px');
  expect(overlay.style.getPropertyValue('--window-height')).toContain('500px');
  const pointer = pointerOn(grip);
  pointer('pointerdown', 560, 680);
  pointer('pointermove', 1200, 900);
  expect(overlay.style.getPropertyValue('--window-width')).toContain('924px');
  expect(overlay.style.getPropertyValue('--window-height')).toContain('568px');
  pointer('pointermove', 110, 210);
  expect(overlay.style.getPropertyValue('--window-width')).toContain('176px');
  expect(overlay.style.getPropertyValue('--window-height')).toContain('164px');
  expect(overlay.style.left).toContain('100px');
  expect(overlay.style.top).toContain('200px');
});

it('keeps the move and resize handles active in floating fullscreen', () => {
  mountWorkspace();
  togglePanes('Simulation');
  choose('Simulationsfenster öffnen');
  choose('Vollbild im Simulationsfenster');
  const overlay = screen.getByRole('dialog', { name: 'Simulationsfenster' });
  vi.spyOn(overlay, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 200, 480, 500));
  fireEvent.keyDown(screen.getByLabelText('Simulationsfenster verschieben'), { key: 'ArrowRight' });
  expect(overlay.style.left).toContain('110px');
  const pointer = pointerOn(screen.getByLabelText('Fenstergröße ändern (oben links)'));
  pointer('pointerdown', 120, 220);
  pointer('pointermove', 360, 470);
  expect(overlay.style.getPropertyValue('--window-width')).toContain('240px');
  expect(overlay.style.getPropertyValue('--window-height')).toContain('250px');
  choose('Vollbild im Simulationsfenster verlassen');
  expect(overlay.style.getPropertyValue('--window-height')).toContain('250px');
});
