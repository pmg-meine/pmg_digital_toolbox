import { bytes } from './protocol/wire';
import { canAdvance, terminal, type Connection, type Stage, type UploadStatus } from './protocol/api';

export const stages: Record<Stage, string> = {
  awaitingConfirmation: 'Anfrage wird geprüft',
  preparing: 'Übertragung wird vorbereitet',
  transferring: 'Programm wird übertragen',
  finalizing: 'Übertragung wird abgeschlossen',
  transferCompleted: 'Übertragen · Start wird geprüft',
  restarting: 'Roboter startet neu',
  reconnecting: 'Roboter verbindet sich erneut',
  executionConfirmed: 'Übertragen · Programmstart bestätigt',
  executionUnverified: 'Programm übertragen. Prüfe am Roboter, ob es läuft.',
  cancelled: 'Übertragung abgebrochen',
  rejected: 'Am iPad abgelehnt oder Bestätigung abgelaufen',
  failed: 'Übertragung fehlgeschlagen · Roboter prüfen',
};

export function snapshot(connection: Connection, language: 'Blockly' | 'MicroPython', getSource: () => string) {
  const source = getSource();
  return Object.freeze({
    language, source, name: 'main.py', size: bytes(source),
    robotId: connection.robotId, connectionId: connection.connectionId,
  });
}

export type Snapshot = ReturnType<typeof snapshot>;
export interface Transfer {
  uploadId: string;
  program: Snapshot;
  transferred: number;
  state?: Stage;
}

export const inProgress = (upload?: Transfer) => !!upload && (!upload.state || !terminal(upload.state));

export function updateTransfer(upload: Transfer, status: UploadStatus, reconcile: boolean) {
  if (status.uploadId !== upload.uploadId || status.robotId !== upload.program.robotId) return;
  if (!inProgress(upload)) return;
  if (!reconcile && (upload.state ? !canAdvance(upload.state, status.state) : status.state !== 'awaitingConfirmation')) return;
  return { ...upload, state: status.state };
}
