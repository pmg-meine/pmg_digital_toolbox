export type ProgramStatus = 'idle' | 'running' | 'paused' | 'finished' | 'stopped' | 'error';

export interface ExecutionLocation {
  readonly filename: string;
  readonly line: number;
}

export interface ProgramFeedback {
  status: ProgramStatus;
  message: string;
  errorType?: string;
  waiting?: boolean;
  executionLocations: readonly ExecutionLocation[];
  output?: readonly string[];
  // Keep repeated prints distinguishable even after the bounded log rolls over.
  outputCount?: number;
}

export const idleFeedback: ProgramFeedback = { status: 'idle', message: '', executionLocations: [] };
