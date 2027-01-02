import { describe, expect, it } from 'vitest';
import { legacyVersion, version, pairingPayload, parse, validBrowserEndpoint, validMessage, validPairing, validResult, type WireMessage } from './wire';
import invalidMessages from './v0.2.0/examples/invalid/messages.json';
import invalidPairings from './v0.2.0/examples/invalid/pairing.json';
import pairing from './v0.2.0/examples/pairing.json';
import endpoints from './v0.2.0/examples/endpoints.json';
import wsPairing from './v0.2.0/examples/pairing-ws.json';

const traces = import.meta.glob<{ message: WireMessage }[]>('./v*/examples/scenarios/*.json',
  { eager: true, import: 'default' });

describe('mbot2_protocol', () => {
  for (const [file, trace] of Object.entries(traces)) {
    it(file, () => {
      const selected = file.startsWith('./v0.1.0/') ? legacyVersion : version;
      const methods = new Map<string, string>();
      for (const { message } of trace) {
        if (!message) continue; // Transport loss marker in the resume trace.
        expect(validMessage(parse(JSON.stringify(message)), selected), message.method ?? message.id ?? '').toBe(true);
        if (message.id && message.method) methods.set(message.id, message.method);
        if (message.id && message.result) expect(validResult(methods.get(message.id)!, message.result, selected)).toBe(true);
      }
    });
  }

  it('rejects invalid envelopes, wrong method responses and unsafe pairing endpoints', () => {
    for (const [name, value] of Object.entries(invalidMessages)) {
      expect(validMessage(value as WireMessage), name).toBe(false);
    }
    expect(validResult('robot.scan.start', {})).toBe(false);
    expect(validPairing(pairing)).toBe(true);
    for (const value of Object.values(invalidPairings)) expect(validPairing(value)).toBe(false);
    for (const host of ['x.localhost', '127.1', '0x7f.0.0.1', '169.254.1.2', '[::ffff:7f00:1]', '[fe80::a]']) {
      expect(validPairing({ ...pairing, endpoint: 'wss://' + host + ':8766' })).toBe(false);
    }
  });

  it('accepts only literal browser loopback endpoints from the shared fixtures', () => {
    for (const [endpoint, allowed] of Object.entries(endpoints.browser)) {
      expect(validBrowserEndpoint(endpoint), endpoint).toBe(allowed);
    }
    for (const endpoint of ['ws://localhost:01', 'ws://localhost:80\n', 'WSS://localhost:1', ' ws://localhost:1']) {
      expect(validBrowserEndpoint(endpoint), endpoint).toBe(false);
    }
  });

  it('applies the bridge address policy to the raw WS and WSS endpoints', () => {
    for (const [endpoint, allowed] of Object.entries(endpoints.bridge)) {
      expect(validPairing({ ...pairing, endpoint }), endpoint).toBe(allowed);
    }
    for (const host of ['[::abcd:1234]', '[::ffff:169.254.1.1]', 'a.2b', '240.0.0.1', 'a.'.repeat(127) + 'b']) {
      expect(validPairing({ ...pairing, endpoint: 'wss://' + host + ':443' }), host).toBe(false);
    }
  });

  it.each([pairing, wsPairing, { ...pairing, endpoint: 'ws://Raum.Schule.local:80' }])(
    'serializes only the original QR object for $endpoint', pairing => {
      if (!validPairing(pairing)) throw new Error('Invalid shared fixture');
      expect(pairingPayload(pairing)).toBe(JSON.stringify(pairing));
      const mixed = { ...pairing, resumeToken: 'private' };
      expect(() => pairingPayload(mixed)).toThrow();
    });

  it('rejects ambiguous JSON, batches and excessive nesting', () => {
    for (const text of ['{"a":1,"\\u0061":2}', '{"a":1e999}', '{"a":"\\udc00"}', '[]',
      '['.repeat(17) + ']'.repeat(17)]) expect(() => parse(text)).toThrow();
  });
});
