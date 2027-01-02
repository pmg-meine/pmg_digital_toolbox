// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { idleFeedback } from '../program';
import { Hardware } from './context';
import { HardwareSession } from './HardwareSession';
import { ProgramOutput } from './ProgramOutput';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('copies retained robot history, follows timestamp options and resumes on demand', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const session = new HardwareSession();
  const append = (text: string) => act(() => {
    session.output.append({ text, subscriptionId: 'test', droppedBytes: 0 });
    session.output.resetStream();
  });
  render(<Hardware.Provider value={session}><ProgramOutput {...idleFeedback} /></Hardware.Provider>);
  fireEvent.change(screen.getByLabelText('Ausgabequelle'), { target: { value: 'Roboter' } });
  const panel = screen.getByLabelText('Programmausgabe');
  Object.defineProperties(panel, { scrollHeight: { value: 1000 }, clientHeight: { value: 200 } });
  for (let i = 0; i < 5; i++) append('x\n'.repeat(1000));
  append('Ende\n');
  expect(screen.getByText('1 ältere Zeile entfernt')).toBeTruthy();
  const copy = () => fireEvent.click(screen.getByLabelText('Gesamte Ausgabe kopieren'));
  await act(async () => { copy(); });
  const text = writeText.mock.calls[0][0];
  expect(text.trim().split('\n')).toHaveLength(5000);
  expect(text).toMatch(/^\[\d\d:\d\d:\d\d\] x\n/);
  fireEvent.scroll(panel, { target: { scrollTop: 20 } });
  append('Test\n');
  expect(panel.scrollTop).toBe(20);
  fireEvent.click(screen.getByLabelText('Zur neuesten Ausgabe'));
  expect(panel.scrollTop).toBe(1000);
  fireEvent.click(screen.getByRole('button', { name: 'Ausgabeoptionen' }));
  fireEvent.click(screen.getByLabelText('Zeitstempel'));
  await act(async () => { copy(); });
  expect(writeText).toHaveBeenLastCalledWith('x\n'.repeat(4998) + 'Ende\nTest\n');
});

it('distinguishes cleared simulation lines from evictions', () => {
  const session = new HardwareSession();
  function show(count: number, output: string[]) {
    session.output.recordSimulation(count, output.length);
    return <Hardware.Provider value={session}>
      <ProgramOutput {...idleFeedback} output={output} outputCount={count} />
    </Hardware.Provider>;
  }
  const view = render(show(5002, ['a', 'b']));
  expect(screen.getByText('5000 ältere Zeilen entfernt')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Ausgabeoptionen' }));
  fireEvent.click(screen.getByText('Leeren'));
  view.rerender(show(5003, ['b', 'c']));
  expect(screen.queryByText(/ältere Zeile/)).toBeNull();
  expect(screen.getByLabelText('Programmausgabe').querySelector('pre')?.textContent).toMatch(/\] c\n$/);
});
