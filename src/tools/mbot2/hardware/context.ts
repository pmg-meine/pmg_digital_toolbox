import { createContext, useContext, useSyncExternalStore } from 'react';
import { HardwareSession } from './HardwareSession';

export const Hardware = createContext<HardwareSession | null>(null);

export function useHardware() {
  const session = useContext(Hardware)!;
  const state = useSyncExternalStore(session.subscribe, session.read);
  return { session, state };
}
