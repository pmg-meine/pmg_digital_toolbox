import { lazy, Suspense, useContext, useEffect, useState } from 'react';
import { Icon, VisibilityMenu, type Selection } from './Controls';
import { WindowMode } from './OutputWindow';
import { environments } from './environments';
import type { Pose } from './simulation';
import type { ProgramFeedback } from './program';
import { FloatingOutput, Readings } from './Readings';
import { SimulationView, maxZoom, minZoom } from './SimulationView';
import { ViewControls, type Layers, type ViewName } from './ViewControls';
import type { VisualizationProps } from './viewTypes';

const ThreeSimulationView = lazy(() => import('./three/ThreeSimulationView'));

interface OutputProps extends Omit<VisualizationProps, 'overlays'> {
  visible: boolean;
  programming: boolean;
  cyberPi?: (node: HTMLSpanElement | null) => void;
  feedback: ProgramFeedback;
  onScenarioChange: (index: number) => void;
  onPlace?: (pose: Pose) => boolean;
  frameRate: number | null;
  overlays: Record<ViewName, Layers>;
  onOverlays: (options: OutputProps['overlays']) => void;
}

export function Output({ visible, programming, cyberPi, feedback, frameRate, overlays, onOverlays,
  onScenarioChange, onPlace, environment, snapshot, path }: OutputProps) {
  const [mode, setMode] = useState<Selection<ViewName>>('2D');
  const [threeLoaded, setThreeLoaded] = useState(false);
  const windowMode = useContext(WindowMode);
  const fullscreen = windowMode === 'fullscreen';
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const scene = { environment, snapshot, path };

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  useEffect(resetView, [environment]);

  function selectMode(next: Selection<ViewName>) {
    if (next !== '2D') setThreeLoaded(true);
    setMode(next);
  }

  function settings(view: ViewName) {
    return {
      overlays: overlays[view],
      onOverlays: (next: Layers) => onOverlays({ ...overlays, [view]: next }),
      frameRate,
    };
  }

  return <div className="mbot-output">
    {fullscreen && visible && cyberPi && <span className="mbot-cyber-slot" ref={cyberPi} />}
    {!fullscreen && <div className="mbot-pane-header">
      <label className="mbot-scenario"><span>Szenario</span>
        <select aria-label="Szenario" value={environments.indexOf(environment)}
          onChange={event => onScenarioChange(Number(event.target.value))}>
          {environments.map((item, index) => <option value={index} key={item.id}>{item.title}</option>)}
        </select>
      </label>
      {visible && cyberPi && <span className="mbot-cyber-slot" ref={cyberPi} />}
      <VisibilityMenu title="Ansicht" icon="views" caption={mode === 'both' ? '2D + 3D' : mode}
        options={['2D', '3D']} value={mode} onChange={selectMode} />
    </div>}
    <div className="mbot-view">
      <div className="mbot-views">
        {visible && mode !== '3D' && <div className="mbot-top-view" role="group" aria-label="2D-Ansicht">
          <SimulationView key={environment.id} {...scene} overlays={overlays['2D']}
            onPlace={onPlace} zoom={zoom} onZoom={setZoom} pan={pan} onPan={setPan} />
          {!fullscreen && <ViewControls view="2D" {...settings('2D')}
            atMinimum={zoom <= minZoom} atMaximum={zoom >= maxZoom}
            zoomOut={() => setZoom(Math.max(minZoom, zoom - .25))}
            zoomIn={() => setZoom(Math.min(maxZoom, zoom + .25))}
            camera={close => <button onClick={() => { resetView(); close(); }}>
              <Icon name="fit" /> Kamera zurücksetzen
            </button>} />}
        </div>}
        {threeLoaded && <div className="mbot-three" role="group" aria-label="3D-Ansicht" hidden={mode === '2D'}>
          <Suspense fallback={<p>3D-Ansicht wird geladen …</p>}>
            <ThreeSimulationView {...scene} {...settings('3D')} visible={visible && mode !== '2D'}
              fullscreen={fullscreen} onFallback={() => setMode('2D')} />
          </Suspense>
        </div>}
      </div>
    </div>
    <Readings snapshot={snapshot} programming={programming} feedback={feedback} />
    <FloatingOutput feedback={feedback} />
  </div>;
}
