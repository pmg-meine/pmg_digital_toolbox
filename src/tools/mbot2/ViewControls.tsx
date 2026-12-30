import type { ReactNode } from 'react';
import { Icon, SettingsDropdown } from './Controls';
import type { Overlays } from './viewTypes';

const overlayOptions = [
  ['grid', 'Raster'],
  ['zones', 'Missionszonen'],
  ['rays', 'Ultraschallstrahlen'],
  ['trajectory', 'Fahrspur'],
  ['footprint', 'Umriss'],
  ['sensors', 'Bodensensoren'],
  ['frameRate', 'Bildrate (FPS)'],
] as const;

export const defaultLayers = {
  grid: true, zones: true, rays: false, trajectory: false, footprint: false, sensors: true, frameRate: false,
};

export type Layers = Overlays & { frameRate: boolean };
export type ViewName = '2D' | '3D';

export interface ViewSettings {
  overlays: Layers;
  onOverlays: (next: Layers) => void;
  frameRate: number | null;
}

interface ViewControlsProps extends ViewSettings {
  view: ViewName;
  camera: (close: () => void) => ReactNode;
  zoomIn: () => void;
  zoomOut: () => void;
  atMinimum?: boolean;
  atMaximum?: boolean;
}

export function ViewControls({ view, camera, zoomIn, zoomOut, atMinimum, atMaximum,
  overlays, onOverlays, frameRate }: ViewControlsProps) {
  const zoom = <>
    <button aria-label={`${view} verkleinern`} title="Verkleinern" disabled={atMinimum} onClick={zoomOut}>
      <Icon name="minus" />
    </button>
    <button aria-label={`${view} vergrößern`} title="Vergrößern" disabled={atMaximum} onClick={zoomIn}>
      <Icon name="plus" />
    </button>
  </>;

  return <>
    <div className="mbot-view-options">
      <SettingsDropdown title={`Kamera ${view}`} icon="camera">
        {close => <>
          <div className="mbot-menu-zoom">{zoom}</div>
          {camera(close)}
        </>}
      </SettingsDropdown>
      <SettingsDropdown title={`Einblendungen ${view}`} icon="layers">
        {overlayOptions.map(([key, label]) => <label key={key}>
          <input type="checkbox" checked={overlays[key]}
            onChange={event => onOverlays({ ...overlays, [key]: event.target.checked })} />
          {label}
        </label>)}
      </SettingsDropdown>
    </div>
    <div className="mbot-zoom">{zoom}</div>
    {overlays.frameRate && <span className="mbot-frame-rate" title="Bildrate der laufenden Simulation">
      {frameRate ?? '–'} FPS
    </span>}
  </>;
}
