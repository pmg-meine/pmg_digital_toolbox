import { bytes, maxBytes, version } from './protocol/wire';
import { canAdvance, type Connection, type Stage, type UploadStatus } from './protocol/api';
import type { Transport } from './transports';

export const scenarios = {
  success: 'Erfolg', expired: 'Code ablaufen lassen', failure: 'Keine Verbindung',
  rejected: 'Bestätigung ablehnen', interrupted: 'Übertragung unterbrechen',
  loss: 'Verbindungsverlust', incompatible: 'Andere Protokollversion', unverified: 'Start unbestätigt',
};

export class MockTransport implements Transport {
  readonly kind = 'mock';
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private receive?: (message: string) => void;
  private lost?: () => void;
  private sessionId = crypto.randomUUID();
  private token = '';
  private pairingToken = '';
  private scanId?: string;
  private connection: Connection | null = null;
  private subscriptionId?: string;
  private upload?: UploadStatus;
  private paired = false;

  constructor(private scenario: keyof typeof scenarios = 'success') {}

  async connect(receive: (message: string) => void, lost: () => void) {
    this.receive = receive;
    this.lost = lost;
  }

  private after(ms: number, action: () => void) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      action();
    }, ms);
    this.timers.add(timer);
  }

  emit(method: string, params: object) {
    this.receive?.(JSON.stringify({ jsonrpc: '2.0', method, params }));
  }

  private sessionInfo() {
    return { sessionId: this.sessionId, version, maxMessageBytes: maxBytes, graceSeconds: 30,
      expiresIn: 3600 };
  }

  private binding() {
    this.token = crypto.randomUUID();
    return { ...this.sessionInfo(), resumeToken: this.token };
  }

  private pair() {
    const pairingToken = this.pairingToken = crypto.randomUUID();
    const expiresIn = this.scenario === 'expired' ? 3 : 120;
    if (this.scenario !== 'expired') this.after(3500, () => {
      if (pairingToken !== this.pairingToken) return;
      this.paired = true;
      this.emit('session.participantChanged', { sessionId: this.sessionId, role: 'bridge', state: 'joined' });
    });
    return { version: 1, type: 'mbot2-pairing', endpoint: 'wss://test.schule.example:8766',
      sessionId: this.sessionId, pairingToken, expiresIn };
  }

  send(text: string) {
    const { id, method, params } = JSON.parse(text);
    const reply = (result: object) => this.receive?.(JSON.stringify({ jsonrpc: '2.0', id, result }));
    const fail = (code: number) => this.receive?.(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message: 'Test' } }));
    switch (method) {
      case 'session.create': return reply({ ...this.binding(), pairing: this.pair() });
      case 'session.pairing.renew': return reply({ pairing: this.pair() });
      case 'session.resume':
        if (params.resumeToken !== this.token || params.sessionId !== this.sessionId) return fail(-32014);
        return reply(this.binding());
      case 'session.getStatus': {
        return reply({ ...this.sessionInfo(), client: 'online', bridge: this.paired ? 'online' : 'absent' });
      }
      case 'session.close': return reply({});
      case 'bridge.hello':
        if (this.scenario === 'incompatible') return fail(-32001);
        return reply({ version, component: { name: 'Test', version: '1', platform: 'mock' },
          limits: { maxMessageBytes: maxBytes }, capabilities: {
            features: ['robot', 'robot.reconnect', 'program.upload', 'console'],
            languages: ['micropython'], maxProgramBytes: 65536,
          } });
      case 'bridge.getStatus': return reply({ permission: 'granted', bluetooth: 'ready', availability: 'available' });
      case 'robot.getStatus': return reply({ connection: this.connection, scanId: this.scanId ?? null });
      case 'robot.scan.start': {
        const scanId = this.scanId = crypto.randomUUID();
        reply({ scanId });
        ['A102', 'B307', 'C914', 'D521'].forEach((robotId, index) => this.after(200 * (index + 1), () => {
          if (scanId === this.scanId) this.emit('robot.discovered', {
            scanId, robot: { robotId, name: 'mBot2 · Gruppe ' + (index + 1), rssi: -42 - 7 * index },
          });
        }));
        this.after(1800, () => { if (scanId === this.scanId) this.finishScan(); });
        return;
      }
      case 'robot.scan.stop':
        reply({});
        this.after(1, () => this.finishScan());
        return;
      case 'robot.connect': {
        const link = { robotId: params.robotId, connectionId: crypto.randomUUID() };
        this.connection = { ...link, state: 'connecting' };
        reply(link);
        this.after(1, () => this.emit('robot.connecting', link));
        this.after(400, () => {
          if (this.connection?.connectionId !== link.connectionId) return;
          if (this.scenario === 'failure') {
            this.connection = null;
            return this.emit('robot.connectionFailed', { ...link, error: { code: -32005, message: 'Test' } });
          }
          this.connection.state = 'connected';
          this.emit('robot.connected', link);
          if (this.scenario === 'loss') this.after(2000, () => this.drop());
        });
        return;
      }
      case 'robot.disconnect':
        this.connection = null;
        this.subscriptionId = undefined;
        reply({});
        this.after(1, () => this.emit('robot.disconnected', { ...params, reason: 'requested', willReconnect: false }));
        return;
      case 'console.subscribe': {
        const subscriptionId = this.subscriptionId = crypto.randomUUID();
        reply({ subscriptionId });
        let count = 0;
        const print = () => {
          if (this.subscriptionId !== subscriptionId) return;
          this.emit('console.output', { subscriptionId, text: 'Test · Abstand ' + (60 - count++ % 50) + ' cm\n', droppedBytes: 0 });
          this.after(500, print);
        };
        this.after(100, print);
        return;
      }
      case 'console.unsubscribe':
        this.subscriptionId = undefined;
        return reply({});
      case 'program.upload':
        this.upload = { robotId: params.robotId, uploadId: params.uploadId, state: 'awaitingConfirmation' };
        reply(this.upload);
        this.transfer(params.uploadId, bytes(params.source));
        return;
      case 'program.upload.cancel':
        if (!this.upload) return fail(-32019);
        if (!canAdvance(this.upload.state, 'cancelled')) return fail(-32016);
        this.upload = { ...this.upload, state: 'cancelled', error: { code: -32011, message: 'Test' } };
        reply(this.upload);
        const cancelled = this.upload;
        this.after(1, () => this.emit('program.upload.status', cancelled));
        return;
      case 'program.upload.getStatus': return this.upload ? reply(this.upload) : fail(-32019);
      default: fail(-32601);
    }
  }

  private finishScan() {
    this.emit('robot.scan.completed', { scanId: this.scanId, reason: 'stopped' });
    this.scanId = undefined;
  }

  private change(state: Stage, code?: number) {
    if (!this.upload) return;
    this.upload.state = state;
    if (code) this.upload.error = { code, message: 'Test' };
    this.emit('program.upload.status', this.upload);
  }

  private transfer(uploadId: string, totalBytes: number) {
    const step = (ms: number, action: () => void) => this.after(ms, () => {
      if (this.upload?.uploadId === uploadId && !this.upload.error) action();
    });
    step(1700, () => this.scenario === 'rejected' ? this.change('rejected', -32009) : this.change('preparing'));
    step(2200, () => this.change('transferring'));
    for (let n = 1; n <= 10; n++) step(2200 + n * 250, () => {
      this.emit('program.upload.progress', { uploadId, totalBytes, transferredBytes: Math.floor(totalBytes * n / 10) });
    });
    if (this.scenario === 'interrupted') step(3500, () => this.drop());
    step(4800, () => this.change('finalizing'));
    step(5300, () => this.change('transferCompleted'));
    step(6000, () => this.change(this.scenario === 'unverified' ? 'executionUnverified' : 'executionConfirmed'));
  }

  drop() {
    if (this.upload && canAdvance(this.upload.state, 'cancelled')) {
      this.upload.state = 'cancelled';
      this.upload.error = { code: -32011, message: 'Test' };
    }
    this.lost?.();
  }

  disconnect() {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.scanId = this.receive = this.lost = this.subscriptionId = undefined;
  }
}
