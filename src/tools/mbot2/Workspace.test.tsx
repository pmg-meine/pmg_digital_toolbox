// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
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
  choose('Programm');
  expect(screen.getByText('Ausgeblendet')).toBeTruthy();
  choose('Simulation');
  expect(draft.closest('[inert]')).toBeTruthy();
  choose('Geteilt');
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
  expect(screen.getByRole('button', { name: 'Programm', pressed: true })).toBeTruthy();
  resize(1200, 680);
  expect(percentage()).toBe(landscape);
  choose('Gleichmäßig aufteilen');
  expect(percentage()).toBe(50);
  resize(730, 900);
  expect(percentage()).toBe(portrait);
});
