import { dereference, validate, type Schema } from '@cfworker/json-schema';
import message from './v0.1.0/schemas/message.json';
import bridge from './v0.1.0/schemas/bridge/api.json';
import broker from './v0.1.0/schemas/broker/api.json';
import pairing from './v0.1.0/schemas/broker/pairing-v1.json';
import types from './v0.1.0/schemas/common/types.json';
import error from './v0.1.0/schemas/common/error.json';
import consoleApi from './v0.1.0/schemas/console/api.json';
import program from './v0.1.0/schemas/program/api.json';
import robot from './v0.1.0/schemas/robot/api.json';

export const version = '0.1.0';
export const maxBytes = 1048576;
export const bootstrapBytes = 4096;
const encoder = new TextEncoder();
export const bytes = (text: string) => encoder.encode(text).length;

const lookup: Record<string, Schema | boolean> = {};
const results = new Map<string, Schema>();
for (const schema of [types, error, pairing, bridge, broker, consoleApi, program, robot, message]) {
  dereference(schema as Schema, lookup);
  if ('$defs' in schema) {
    for (const key of Object.keys(schema.$defs)) {
      if (key.endsWith('.result')) results.set(key.slice(0, -7), { $ref: schema.$id + '#/$defs/' + key });
    }
  }
}

function matches(value: unknown, schema: Schema) {
  return validate(value, schema, '2020-12', lookup, true).valid;
}

export function validResult(method: string, value: unknown) {
  const schema = results.get(method);
  return !!schema && matches(value, schema);
}

export interface Pairing {
  type: 'mbot2-pairing';
  version: 1;
  endpoint: string;
  sessionId: string;
  pairingToken: string;
  expiresIn: number;
}

export function pairingPayload(value: Pairing) {
  if (!validPairing(value)) throw new TypeError('Ungültiger Kopplungscode');
  return JSON.stringify(value);
}

function allowedIPv4(first: number, second: number) {
  return first > 0 && first !== 127 && first < 224 && !(first === 169 && second === 254);
}

// Apply address rules after the schema's authority filter. URL canonicalizes IP aliases.
export function validPairing(value: unknown): value is Pairing {
  if (!matches(value, pairing as Schema)) return false;
  const { endpoint } = value as Pairing;
  try {
    const host = new URL(endpoint).hostname;
    if (host.startsWith('[')) {
      if (/^\[(?:ff|fe[89ab]|::1?\])/.test(host)) return false;
      const mapped = /^\[::(?:ffff:)?([\da-f]+):[\da-f]+\]$/.exec(host);
      if (!mapped) return !host.startsWith('[::');
      const high = parseInt(mapped[1], 16);
      return allowedIPv4(high >> 8, high & 255);
    }
    if (/^[\d.]+$/.test(host)) {
      const [a, b] = host.split('.').map(Number);
      return endpoint.startsWith('wss://' + host + ':') && allowedIPv4(a, b);
    }
    return /\.[a-z][^.]*$/.test(host) && !host.endsWith('.localhost');
  } catch {
    return false;
  }
}

export interface WireMessage {
  jsonrpc: '2.0';
  id?: string | null;
  method?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
}

// JSON.parse loses duplicate keys. Check them (including escaped spellings)
// and bound nesting before handing the document to the schema validator.
export function parse(text: string): WireMessage {
  if (text.length > maxBytes || bytes(text) > maxBytes) throw new RangeError();
  const levels: Set<string>[] = [];
  for (const [token] of text.matchAll(/"(?:\\.|[^"\\])*"\s*:?|[{}\[\]]/g)) {
    if (token === '{' || token === '[') {
      if (levels.length >= 16) throw new SyntaxError();
      levels.push(new Set());
    } else if (token === '}' || token === ']') levels.pop();
    else if (token.endsWith(':')) {
      const key = JSON.parse(token.slice(0, -1));
      const keys = levels.at(-1);
      if (!keys || keys.has(key) || /[\ud800-\udfff]/u.test(key)) throw new SyntaxError();
      keys.add(key);
    }
  }
  const value = JSON.parse(text, (_, item) => {
    if (typeof item === 'number' && !Number.isFinite(item)) throw new SyntaxError();
    if (typeof item === 'string' && /[\ud800-\udfff]/u.test(item)) throw new SyntaxError();
    return item;
  });
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SyntaxError();
  return value;
}

// Avoid walking every branch of message.oneOf for high-frequency console output.
const consoleEvent = {
  type: 'object', additionalProperties: false, required: ['jsonrpc', 'method', 'params'],
  properties: {
    jsonrpc: { const: '2.0' }, method: { const: 'console.output' },
    params: { $ref: consoleApi.$id + '#/$defs/console.output.params' },
  },
} satisfies Schema;

export function validMessage(value: WireMessage) {
  if (value.method === 'console.output') return matches(value, consoleEvent);
  return matches(value, message as unknown as Schema);
}
