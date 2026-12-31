// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Hardware } from './context';
import { HardwareControls } from './HardwareControls';
import { HardwareSession } from './HardwareSession';
import { MockTransport } from './MockTransport';
import pairing from './protocol/v0.2.0/examples/pairing-ws.json';
import securePairing from './protocol/v0.2.0/examples/pairing.json';
import { localBroker } from './transports';

const qr = vi.hoisted(() => vi.fn(async (_text: string) => 'data:image/png;base64,AA=='));
vi.mock('qrcode', () => ({ default: { toDataURL: qr } }));

const resumeToken = 'private-resume-token-for-test';
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

class TestSocket {
  static OPEN = 1;
  static attempts: TestSocket[] = [];
  readyState = TestSocket.OPEN;
  send = vi.fn<(text: string) => void>();
  close = vi.fn();
  onopen?: () => void;
  onerror?: () => void;
  onmessage?: (event: { data: string }) => void;

  constructor(readonly url: string) {
    TestSocket.attempts.push(this);
  }

  lastRequest() {
    return JSON.parse(this.send.mock.calls.at(-1)![0]);
  }

  async respond(result: object) {
    const { id } = this.lastRequest();
    const data = JSON.stringify({ jsonrpc: '2.0', id, result });
    await act(async () => this.onmessage?.({ data }));
  }
}

function openDialog() {
  vi.stubGlobal('WebSocket', TestSocket);
  const session = new HardwareSession();
  const { container } = render(<Hardware.Provider value={session}><HardwareControls getSource={() => ''} /></Hardware.Provider>);
  const dialog = container.querySelector('dialog')!;
  dialog.showModal = () => { dialog.open = true; };
  click('iPad verbinden');
  expect(TestSocket.attempts).toHaveLength(0);
  return session;
}

function binding(version: string, advertised: typeof pairing) {
  return { version, sessionId: advertised.sessionId, expiresIn: 3600, graceSeconds: 30,
    maxMessageBytes: 262144, resumeToken, pairing: advertised };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  qr.mockClear();
  TestSocket.attempts = [];
});

it('allows connecting directly from a running scan', async () => {
  vi.useFakeTimers();
  try {
    const session = openDialog();
    await act(async () => {
      await session.connect(new MockTransport());
      await vi.advanceTimersByTimeAsync(3600);
    });
    await act(async () => click('Roboter suchen'));
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(screen.getByRole('button', { name: 'Suche beenden' })).toBeTruthy();
    await act(async () => click('Verbinden mit mBot2 · Gruppe 2 B307'));
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(session.read().connection).toMatchObject({ robotId: 'B307', state: 'connected' });
    act(() => session.disconnect());
  } finally {
    vi.useRealTimers();
  }
});

it('renders only the advertised data, replaces both displays on renewal and labels each link', async () => {
  const session = openDialog();
  click('Kopplung starten');
  const [socket] = TestSocket.attempts;
  expect(socket.url).toBe('ws://127.0.0.1:8765');
  await act(async () => socket.onopen?.());
  expect(socket.lastRequest().params.versions).toEqual(['0.2.0']);
  await socket.respond(binding('0.2.0', pairing));
  await screen.findByRole('img');
  expect(qr.mock.calls[0][0]).toBe(JSON.stringify(pairing));
  const dialog = screen.getByRole('dialog');
  expect(dialog.textContent).toContain(localBroker);
  expect(dialog.textContent?.match(/Unverschlüsselt/g)).toHaveLength(2);
  click('Manuell koppeln');
  expect(dialog.textContent).toContain(pairing.pairingToken);
  expect(dialog.textContent).not.toContain(resumeToken);
  click('Code erneuern');
  expect(screen.queryByRole('img')).toBeNull();
  expect(dialog.textContent).not.toContain(pairing.pairingToken);
  const next = { ...securePairing, pairingToken: 'new-token-for-the-second-code' };
  await socket.respond({ pairing: next });
  await screen.findByRole('img');
  expect(qr.mock.calls.at(-1)![0]).toBe(JSON.stringify(next));
  click('Manuell koppeln');
  expect(dialog.textContent).toContain(next.endpoint);
  expect(dialog.textContent).not.toContain(pairing.endpoint);
  expect(dialog.textContent?.match(/Unverschlüsselt/g)).toHaveLength(1);
  expect(dialog.textContent).not.toContain(resumeToken);
  act(() => session.disconnect());
});

it('keeps WSS after failure and on explicit retry with a legacy secure deployment', async () => {
  const session = openDialog();
  const address = 'wss://localhost:8765';
  fireEvent.change(screen.getByLabelText('Browser-Adresse'), { target: { value: address } });
  click('Kopplung starten');
  await act(async () => TestSocket.attempts[0].onerror?.());
  expect(screen.getByRole('alert').textContent).toMatch(/Browserfreigabe.*Origin.*Zertifikat/);
  expect((screen.getByLabelText('Browser-Adresse') as HTMLInputElement).value).toBe(address);
  expect(TestSocket.attempts).toHaveLength(1);
  click('Kopplung starten');
  expect(TestSocket.attempts.map(socket => socket.url)).toEqual([address, address]);
  const socket = TestSocket.attempts[1];
  await act(async () => socket.onopen?.());
  expect(socket.lastRequest().params.versions).toEqual(['0.2.0', '0.1.0']);
  await socket.respond(binding('0.1.0', securePairing));
  await waitFor(() => expect(qr.mock.calls[0][0]).toBe(JSON.stringify(securePairing)));
  expect(screen.queryByText('Unverschlüsselt')).toBeNull();
  click('Code erneuern');
  await socket.respond({ pairing });
  expect(screen.queryByRole('img')).toBeNull();
  expect(session.read().error).toMatch(/Protokollfehler/);
  act(() => session.disconnect());
});

it('rejects an unoffered legacy version over WS before displaying a code', async () => {
  openDialog();
  click('Kopplung starten');
  const [socket] = TestSocket.attempts;
  await act(async () => socket.onopen?.());
  await socket.respond(binding('0.1.0', securePairing));
  expect(screen.getByRole('alert').textContent).toMatch(/Protokollversion/);
  expect(qr).not.toHaveBeenCalled();
  expect(socket.close).toHaveBeenCalledOnce();
});

it('resumes only on the same WSS endpoint and pins the negotiated version through bridge hello', async () => {
  openDialog();
  const address = 'wss://[::1]:65535';
  fireEvent.change(screen.getByLabelText('Browser-Adresse'), { target: { value: address } });
  click('Kopplung starten');
  const [first] = TestSocket.attempts;
  await act(async () => first.onopen?.());
  const { pairing: advertised, resumeToken: original, ...status } = binding('0.1.0', securePairing);
  await first.respond({ ...status, pairing: advertised, resumeToken: original });
  await act(async () => first.onerror?.());
  click('Erneut verbinden');
  const second = TestSocket.attempts[1];
  expect(second.url).toBe(address);
  await act(async () => second.onopen?.());
  expect(second.lastRequest()).toMatchObject({
    method: 'session.resume', params: { versions: ['0.1.0'], resumeToken: original },
  });
  await second.respond({ ...status, resumeToken: 'replacement-private-resume-token' });
  await second.respond({ ...status, client: 'online', bridge: 'online' });
  expect(second.lastRequest()).toMatchObject({ method: 'bridge.hello', params: { versions: ['0.1.0'] } });
  await second.respond({ version: '0.2.0' });
  expect(screen.getByRole('alert').textContent).toMatch(/Protokollversion/);
  expect(second.close).toHaveBeenCalledOnce();
});
