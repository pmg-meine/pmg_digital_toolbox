import { describe, expect, it } from 'vitest';
import { pairingPayload, parse, validMessage, validPairing, validResult, type WireMessage } from './wire';
import invalidMessages from './v0.1.0/examples/invalid/messages.json';
import invalidPairings from './v0.1.0/examples/invalid/pairing.json';
import pairing from './v0.1.0/examples/pairing.json';

const traces = import.meta.glob<{ message: WireMessage }[]>('./v0.1.0/examples/scenarios/*.json',
  { eager: true, import: 'default' });

describe('mbot2_protocol 0.1.0', () => {
  for (const [file, trace] of Object.entries(traces)) {
    it(file, () => {
      const methods = new Map<string, string>();
      for (const { message } of trace) {
        if (!message) continue; // Transport loss marker in the resume trace.
        expect(validMessage(parse(JSON.stringify(message))), message.method ?? message.id ?? '').toBe(true);
        if (message.id && message.method) methods.set(message.id, message.method);
        if (message.id && message.result) expect(validResult(methods.get(message.id)!, message.result)).toBe(true);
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

  it('serializes only the advertised LAN pairing object for QR and rejects extra credentials', () => {
    if (!validPairing(pairing)) throw new Error('Invalid shared fixture');
    expect(JSON.parse(pairingPayload(pairing))).toEqual(pairing);
    const mixed = { ...pairing, resumeToken: 'private' };
    expect(() => pairingPayload(mixed)).toThrow();
  });

  it('rejects ambiguous JSON, batches and excessive nesting', () => {
    for (const text of ['{"a":1,"\\u0061":2}', '{"a":1e999}', '{"a":"\\udc00"}', '[]',
      '['.repeat(17) + ']'.repeat(17)]) expect(() => parse(text)).toThrow();
  });
});
