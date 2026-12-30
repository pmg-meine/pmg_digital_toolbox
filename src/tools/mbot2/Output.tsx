import { lazy, Suspense, useContext, useEffect, useState } from 'react';
import { Icon, SettingsDropdown, Switcher } from './Controls';
import { WindowFullscreen } from './OutputWindow';
import { environments } from './environments';
import type { Pose } from './simulation';
import type { ProgramFeedback } from './blockly/program';
import { Readings } from './Readings';
import { SimulationView } from './SimulationView';
import type { VisualizationProps } from './viewTypes';

const ThreeSimulationView = lazy(() => import('./three/ThreeSimulationView'));

const overlayOptions = [
  ['grid', 'Raster'],
  ['zones', 'Missionszonen'],
  ['rays', 'Ultraschallstrahlen'],
  ['trajectory', 'Fahrspur'],
  ['footprint', 'Umriss'],
  ['sensors', 'Bodensensoren'],
  ['frameRate', 'Bildrate (FPS)'],
] as const;

type Mode = '2D' | '3D' | 'Beide';

interface OutputProps extends VisualizationProps {
  visible: boolean;
  programming: boolean;
  feedback: ProgramFeedback;
  onScenarioChange: (index: number) => void;
  onPlace?: (pose: Pose) => boolean;
  frameRate: number | null;
  overlays: VisualizationProps['overlays'] & { frameRate: boolean };
  onOverlays: (options: OutputProps['overlays']) => void;
}

export function Output({ visible, programming, feedback, frameRate, overlays, onOverlays,
  onScenarioChange, onPlace, environment, snapshot, path }: OutputProps) {
  const [mode, setMode] = useState<Mode>('2D');
  const [threeLoaded, setThreeLoaded] = useState(false);
  const fullscreen = useContext(WindowFullscreen);
  const [cameraSlot, setCameraSlot] = useState<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const scene = { environment, snapshot, path, overlays };

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  useEffect(resetView, [environment]);

  function selectMode(next: Mode) {
    if (next !== '2D') setThreeLoaded(true);
    setMode(next);
  }

  return <div className="mbot-output">
    {!fullscreen && <div className="mbot-pane-header">
      <label className="mbot-scenario"><span>Szenario</span>
        <select aria-label="Szenario" value={environments.indexOf(environment)}
          onChange={event => onScenarioChange(Number(event.target.value))}>
          {environments.map((item, index) => <option value={index} key={item.id}>{item.title}</option>)}
        </select>
      </label>
      <Switcher label="Ansicht" options={['2D', '3D', 'Beide']} value={mode} onChange={selectMode} />
      {mode !== '3D' && <div className="mbot-zoom">
        <button aria-label="Verkleinern" disabled={zoom <= 1} onClick={() => setZoom(Math.max(1, zoom - .25))}><Icon name="minus" /></button>
        <button aria-label="2D-Ansicht zurücksetzen" title="2D-Ansicht zurücksetzen" onClick={resetView}><Icon name="fit" /></button>
        <button aria-label="Vergrößern" disabled={zoom >= 4} onClick={() => setZoom(Math.min(4, zoom + .25))}><Icon name="plus" /></button>
      </div>}
      <div className="mbot-view-options">
        <div className="mbot-camera-slot" ref={setCameraSlot} />
        <SettingsDropdown title="Einblendungen" icon="layers">
          {overlayOptions.map(([key, label]) => <label key={key}>
            <input type="checkbox" checked={overlays[key]}
              onChange={event => onOverlays({ ...overlays, [key]: event.target.checked })} />
            {label}
          </label>)}
        </SettingsDropdown>
      </div>
    </div>}
    <div className="mbot-view">
      <div className="mbot-views">
        {visible && mode !== '3D' && <SimulationView key={environment.id} {...scene}
          onPlace={fullscreen ? undefined : onPlace} zoom={zoom} onZoom={setZoom} pan={pan} onPan={setPan} />}
        {threeLoaded && <div className="mbot-three" hidden={mode === '2D'}>
          <Suspense fallback={<p>3D-Ansicht wird geladen …</p>}>
            <ThreeSimulationView {...scene} visible={visible && mode !== '2D'}
              cameraSlot={fullscreen ? null : cameraSlot} onFallback={() => setMode('2D')} />
          </Suspense>
        </div>}
      </div>
      {!fullscreen && overlays.frameRate && <span className="mbot-frame-rate" title="Bildrate der laufenden Simulation">
        {frameRate ?? '–'} FPS
      </span>}
    </div>
    <Readings snapshot={snapshot} programming={programming} feedback={feedback} />
  </div>;
}
