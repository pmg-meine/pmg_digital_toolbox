import type { Pairing, ProtocolVersion } from './wire';
import transitions from './v0.2.0/spec/upload-transitions.json';

export interface Binding {
  sessionId: string;
  version: ProtocolVersion;
  resumeToken: string;
  graceSeconds: number;
  expiresIn: number;
  maxMessageBytes: number;
}

export interface Capabilities {
  features: string[];
  languages: string[];
  maxProgramBytes: number;
}

export interface BridgeStatus {
  availability: 'available' | 'unavailable';
  bluetooth: 'ready' | 'off' | 'unavailable';
  permission: 'granted' | 'undetermined' | 'denied' | 'restricted';
}

export interface Robot {
  robotId: string;
  name: string;
  rssi?: number;
}

export interface Connection {
  connectionId: string;
  robotId: string;
  state: 'connecting' | 'connected' | 'reconnecting';
}

export type Stage = keyof typeof transitions;

export interface UploadStatus {
  uploadId: string;
  robotId: string;
  state: Stage;
  error?: { code: number; message: string };
}

export function canAdvance(from: Stage, to: Stage) {
  const next: string[] = transitions[from];
  return next.includes(to);
}

export const terminal = (state: Stage) => transitions[state].length === 0;
export type Chunk = { subscriptionId: string; text: string; stream?: 'stdout' | 'stderr'; droppedBytes: number };

export interface Responses {
  'session.create': Binding & { pairing: Pairing };
  'session.resume': Binding;
  'session.close': object;
  'session.pairing.renew': { pairing: Pairing };
  'session.getStatus': { sessionId: string; client: string; bridge: 'absent' | 'online' | 'offline' };
  'bridge.hello': { version: ProtocolVersion; limits: { maxMessageBytes: number }; capabilities: Capabilities };
  'bridge.getStatus': BridgeStatus;
  'robot.scan.start': { scanId: string };
  'robot.scan.stop': object;
  'robot.getStatus': { scanId: string | null; connection: Connection | null };
  'robot.connect': Omit<Connection, 'state'>;
  'robot.disconnect': object;
  'program.upload': UploadStatus;
  'program.upload.cancel': UploadStatus;
  'program.upload.getStatus': UploadStatus;
  'console.subscribe': { subscriptionId: string };
  'console.unsubscribe': object;
}

type Link = Responses['robot.connect'];
type Events = {
  'session.participantChanged': { sessionId: string; role: string; state: 'joined' | 'offline' | 'resumed' | 'left' };
  'session.closed': { sessionId: string; reason: string };
  'bridge.capabilitiesChanged': Capabilities;
  'bridge.bluetoothChanged': Pick<BridgeStatus, 'bluetooth'>;
  'bridge.permissionChanged': Pick<BridgeStatus, 'permission'>;
  'bridge.availabilityChanged': Pick<BridgeStatus, 'availability'>;
  'robot.discovered': { scanId: string; robot: Robot };
  'robot.discoveryUpdated': { scanId: string; robot: Robot };
  'robot.scan.completed': { scanId: string; reason: string };
  'robot.connecting': Link;
  'robot.connected': Link;
  'robot.disconnected': Link & { reason: string; willReconnect: boolean };
  'robot.connectionFailed': Link & { error: { code: number } };
  'robot.reconnecting': Link;
  'robot.reconnected': Link;
  'console.output': Chunk;
  'program.upload.status': UploadStatus;
  'program.upload.progress': { uploadId: string; transferredBytes: number; totalBytes: number };
};

export type Notification = { [K in keyof Events]: { method: K; params: Events[K] } }[keyof Events];
