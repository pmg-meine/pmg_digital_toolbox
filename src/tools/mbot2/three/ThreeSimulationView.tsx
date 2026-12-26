import { useEffect, useRef, useState } from 'react';
import type { VisualizationProps } from '../viewTypes';
import { createSimulationScene, type CameraPreset } from './scene';

export default function ThreeSimulationView(props: VisualizationProps & { onFallback: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const scene = useRef<ReturnType<typeof createSimulationScene> | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('overview');
  const [failed, setFailed] = useState(false);
  latest.current = props;

  useEffect(() => {
    if (!container.current) return;
    let frame = 0;
    let instance: ReturnType<typeof createSimulationScene>;
    try {
      instance = createSimulationScene(container.current, latest.current);
    } catch {
      setFailed(true);
      return;
    }
    scene.current = instance;
    setPreset('overview');
    function draw() {
      instance.render(latest.current);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    const canvas = container.current.querySelector('canvas');
    let disposed = false;
    function dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      canvas?.removeEventListener('webglcontextlost', contextLost);
      instance.dispose();
      scene.current = null;
    }
    function contextLost() {
      dispose();
      setFailed(true);
    }
    canvas?.addEventListener('webglcontextlost', contextLost);
    return dispose;
  }, [props.environment]);

  function selectCamera(next: CameraPreset) {
    setPreset(next);
    scene.current?.setCamera(next, latest.current.snapshot);
  }

  if (failed) return <div className="mbot-3d-error" role="alert">
    <p>Die 3D-Ansicht konnte nicht gestartet werden. WebGL ist möglicherweise nicht verfügbar.</p>
    <button className="secondary-button" onClick={props.onFallback}>Zur 2D-Ansicht</button>
  </div>;

  return <>
    <div ref={container} className="mbot-three-map" style={{ aspectRatio: `${props.environment.width} / ${props.environment.height}` }} />
    <div className="mbot-camera-controls">
      <label>Kamera <select value={preset} onChange={event => selectCamera(event.target.value as CameraPreset)}>
        <option value="overview">Übersicht</option>
        <option value="top">Draufsicht</option>
        <option value="follow">Roboter folgen</option>
      </select></label>
      <button className="secondary-button" onClick={() => selectCamera(preset)}>Kamera zurücksetzen</button>
    </div>
  </>;
}
