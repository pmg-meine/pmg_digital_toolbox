import type { Transport } from './transports';
import type { Notification, Responses } from './protocol/api';
import { bootstrapBytes, bytes, parse, validMessage, validResult, version, legacyVersion, type ProtocolVersion } from './protocol/wire';
import { HardwareError } from './protocol/errors';

interface Pending {
  method: keyof Responses;
  timer: ReturnType<typeof setTimeout>;
  resolve: (value: object) => void;
  reject: (error: HardwareError) => void;
}

export class MbotClient {
  private pending = new Map<string, Pending>();
  private active = true;
  private selected?: ProtocolVersion;
  limit = bootstrapBytes;

  constructor(private transport: Transport, private notify: (event: Notification) => void,
    private lost: () => void, previous?: ProtocolVersion) {
    this.selected = previous;
  }

  private versions(): ProtocolVersion[] {
    if (this.selected) return [this.selected];
    // The legacy protocol permits TLS or the native channel only.
    const legacy = this.transport.kind === 'native' || this.transport.endpoint?.startsWith('wss://');
    return legacy ? [version, legacyVersion] : [version];
  }

  private negotiates(method: string) {
    return method === 'session.create' || method === 'session.resume' || method === 'bridge.hello';
  }

  connect() {
    return this.transport.connect(text => {
      if (this.active) this.receive(text);
    }, () => { if (this.active) this.lost(); });
  }

  private ceiling(method: string) {
    return method.startsWith('session.') || method === 'bridge.hello' ? bootstrapBytes : this.limit;
  }

  async call<K extends keyof Responses>(method: K, params: object = {}): Promise<Responses[K]> {
    if (!this.active) throw new HardwareError(-32020);
    if (this.negotiates(method)) params = { ...params, versions: this.versions() };
    const id = crypto.randomUUID();
    const text = JSON.stringify({ jsonrpc: '2.0', id, method, params });
    if (this.pending.size >= 32 || bytes(text) > this.ceiling(method)) throw new HardwareError(-32017);
    if (!validMessage(parse(text), this.selected)) throw new HardwareError(-32602);

    return new Promise<Responses[K]>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new HardwareError(-32015));
      }, 10000);
      this.pending.set(id, { method, timer, reject, resolve: value => resolve(value as Responses[K]) });
      try {
        this.transport.send(text);
      } catch (error) {
        this.retire(id);
        reject(error);
      }
    });
  }

  private receive(text: string) {
    let message;
    try {
      message = parse(text);
    } catch (error) {
      if (error instanceof RangeError) this.lost();
      return;
    }
    const { id, method, result, error } = message;
    const call = id && this.retire(id);
    const expected = call ? call.method : method;
    if (typeof expected !== 'string') return;
    if (bytes(text) > this.ceiling(expected)) {
      if (call) call.reject(new HardwareError(-32017));
      else this.lost();
      return;
    }
    if (!call) {
      if (id === undefined && validMessage(message, this.selected)) this.notify(message as unknown as Notification);
      return;
    }
    let selected = this.selected;
    if (result && this.negotiates(expected)) {
      selected = this.versions().find(candidate => candidate === result.version);
      if (!selected) return call.reject(new HardwareError(-32001));
    }
    if (!validMessage(message, selected)) return call.reject(new HardwareError(-32600));
    if (error) return call.reject(new HardwareError(error.code));
    if (!result || !validResult(expected, result, selected)) return call.reject(new HardwareError(-32600));
    this.selected = selected;
    call.resolve(result);
  }

  private retire(id: string) {
    const call = this.pending.get(id);
    if (call) {
      clearTimeout(call.timer);
      this.pending.delete(id);
    }
    return call;
  }

  resetPeer() {
    this.limit = bootstrapBytes;
    for (const id of this.pending.keys()) this.retire(id)?.reject(new HardwareError(-32020));
  }

  close() {
    this.active = false;
    this.resetPeer();
    this.transport.disconnect();
  }
}
