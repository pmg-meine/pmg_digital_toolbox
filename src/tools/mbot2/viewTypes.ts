import type { Point } from './environment';
import type { RenderableEnvironment } from './environments';
import type { Snapshot } from './simulation';

export interface Overlays {
  grid: boolean;
  zones: boolean;
  trajectory: boolean;
  footprint: boolean;
  rays: boolean;
  sensors: boolean;
}

export interface VisualizationProps {
  environment: RenderableEnvironment;
  snapshot: Snapshot;
  path: readonly Point[];
  overlays: Overlays;
}

/** Display the absolute direction within one turn. Gyroscope readings remain signed. */
export function formatHeading(radians: number): string {
  const degrees = Math.round(radians * 180 / Math.PI);
  return ((degrees % 360 + 360) % 360) + '°';
}
