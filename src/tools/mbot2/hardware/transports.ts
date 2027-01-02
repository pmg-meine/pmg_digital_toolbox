import { HardwareError } from './protocol/errors';
import { maxBytes, validBrowserEndpoint } from './protocol/wire';

type Receive = (text: string) => void;
export interface Transport {
  readonly kind: 'native' | 'broker' | 'mock';
  readonly endpoint?: string;
  connect(receive: Receive, lost: () => void): Promise<void>;
  send(text: string): void;
  disconnect(): void;
}

export const localBroker = 'ws://127.0.0.1:8765';

export class WebSocketTransport implements Transport {
  readonly kind = 'broker';
  private socket?: WebSocket;
  private abort?: () => void;

  constructor(readonly endpoint = localBroker) {}

  async connect(receive: Receive, lost: () => void) {
    if (!validBrowserEndpoint(this.endpoint)) {
      throw new HardwareError(-32602, 'Nutze eine lokale Adresse mit ws:// oder wss:// und Port 1–65535, z. B. ' + localBroker + '.');
    }
    return new Promise<void>((resolve, reject) => {
      const hint = this.endpoint.startsWith('wss:')
        ? 'Lass das Zertifikat und den Hostnamen prüfen.'
        : 'Der Browser kann WS auf HTTPS-Seiten als gemischten Inhalt blockieren. Frage nach einer WSS-Adresse.';
      const failed = () => reject(new HardwareError(-32020,
        'Verbindung zum lokalen Broker fehlgeschlagen. Prüfe, ob er am angegebenen Port läuft und ob die Browserfreigabe für das lokale Netzwerk erteilt ist. ' +
        'Lass prüfen, ob der Broker diese Seite als Ursprung (Origin) zulässt. ' + hint));
      let socket: WebSocket;
      try {
        socket = this.socket = new WebSocket(this.endpoint);
      } catch {
        failed();
        return;
      }
      const timeout = setTimeout(failed, 10000);
      this.abort = () => { clearTimeout(timeout); failed(); };
      socket.onopen = () => {
        clearTimeout(timeout);
        this.abort = undefined;
        resolve();
      };
      socket.onerror = socket.onclose = () => this.abort ? this.abort() : lost();
      socket.onmessage = event => typeof event.data === 'string' ? receive(event.data) : lost();
    });
  }

  send(text: string) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) throw new HardwareError(-32020);
    if (this.socket.bufferedAmount > maxBytes) throw new HardwareError(-32017);
    this.socket.send(text);
  }

  disconnect() {
    this.abort?.();
    this.abort = undefined;
    const socket = this.socket;
    if (socket) {
      socket.onopen = socket.onclose = socket.onmessage = socket.onerror = null;
      socket.close();
      this.socket = undefined;
    }
  }
}

interface NativeHandler {
  postMessage(message: unknown): unknown;
}

function nativeHandler(): NativeHandler | undefined {
  if (typeof window === 'undefined' || window.top !== window) return;
  const host = window as Window & { webkit?: { messageHandlers?: { mbot2?: NativeHandler } } };
  const handler = host.webkit?.messageHandlers?.mbot2;
  if (typeof handler?.postMessage === 'function') return handler;
}

export const hasNativeBridge = () => !!nativeHandler();

export class WebKitTransport implements Transport {
  readonly kind = 'native';
  private channel?: AbortController;
  private deliver?: (message: unknown) => void;
  private lost?: () => void;

  async connect(receive: Receive, lost: () => void) {
    if (!nativeHandler()) throw new HardwareError(-32020);
    const { signal } = this.channel = new AbortController();
    this.lost = lost;
    this.deliver = message => {
      if (signal.aborted || message == null) return;
      receive(typeof message === 'string' ? message : JSON.stringify(message));
    };
    window.addEventListener('mbot2:message', event => this.deliver?.((event as CustomEvent).detail), { signal });
    window.addEventListener('mbot2:disconnect', lost, { signal });
  }

  send(text: string) {
    const handler = nativeHandler();
    if (!handler) {
      this.lost?.();
      throw new HardwareError(-32020);
    }
    const reply = handler.postMessage(JSON.parse(text));
    if (reply != null) void Promise.resolve(reply).then(this.deliver, this.lost);
  }

  disconnect() {
    this.channel?.abort();
    this.deliver = this.lost = undefined;
  }
}
