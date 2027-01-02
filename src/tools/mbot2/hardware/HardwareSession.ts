import { MbotClient } from './MbotClient';
import type { Transport } from './transports';
import type { Binding, BridgeStatus, Capabilities, Connection, Notification, Robot, UploadStatus } from './protocol/api';
import { canAdvance } from './protocol/api';
import { maxBytes, validPairing, type Pairing } from './protocol/wire';
import { HardwareError } from './protocol/errors';
import { ConsoleBuffer } from './ConsoleBuffer';
import { inProgress, stages, updateTransfer, type Snapshot, type Transfer } from './upload';

interface State {
  phase: 'idle' | 'connecting' | 'pairing' | 'offline' | 'interrupted' | 'ready';
  mode?: Transport['kind'];
  busy: boolean;
  error?: string;
  browserEndpoint?: string;
  bridgeEndpoint?: string;
  pairing?: Pairing;
  deadline?: number;
  capabilities?: Capabilities;
  status?: BridgeStatus;
  scanId?: string | null;
  robots: Robot[];
  connection?: Connection | null;
  subscriptionId?: string;
  upload?: Transfer;
}

const initial: State = { phase: 'idle', robots: [], busy: false };
const reason = (error: unknown) => error instanceof HardwareError ? error.message : 'Verbindung fehlgeschlagen.';

export function unavailable(state: State) {
  if (state.phase !== 'ready') return 'Kein iPad verbunden';
  if (!state.capabilities?.features.includes('robot')) return 'Die App unterstützt keine Roboterverbindung.';
  if (state.status?.permission !== 'granted') return 'Erlaube Bluetooth auf dem iPad.';
  if (state.status.bluetooth !== 'ready') return 'Bluetooth ist nicht bereit.';
  if (state.status.availability !== 'available') return 'Die App ist gerade nicht verfügbar.';
}

export function supports(state: State, feature: 'console' | 'program.upload') {
  const caps = state.capabilities;
  return !unavailable(state) && state.connection?.state === 'connected' && !!caps?.features.includes(feature) &&
    (feature === 'console' || (caps.languages.includes('micropython') && caps.maxProgramBytes > 0));
}

export class HardwareSession {
  readonly output = new ConsoleBuffer();
  private state = initial;
  private listeners = new Set<() => void>();
  private client?: MbotClient;
  private transport?: Transport;
  private binding?: Binding;
  // A join can win a race against renewal or expiry. Keep only the endpoint for that event.
  private advertisedEndpoint?: string;
  private generation = 0;
  private resumeMonitor?: string;
  private expiry?: ReturnType<typeof setTimeout>;
  private grace?: ReturnType<typeof setTimeout>;
  private pairingTimer?: ReturnType<typeof setTimeout>;

  read = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private patch(changes: Partial<State>) {
    this.state = { ...this.state, ...changes };
    if (changes.error) this.output.log(changes.error);
    for (const listener of this.listeners) listener();
  }

  private async perform(task: (client: MbotClient) => Promise<void>, fatal = false) {
    if (!this.client || this.state.busy) return;
    const generation = this.generation;
    this.patch({ busy: true, error: undefined });
    try {
      await task(this.client);
    } catch (error) {
      if (generation !== this.generation) return;
      if (fatal || (error instanceof HardwareError && [-32013, -32014].includes(error.code))) {
        this.end(reason(error));
      } else this.patch({ error: reason(error) });
    } finally {
      if (generation === this.generation) this.patch({ busy: false });
    }
  }

  connect(transport: Transport) {
    if (this.state.phase !== 'idle') return;
    this.transport = transport;
    this.patch({ mode: transport.kind, browserEndpoint: transport.endpoint });
    return this.open(transport);
  }

  resume() {
    if (this.state.phase === 'interrupted' && this.binding && this.transport) return this.open(this.transport, this.binding);
  }

  private open(transport: Transport, previous?: Binding) {
    this.patch({ phase: 'connecting' });
    const generation = ++this.generation;
    this.client = new MbotClient(transport, event => this.event(event), () => this.lost(), previous?.version);
    return this.perform(async client => {
      try {
        await client.connect();
      } catch (error) {
        // The socket never opened, so a resume credential has not yet been sent.
        if (previous && generation === this.generation) {
          client.close();
          this.client = undefined;
          this.patch({ phase: 'interrupted', error: reason(error) });
          return;
        }
        throw error;
      }
      if (generation !== this.generation) return;
      if (transport.kind === 'native') return this.negotiate(client);
      if (!previous) {
        const { pairing, ...binding } = await client.call('session.create');
        this.bind(binding);
        this.showPairing(pairing);
        return;
      }
      const { sessionId, resumeToken } = previous;
      const next = await client.call('session.resume', { sessionId, resumeToken, role: 'client' });
      if (next.sessionId !== sessionId || next.resumeToken === resumeToken) throw new HardwareError(-32014);
      this.bind(next);
      const status = await client.call('session.getStatus', { sessionId });
      if (status.sessionId !== sessionId || status.client !== 'online') throw new HardwareError(-32014);
      if (status.bridge === 'online') return this.negotiate(client);
      this.peerAway(status.bridge === 'absent');
    }, true);
  }

  private bind(binding: Binding) {
    this.binding = binding;
    clearTimeout(this.grace);
    clearTimeout(this.expiry);
    this.expiry = setTimeout(() => this.end('Sitzung abgelaufen.'), binding.expiresIn * 1000);
  }

  private showPairing(pairing: Pairing) {
    if (!validPairing(pairing) || pairing.sessionId !== this.binding?.sessionId ||
        pairing.pairingToken === this.binding.resumeToken) throw new HardwareError(-32600);
    this.advertisedEndpoint = pairing.endpoint;
    const duration = pairing.expiresIn * 1000;
    this.patch({ phase: 'pairing', pairing, bridgeEndpoint: pairing.endpoint, deadline: performance.now() + duration });
    this.pairingTimer = setTimeout(() => this.patch({ pairing: undefined, bridgeEndpoint: undefined }), duration);
  }

  renew() {
    if (!this.binding || this.state.phase !== 'pairing' || this.state.busy) return;
    const sessionId = this.binding.sessionId;
    clearTimeout(this.pairingTimer);
    this.patch({ pairing: undefined, bridgeEndpoint: undefined });
    return this.perform(async client => {
      const { pairing } = await client.call('session.pairing.renew', { sessionId });
      this.showPairing(pairing);
    });
  }

  private async negotiate(client: MbotClient) {
    const hello = await client.call('bridge.hello', {
      component: { name: 'PMG Digital Toolbox', version: '0.1.0', platform: 'web' },
      limits: { maxMessageBytes: maxBytes },
    });
    client.limit = Math.min(hello.limits.maxMessageBytes, this.binding?.maxMessageBytes ?? maxBytes);
    this.patch({ capabilities: hello.capabilities, bridgeEndpoint: this.advertisedEndpoint });
    const status = await client.call('bridge.getStatus');
    this.patch({ status });
    if (this.state.capabilities?.features.includes('robot')) this.patch(await client.call('robot.getStatus'));
    this.patch({ phase: 'ready' });
    this.output.log('iPad verbunden.');
    if (inProgress(this.state.upload)) await this.reconcile(client);
    if (this.resumeMonitor && this.resumeMonitor === this.state.connection?.robotId && supports(this.state, 'console')) {
      this.patch(await client.call('console.subscribe', { robotId: this.resumeMonitor }));
    }
    this.resumeMonitor = undefined;
  }

  private peerAway(released: boolean) {
    ++this.generation;
    clearTimeout(this.pairingTimer);
    this.client?.resetPeer();
    if (this.state.subscriptionId) this.resumeMonitor = this.state.connection?.robotId;
    if (released) this.advertisedEndpoint = this.resumeMonitor = undefined;
    this.output.resetStream();
    this.output.log(released ? 'iPad getrennt.' : 'Verbindung unterbrochen. Ausgaben können fehlen.');
    this.patch({
      phase: released ? 'pairing' : 'offline', pairing: undefined, busy: false, status: undefined,
      capabilities: undefined, scanId: null, connection: null, robots: [], subscriptionId: undefined,
      upload: released ? undefined : this.state.upload,
      bridgeEndpoint: released ? undefined : this.state.bridgeEndpoint,
    });
  }

  private lost() {
    if (!this.binding || this.state.phase === 'connecting') {
      return this.end('Verbindung unterbrochen. Bitte neu verbinden.');
    }
    this.peerAway(false);
    this.client?.close();
    this.client = undefined;
    this.patch({ phase: 'interrupted' });
    this.grace = setTimeout(() => this.end('Sitzung abgelaufen.'), this.binding.graceSeconds * 1000);
  }

  disconnect = () => {
    if (this.binding) {
      void this.client?.call('session.close', { sessionId: this.binding.sessionId }).catch(() => {});
    } else if (this.state.mode === 'native') {
      const { connection, scanId, subscriptionId } = this.state;
      if (subscriptionId) void this.client?.call('console.unsubscribe', { subscriptionId }).catch(() => {});
      if (scanId) void this.client?.call('robot.scan.stop', { scanId }).catch(() => {});
      if (connection && !inProgress(this.state.upload)) {
        const { robotId, connectionId } = connection;
        void this.client?.call('robot.disconnect', { robotId, connectionId }).catch(() => {});
      }
    }
    this.end();
  };

  private end(error?: string) {
    ++this.generation;
    clearTimeout(this.grace);
    clearTimeout(this.expiry);
    clearTimeout(this.pairingTimer);
    this.client?.close();
    if (inProgress(this.state.upload)) this.output.log('Übertragungsstatus unbekannt. Prüfe den Roboter.');
    if (this.state.phase !== 'idle') this.output.log('Verbindung beendet.');
    this.output.resetStream();
    this.binding = this.client = this.transport = this.resumeMonitor = undefined;
    this.advertisedEndpoint = undefined;
    this.state = initial;
    this.patch({ error });
  }

  private robotAction(task: (client: MbotClient) => Promise<void>) {
    return this.perform(async client => {
      try {
        await task(client);
      } catch (error) {
        if (error instanceof HardwareError && error.code === -32015) {
          this.patch(await client.call('robot.getStatus'));
        }
        throw error;
      }
    });
  }

  scan() {
    if (unavailable(this.state) || this.state.connection || this.state.scanId) return;
    return this.robotAction(async client => {
      const { scanId } = await client.call('robot.scan.start');
      this.patch({ scanId, robots: [] });
    });
  }

  stopScan() {
    const scanId = this.state.scanId;
    if (scanId) return this.robotAction(async client => { await client.call('robot.scan.stop', { scanId }); });
  }

  private async finishScanForSelection(client: MbotClient, scanId: string) {
    try {
      await client.call('robot.scan.stop', { scanId });
    } catch (error) {
      // A natural completion can overtake our stop request.
      if (!(error instanceof HardwareError && error.code === -32019 && !this.state.scanId)) throw error;
    }
    // The stop reply only acknowledges the request. Wait for robot.scan.completed.
    if (this.state.scanId !== scanId) return;
    await new Promise<void>((resolve, reject) => {
      const unsubscribe = this.subscribe(() => {
        if (this.state.scanId === scanId) return;
        clearTimeout(timer);
        unsubscribe();
        resolve();
      });
      const timer = setTimeout(() => {
        unsubscribe();
        reject(new HardwareError(-32015));
      }, 10000);
    });
  }

  private canSelect(robotId: string) {
    return !unavailable(this.state) && !this.state.connection &&
      this.state.robots.some(robot => robot.robotId === robotId);
  }

  select(robotId: string) {
    if (!this.canSelect(robotId)) return;
    const generation = this.generation;
    const { scanId } = this.state;
    return this.robotAction(async client => {
      if (scanId) await this.finishScanForSelection(client, scanId);
      if (generation !== this.generation || this.state.scanId || this.state.error || !this.canSelect(robotId)) return;
      const link = await client.call('robot.connect', { robotId });
      if (link.robotId !== robotId) throw new HardwareError(-32007);
      this.patch({ connection: { ...link, state: 'connecting' } });
    });
  }

  release() {
    if (!this.state.connection || inProgress(this.state.upload)) return;
    const { robotId, connectionId } = this.state.connection;
    return this.robotAction(async client => { await client.call('robot.disconnect', { robotId, connectionId }); });
  }

  monitor() {
    const { subscriptionId, connection } = this.state;
    if (subscriptionId) return this.perform(async client => {
      await client.call('console.unsubscribe', { subscriptionId });
      this.output.resetStream();
      this.patch({ subscriptionId: undefined });
      this.output.log('Roboterausgabe beendet.');
    });
    if (connection && supports(this.state, 'console')) return this.perform(async client => {
      const { subscriptionId } = await client.call('console.subscribe', { robotId: connection.robotId });
      this.patch({ subscriptionId });
      this.output.log('Roboterausgabe gestartet.');
    });
  }

  upload(program: Snapshot) {
    if (inProgress(this.state.upload)) return;
    return this.perform(async client => {
      const { connection, capabilities } = this.state;
      if (!supports(this.state, 'program.upload') || program.robotId !== connection?.robotId ||
          program.connectionId !== connection.connectionId) throw new HardwareError(-32007);
      if (!capabilities || program.size > capabilities.maxProgramBytes) throw new HardwareError(-32017);
      const uploadId = crypto.randomUUID();
      const { name, source, robotId } = program;
      this.patch({ upload: { program, uploadId, transferred: 0 } });
      try {
        const status = await client.call('program.upload', { uploadId, robotId, name, language: 'micropython', source });
        if (!this.status(status)) throw new HardwareError(-32600);
      } catch (error) {
        if (error instanceof HardwareError && [-32015, -32600, -32603].includes(error.code)) {
          return this.reconcile(client);
        }
        if (this.client === client && this.state.phase === 'ready') this.patch({ upload: undefined });
        throw error;
      }
    });
  }

  private status(status: UploadStatus, reconcile = false) {
    const upload = this.state.upload && updateTransfer(this.state.upload, status, reconcile);
    if (!upload) return false;
    this.patch({ upload });
    this.output.log(stages[status.state]);
    return true;
  }

  private async reconcile(client: MbotClient) {
    const upload = this.state.upload;
    if (!upload) return;
    try {
      const status = await client.call('program.upload.getStatus', { uploadId: upload.uploadId });
      if (!this.status(status, true) && inProgress(this.state.upload)) throw new HardwareError(-32600);
    } catch (error) {
      if (error instanceof HardwareError && error.code === -32019) {
        this.patch({ upload: undefined, error: 'Übertragung unbekannt. Prüfe den Roboter vor einem neuen Versuch.' });
      } else throw error;
    }
  }

  refreshUpload() {
    if (this.state.phase === 'ready' && inProgress(this.state.upload)) return this.perform(client => this.reconcile(client));
  }

  cancel() {
    const upload = this.state.upload;
    if (!upload?.state || !canAdvance(upload.state, 'cancelled') || this.state.phase !== 'ready') return;
    return this.perform(async client => {
      const status = await client.call('program.upload.cancel', { uploadId: upload.uploadId });
      if (status.state !== 'cancelled') throw new HardwareError(-32600);
      this.status(status);
    });
  }

  private event({ method, params }: Notification) {
    if (method === 'session.closed' || method === 'session.participantChanged') {
      if (params.sessionId !== this.binding?.sessionId) return;
      if (method === 'session.closed') return this.end('Sitzung beendet oder abgelaufen.');
      if (params.role !== 'bridge') return;
      if (params.state === 'offline' || params.state === 'left') return this.peerAway(params.state === 'left');
      if (this.state.phase !== 'pairing' && this.state.phase !== 'offline') return;
      // A token may have been spent immediately before a renewal request.
      // The confirmed join supersedes that pending response.
      if (this.state.busy) {
        ++this.generation;
        this.client?.resetPeer();
      }
      clearTimeout(this.pairingTimer);
      this.patch({ pairing: undefined, busy: false, phase: 'connecting' });
      void this.perform(client => this.negotiate(client), true);
      return;
    }
    if (!this.state.capabilities) return;
    switch (method) {
      case 'bridge.capabilitiesChanged': return this.patch({ capabilities: params });
      case 'bridge.availabilityChanged':
      case 'bridge.bluetoothChanged':
      case 'bridge.permissionChanged':
        if (this.state.status) this.patch({ status: { ...this.state.status, ...params } });
        return;
      case 'robot.discovered':
      case 'robot.discoveryUpdated': {
        if (params.scanId !== this.state.scanId) return;
        const robots = [...this.state.robots];
        const index = robots.findIndex(robot => robot.robotId === params.robot.robotId);
        if (index >= 0) robots[index] = params.robot;
        else if (method === 'robot.discovered' && robots.length < 256) robots.push(params.robot);
        this.patch({ robots });
        return;
      }
      case 'robot.scan.completed':
        if (params.scanId === this.state.scanId) {
          this.patch({ scanId: null, error: params.reason === 'unavailable' ? 'Suche nicht verfügbar.' : undefined });
        }
        return;
      case 'console.output':
        if (params.subscriptionId === this.state.subscriptionId && this.state.connection?.state === 'connected') {
          this.output.append(params);
        }
        return;
      case 'program.upload.status': this.status(params); return;
      case 'program.upload.progress': {
        const upload = this.state.upload;
        if (upload?.state === 'transferring' && upload.uploadId === params.uploadId &&
            upload.program.size === params.totalBytes && params.transferredBytes >= upload.transferred &&
            params.transferredBytes <= params.totalBytes) this.patch({ upload: { ...upload, transferred: params.transferredBytes } });
        return;
      }
    }
    const connection = this.state.connection;
    if (!connection || params.connectionId !== connection.connectionId || params.robotId !== connection.robotId) return;
    if (method === 'robot.disconnected' || method === 'robot.connectionFailed') {
      this.output.resetStream();
      const restarting = method === 'robot.disconnected' && params.willReconnect && params.reason === 'restart';
      this.output.log(restarting ? 'Neustart · Bluetooth wird erneut verbunden.' : 'Roboter getrennt.');
      if (method === 'robot.disconnected' && params.willReconnect) {
        this.patch({ connection: { ...connection, state: 'reconnecting' } });
      } else {
        this.patch({ connection: null, subscriptionId: undefined,
          error: method === 'robot.connectionFailed' ? new HardwareError(params.error.code).message : undefined });
      }
    } else if ((method === 'robot.connected' && connection.state === 'connecting') ||
               (method === 'robot.reconnected' && connection.state === 'reconnecting')) {
      this.output.log('Roboter verbunden.');
      this.patch({ connection: { ...connection, state: 'connected' } });
    }
  }
}
