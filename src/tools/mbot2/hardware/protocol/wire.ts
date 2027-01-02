import { dereference, validate, type Schema } from '@cfworker/json-schema';

export const version = '0.2.0';
export const legacyVersion = '0.1.0';
export type ProtocolVersion = typeof version | typeof legacyVersion;
export const maxBytes = 1048576;
export const bootstrapBytes = 4096;
const encoder = new TextEncoder();
export const bytes = (text: string) => encoder.encode(text).length;

const lookup: Record<string, Schema | boolean> = {};
const schemas = import.meta.glob<Schema>(['./v0.2.0/schemas/**/*.json', './v0.1.0/schemas/**/*.json'],
  { eager: true, import: 'default' });

function loadBundle(selected: ProtocolVersion) {
  const prefix = './v' + selected + '/schemas/';
  const results = new Map<string, Schema>();
  for (const [path, schema] of Object.entries(schemas)) {
    if (!path.startsWith(prefix)) continue;
    dereference(schema, lookup);
    for (const key of Object.keys(schema.$defs ?? {})) {
      if (key.endsWith('.result')) results.set(key.slice(0, -7), { $ref: schema.$id + '#/$defs/' + key });
    }
  }

  // Avoid walking every branch of message.oneOf for high-frequency console output.
  const consoleEvent: Schema = {
    type: 'object', additionalProperties: false, required: ['jsonrpc', 'method', 'params'],
    properties: {
      jsonrpc: { const: '2.0' }, method: { const: 'console.output' },
      params: { $ref: schemas[prefix + 'console/api.json'].$id + '#/$defs/console.output.params' },
    },
  };
  return {
    message: schemas[prefix + 'message.json'],
    pairing: schemas[prefix + 'broker/pairing-v1.json'],
    types: schemas[prefix + 'common/types.json'],
    consoleEvent, results,
  };
}

const bundles = { [version]: loadBundle(version), [legacyVersion]: loadBundle(legacyVersion) };

function matches(value: unknown, schema: Schema) {
  return validate(value, schema, '2020-12', lookup, true).valid;
}

export function validResult(method: string, value: unknown, selected: ProtocolVersion = version) {
  const schema = bundles[selected].results.get(method);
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

export function validBrowserEndpoint(endpoint: string) {
  return matches(endpoint, { $ref: bundles[version].types.$id + '#/$defs/browserEndpoint' });
}

function allowedIPv4(first: number, second: number, plaintext: boolean) {
  if (plaintext) {
    return first === 10 || (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168);
  }
  return first > 0 && first !== 127 && first < 224 && !(first === 169 && second === 254);
}

function allowedIPv6(host: string, plaintext: boolean) {
  // URL serializes mapped IPv4 addresses with two hexadecimal groups.
  const mapped = /^\[::ffff:([\da-f]+):[\da-f]+\]$/.exec(host);
  if (mapped) {
    const high = parseInt(mapped[1], 16);
    return allowedIPv4(high >> 8, high & 255, plaintext);
  }
  if (plaintext) return /^\[f[cd][\da-f]{2}:/.test(host);
  // Exclude multicast, link-local and the entire ::/96 range.
  return !/^\[(?:ff|fe[89ab]|::(?:[\da-f]+:)?[\da-f]*\])/.test(host);
}

export function validPairing(value: unknown): value is Pairing {
  // Validate the literal authority before URL can normalize whitespace, paths or ports.
  if (!matches(value, bundles[version].pairing)) return false;
  const { endpoint } = value as Pairing;
  try {
    const { hostname, protocol } = new URL(endpoint);
    const plaintext = protocol === 'ws:';
    if (hostname.startsWith('[')) return allowedIPv6(hostname, plaintext);
    if (/^[\d.]+$/.test(hostname)) {
      const [first, second] = hostname.split('.').map(Number);
      return endpoint.startsWith(protocol + '//' + hostname + ':') && allowedIPv4(first, second, plaintext);
    }
    // Only the broker and iPad resolve the advertised name.
    return hostname.length <= 253 && /\.[a-z][^.]*$/.test(hostname) && !hostname.endsWith('.localhost');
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

export function validMessage(value: WireMessage, selected: ProtocolVersion = version) {
  const bundle = bundles[selected];
  return matches(value, value.method === 'console.output' ? bundle.consoleEvent : bundle.message);
}
