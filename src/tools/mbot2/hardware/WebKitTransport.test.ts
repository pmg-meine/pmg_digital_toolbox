// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { HardwareSession } from './HardwareSession';
import { hasNativeBridge, WebKitTransport } from './transports';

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
