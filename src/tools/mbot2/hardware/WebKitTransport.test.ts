// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import { examples } from '../blockly/examples';
import { generatePython } from '../blockly/pythonGenerator';
import { snapshot } from './upload';
import { MockTransport } from './MockTransport';
import { afterEach, expect, it, vi } from 'vitest';
import { HardwareSession } from './HardwareSession';
import { hasNativeBridge, WebKitTransport, WebSocketTransport } from './transports';

afterEach(() => vi.unstubAllGlobals());

it('works without WebKit and reports a missing handler on explicit connection', async () => {
  expect(hasNativeBridge()).toBe(false);
  const session = new HardwareSession();
  await session.connect(new WebKitTransport());
  expect(session.read().phase).toBe('idle');
  expect(session.read().error).toMatch(/iPad/);
});

it.each(['0.1.0', '0.2.0'])('negotiates native %s only on request, restores status and releases listeners', async version => {
  const postMessage = vi.fn(({ id, method }) => {
    const result = {
      'bridge.hello': {
        version, component: { name: 'Test', version: '1', platform: 'iOS' },
        limits: { maxMessageBytes: 12000 },
        capabilities: { features: ['robot'], languages: [], maxProgramBytes: 0 },
      },
      'bridge.getStatus': { permission: 'granted', bluetooth: 'ready', availability: 'available' },
      'robot.getStatus': { scanId: null, connection: { robotId: 'R', connectionId: 'C', state: 'connected' } },
    }[method as string];
    return Promise.resolve({ jsonrpc: '2.0', id, result });
  });
  vi.stubGlobal('webkit', { messageHandlers: { mbot2: { postMessage } } });
  const session = new HardwareSession();
  expect(hasNativeBridge()).toBe(true);
  expect(postMessage).not.toHaveBeenCalled();
  await session.connect(new WebKitTransport());
  expect(postMessage.mock.calls.map(([r]) => r.method)).toEqual(['bridge.hello', 'bridge.getStatus', 'robot.getStatus']);
  expect(session.read().connection?.robotId).toBe('R');
  window.dispatchEvent(new CustomEvent('mbot2:message', { detail: {
    jsonrpc: '2.0', method: 'bridge.bluetoothChanged', params: { bluetooth: 'off' },
  } }));
  expect(session.read().status?.bluetooth).toBe('off');
  window.dispatchEvent(new Event('mbot2:disconnect'));
  expect(session.read().phase).toBe('idle');
  session.disconnect();
  window.dispatchEvent(new Event('mbot2:disconnect'));
  expect(session.read().error).toBeUndefined();
});

it.each(['native', 'broker'])('sends canonical Blockly source through the %s transport', async path => {
  vi.useFakeTimers();
  const peer = new MockTransport();
  const send = vi.spyOn(peer, 'send');
  const session = new HardwareSession();
  const workspace = new Blockly.Workspace();
  try {
    if (path === 'native') {
      await peer.connect(text => window.dispatchEvent(new CustomEvent('mbot2:message', { detail: text })), vi.fn());
      vi.stubGlobal('webkit', { messageHandlers: { mbot2: {
        postMessage(message: unknown) { peer.send(JSON.stringify(message)); },
      } } });
      await session.connect(new WebKitTransport());
    } else {
      vi.stubGlobal('WebSocket', class {
        static OPEN = 1;
        readyState = 1;
        bufferedAmount = 0;
        onopen?: () => void;
        onmessage?: (event: { data: string }) => void;
        constructor() {
          void peer.connect(data => this.onmessage?.({ data }), vi.fn()).then(() => this.onopen?.());
        }
        send(text: string) { peer.send(text); }
        close() { peer.disconnect(); }
      });
      await session.connect(new WebSocketTransport());
      await vi.advanceTimersByTimeAsync(3600);
    }
    await session.scan();
    await vi.advanceTimersByTimeAsync(2000);
    await session.select('C914');
    await vi.advanceTimersByTimeAsync(500);
    Blockly.serialization.workspaces.load(examples.distance.state, workspace);
    workspace.getBlocksByType('text', false)[0].setFieldValue('  Größe 💡  ', 'TEXT');
    workspace.newBlock('robot_start');
    const joystick = workspace.newBlock('robot_joystick');
    joystick.setFieldValue('up', 'KEY');
    joystick.nextConnection!.connect(workspace.newBlock('robot_pen_clear').previousConnection!);
    const { source } = generatePython(workspace);
    expect(source).toContain('cyberpi.screen.enable_autorender()');
    expect(source).toContain('def on_start_2():');
    expect(source).toContain('@event.is_press("up")');
    const program = snapshot(session.read().connection!, 'Blockly', () => source);
    workspace.clear();
    await session.upload(program);
    const requests = send.mock.calls.map(([text]) => JSON.parse(text));
    expect(requests.find(request => request.method === 'program.upload')?.params.source).toBe(source);
  } finally {
    workspace.dispose();
    session.disconnect();
    peer.disconnect();
    vi.useRealTimers();
  }
});
