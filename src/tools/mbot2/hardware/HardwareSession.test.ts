import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HardwareSession, supports, unavailable } from './HardwareSession';
import { MockTransport } from './MockTransport';
import { snapshot } from './upload';
import { bytes } from './protocol/wire';
import { canAdvance, type Stage } from './protocol/api';
import invalidEdges from './protocol/v0.2.0/examples/invalid/transitions.json';
import { MbotClient } from './MbotClient';
import { WebSocketTransport } from './transports';

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const advance = vi.advanceTimersByTimeAsync;
type Scenario = ConstructorParameters<typeof MockTransport>[0];

async function paired(scenario?: Scenario) {
  const hardware = new HardwareSession();
  const transport = new MockTransport(scenario);
  const sent = vi.spyOn(transport, 'send');
  const requests = () => sent.mock.calls.map(([text]) => JSON.parse(text));
  await hardware.connect(transport);
  expect(hardware.read().pairing?.endpoint).toBe('ws://192.168.1.23:8766');
  await advance(3600);
  expect(hardware.read().pairing).toBeUndefined();
  return { hardware, transport, requests };
}

async function connected(scenario?: Scenario) {
  const context = await paired(scenario);
  const { hardware } = context;
  await hardware.scan();
  await advance(950);
  expect(hardware.read().robots).toHaveLength(4);
  await hardware.stopScan();
  await advance(10);
  await hardware.select('unknown');
  expect(hardware.read().connection).toBeFalsy();
  await hardware.select('C914');
  await advance(450);
  return context;
}

it('selects a live result once, only after completion of the matching scan', async () => {
  const { hardware, requests, transport } = await paired();
  await hardware.scan();
  await advance(450);
  const { scanId } = hardware.read();
  await hardware.select('unknown');
  expect(requests().at(-1).method).toBe('robot.scan.start');
  const selected = hardware.select('B307');
  await hardware.select('A102');
  transport.emit('robot.scan.completed', { scanId: 'stale', reason: 'stopped' });
  await advance(0);
  expect(hardware.read().scanId).toBe(scanId);
  expect(requests().at(-1)).toMatchObject({ method: 'robot.scan.stop', params: { scanId } });
  await advance(1);
  await selected;
  expect(requests().filter(r => r.method === 'robot.connect').map(r => r.params)).toEqual([{ robotId: 'B307' }]);
  await advance(450);
  expect(hardware.read().connection).toMatchObject({ robotId: 'B307', state: 'connected' });
});

it.each(['unavailable', 'disconnect'])('abandons selection on %s while stopping a scan', async failure => {
  const { hardware, requests, transport } = await paired();
  await hardware.scan();
  await advance(250);
  const selected = hardware.select('A102');
  await advance(0);
  if (failure === 'disconnect') hardware.disconnect();
  else transport.emit('robot.scan.completed', { scanId: hardware.read().scanId, reason: 'unavailable' });
  await advance(10);
  await selected;
  expect(requests().some(r => r.method === 'robot.connect')).toBe(false);
  expect(hardware.read().busy).toBe(false);
});

it('expires, replaces and retires pairing information without exposing resume credentials', async () => {
  const hardware = new HardwareSession();
  await hardware.connect(new MockTransport('expired'));
  const first = hardware.read().pairing!;
  expect(JSON.stringify(hardware.read())).not.toContain('resumeToken');
  await hardware.renew();
  expect(hardware.read().pairing!.pairingToken).not.toEqual(first.pairingToken);
  await advance(3100);
  expect(hardware.read().pairing).toBeUndefined();
  hardware.disconnect();
  expect(hardware.read().phase).toBe('idle');
});

it('isolates two participants, renews private bindings on every resume and expires grace', async () => {
  const a = await connected();
  const b = await connected();
  for (let i = 0; i < 2; i++) {
    a.transport.drop();
    expect(b.hardware.read().phase).toBe('ready');
    await a.hardware.resume();
    expect(a.hardware.read().connection?.robotId).toBe('C914');
  }
  b.transport.drop();
  await b.hardware.resume();
  const resumes = [...a.requests(), ...b.requests()].filter(r => r.method === 'session.resume');
  expect(new Set(resumes.map(r => r.params.sessionId)).size).toBe(2);
  expect(new Set(resumes.map(r => r.params.resumeToken)).size).toBe(3);
  b.transport.drop();
  await advance(31000);
  await b.hardware.resume();
  expect(b.hardware.read().phase).toBe('idle');
});

it('negotiates features and enforces changes to permissions and capabilities', async () => {
  const { hardware, transport } = await connected();
  expect(supports(hardware.read(), 'program.upload')).toBe(true);
  transport.emit('bridge.permissionChanged', { permission: 'denied' });
  expect(unavailable(hardware.read())).toMatch(/Bluetooth/);
  transport.emit('bridge.permissionChanged', { permission: 'granted' });
  transport.emit('bridge.capabilitiesChanged', { features: ['robot'], languages: [], maxProgramBytes: 0 });
  expect(supports(hardware.read(), 'program.upload')).toBe(false);
  expect(supports(hardware.read(), 'console')).toBe(false);
  await hardware.release();
  await advance(5);
  expect(hardware.read().connection).toBeNull();
});

it('explains a restart and reconnects to the same robot without reporting a failed upload', async () => {
  const { hardware, transport } = await connected();
  const { robotId, connectionId } = hardware.read().connection!;
  const link = { robotId, connectionId };
  transport.emit('robot.disconnected', { ...link, reason: 'restart', willReconnect: true });
  await advance(120);
  expect(hardware.read().connection?.state).toBe('reconnecting');
  expect(hardware.output.read().system.at(-1)?.text).toContain('Neustart');
  transport.emit('robot.reconnected', link);
  expect(hardware.read().connection).toMatchObject({ ...link, state: 'connected' });
});

it('handles incompatible peers and failed robot connections', async () => {
  expect((await paired('incompatible')).hardware.read().error).toMatch(/Protokollversion/);
  const { hardware } = await connected('failure');
  expect(hardware.read().connection).toBeNull();
  expect(hardware.read().error).toMatch(/nicht gefunden/);
});

it.each([
  ['success', 'executionConfirmed'], ['unverified', 'executionUnverified'], ['rejected', 'rejected'],
] as const)('submits one immutable UTF-8 snapshot and reports %s', async (scenario, result) => {
  const { hardware, requests } = await connected(scenario);
  let draft = 'print("Grüße 🤖")\r\n';
  const program = snapshot(hardware.read().connection!, 'MicroPython', () => draft);
  expect(program.size).toBe(bytes(draft));
  expect(Object.isFrozen(program)).toBe(true);
  draft = 'changed';
  expect(requests().some(r => r.method === 'program.upload')).toBe(false);
  await Promise.all([hardware.upload(program), hardware.upload(program)]);
  expect(hardware.read().upload?.state).toBe('awaitingConfirmation');
  await advance(6100);
  expect(hardware.read().upload?.state).toBe(result);
  const uploads = requests().filter(r => r.method === 'program.upload');
  expect(uploads).toHaveLength(1);
  expect(uploads[0].params.source).toBe('print("Grüße 🤖")\r\n');
  expect(uploads[0].params.robotId).toBe('C914');
});

it('guards progress, rejects impossible transitions and permits cancellation before finalization', async () => {
  for (const [from, to] of invalidEdges) expect(canAdvance(from as Stage, to as Stage)).toBe(false);
  const { hardware, transport } = await connected();
  const program = snapshot(hardware.read().connection!, 'Blockly', () => 'print("Übertragung")');
  await hardware.upload(program);
  await advance(3000);
  const { uploadId, transferred } = hardware.read().upload!;
  expect(transferred).toBeGreaterThan(0);
  transport.emit('program.upload.progress', { uploadId, transferredBytes: 0, totalBytes: program.size });
  transport.emit('program.upload.progress', { uploadId, transferredBytes: 12, totalBytes: program.size - 1 });
  expect(hardware.read().upload!.transferred).toBe(transferred);
  await hardware.cancel();
  await advance(6000);
  expect(hardware.read().upload?.state).toBe('cancelled');
  await hardware.release();
  await advance(10);
  await hardware.select('A102');
  await advance(500);
  await hardware.upload(program);
  expect(hardware.read().error).toMatch(/nicht verbunden/);
});

it('reconciles an interrupted upload and restores the monitor without replaying source', async () => {
  const { hardware, requests } = await connected('interrupted');
  await hardware.monitor();
  const old = hardware.read().subscriptionId;
  await hardware.upload(snapshot(hardware.read().connection!, 'MicroPython', () => 'pass'));
  await advance(4000);
  expect(hardware.read().phase).toBe('interrupted');
  await hardware.resume();
  expect(hardware.read().subscriptionId).toBeTruthy();
  expect(hardware.read().subscriptionId).not.toBe(old);
  expect(hardware.read().upload?.state).toBe('cancelled');
  expect(requests().filter(r => r.method === 'program.upload')).toHaveLength(1);
});

it('batches and bounds monitor-only output and ignores stale subscriptions and links', async () => {
  const { hardware, transport, requests } = await connected();
  await hardware.monitor();
  hardware.output.resetStream();
  const listener = vi.fn();
  hardware.output.subscribe(listener);
  const subscriptionId = hardware.read().subscriptionId;
  const print = (text: string, id = subscriptionId) => transport.emit('console.output', { subscriptionId: id, text, droppedBytes: 0 });
  print('stale', 'old');
  print('<b>');
  print('Wert</b>\n');
  expect(listener).not.toHaveBeenCalled();
  await advance(100);
  expect(listener).toHaveBeenCalledTimes(1);
  expect(hardware.output.read().lines[0].text).toBe('<b>Wert</b>\n');
  print('x\n'.repeat(1000));
  await advance(150);
  expect(hardware.output.read().lines.filter(line => line.text === 'x\n')).toHaveLength(1000);
  expect(hardware.output.read().discarded).toBe(0);
  await hardware.monitor();
  hardware.output.clear(false);
  print('late');
  await advance(600);
  expect(hardware.output.read().lines).toEqual([]);
  expect(requests().some(r => r.method === 'program.upload')).toBe(false);
  transport.emit('robot.disconnected', { robotId: 'C914', connectionId: 'old', reason: 'lost', willReconnect: false });
  expect(hardware.read().connection?.state).toBe('connected');
});

it('invalidates application state on bridge loss, leave and session termination', async () => {
  const { hardware, transport, requests } = await connected();
  transport.drop();
  await hardware.resume();
  const { sessionId } = requests().find(r => r.method === 'session.resume').params;
  const change = (state: string) => transport.emit('session.participantChanged', { sessionId, role: 'bridge', state });
  change('offline');
  expect(hardware.read().phase).toBe('offline');
  change('resumed');
  await advance(10);
  expect(hardware.read().phase).toBe('ready');
  change('left');
  expect(hardware.read().connection).toBeFalsy();
  await hardware.renew();
  expect(hardware.read().pairing).toBeTruthy();
  transport.emit('session.closed', { sessionId, reason: 'expired' });
  expect(hardware.read().phase).toBe('idle');
});

it('rejects unsolicited or mismatched responses and retires timed out requests', async () => {
  const transport = new MockTransport();
  const sent = vi.spyOn(transport, 'send').mockImplementation(() => {});
  const client = new MbotClient(transport, vi.fn(), vi.fn());
  const connect = vi.spyOn(transport, 'connect');
  await client.connect();
  const reply = (id: string, result: object) => connect.mock.calls[0][0](JSON.stringify({ jsonrpc: '2.0', id, result }));
  const first = client.call('bridge.getStatus');
  const second = client.call('robot.scan.start');
  const [a, b] = sent.mock.calls.map(([text]) => JSON.parse(text).id);
  reply('foreign', {});
  reply(b, { scanId: 'current' });
  reply(a, {});
  await expect(first).rejects.toMatchObject({ code: -32600 });
  await expect(second).resolves.toEqual({ scanId: 'current' });
  const timed = expect(client.call('robot.scan.start')).rejects.toMatchObject({ code: -32015 });
  await advance(10001);
  await timed;
  client.close();
});

it('never initiates network access for invalid endpoints or while idle', async () => {
  const socket = vi.fn();
  vi.stubGlobal('WebSocket', socket);
  const hardware = new HardwareSession();
  for (const url of ['ws://localhost:08765', 'wss://example.org:8765', 'wss://localhost:8765/?key=x']) {
    await hardware.connect(new WebSocketTransport(url));
    expect(hardware.read().error).toMatch(/lokale Adresse/);
  }
  expect(socket).not.toHaveBeenCalled();
});

it('uploads the Blockly preview unchanged and enforces the negotiated byte limit', async () => {
  const Blockly = await import('blockly/core');
  const { examples } = await import('../blockly/examples');
  const { generatePython } = await import('../blockly/pythonGenerator');
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(examples.distance.state, workspace);
    const { hardware, requests } = await connected();
    const connection = hardware.read().connection!;
    const program = snapshot(connection, 'Blockly', () => generatePython(workspace).source);
    await hardware.upload(snapshot(connection, 'MicroPython', () => 'ü'.repeat(32769)));
    expect(hardware.read().error).toMatch(/Grenze|grenze/);
    await hardware.upload(program);
    const uploads = requests().filter(r => r.method === 'program.upload');
    expect(uploads).toHaveLength(1);
    expect(uploads[0].params.source).toBe(generatePython(workspace).source);
  } finally {
    workspace.dispose();
  }
});

it('explains blocked local network access without disabling the simulator', async () => {
  vi.stubGlobal('WebSocket', class {
    constructor() { throw new Error('blocked'); }
  });
  const hardware = new HardwareSession();
  await hardware.connect(new WebSocketTransport());
  expect(hardware.read().error).toMatch(/Browserfreigabe.*Origin.*gemischten Inhalt/);
  expect(hardware.read().phase).toBe('idle');
});

it('preserves the current subscription through a temporary robot link loss', async () => {
  const { hardware, transport } = await connected();
  await hardware.monitor();
  const subscriptionId = hardware.read().subscriptionId!;
  const { robotId, connectionId } = hardware.read().connection!;
  const link = { robotId, connectionId };
  transport.emit('robot.disconnected', { ...link, reason: 'lost', willReconnect: true });
  transport.emit('console.output', { subscriptionId, text: 'stale', droppedBytes: 0 });
  expect(supports(hardware.read(), 'program.upload')).toBe(false);
  transport.emit('robot.reconnecting', link);
  transport.emit('robot.reconnected', link);
  expect(hardware.read().subscriptionId).toBe(subscriptionId);
  transport.emit('console.output', { subscriptionId, text: 'current\n', droppedBytes: 0 });
  await advance(100);
  expect(hardware.output.read().lines[0].text).toBe('current\n');
});
