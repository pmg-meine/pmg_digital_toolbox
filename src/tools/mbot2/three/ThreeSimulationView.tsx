import { useEffect, useRef, useState } from 'react';
import { Icon, ToolDialog } from '../Controls';
import type { VisualizationProps } from '../viewTypes';
import { createSimulationScene, type CameraPreset } from './scene';

export default function ThreeSimulationView(props: VisualizationProps & { visible: boolean; onFallback: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const scene = useRef<ReturnType<typeof createSimulationScene> | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('overview');
  const [failed, setFailed] = useState(false);
  latest.current = props;

  useEffect(() => {
    if (!container.current) return;
    let instance: ReturnType<typeof createSimulationScene>;
    try {
      instance = createSimulationScene(container.current, latest.current);
    } catch {
      setFailed(true);
      return;
    }
    scene.current = instance;
    setPreset('overview');
    const canvas = container.current.querySelector('canvas');
    let disposed = false;
    function dispose() {
      if (disposed) return;
      disposed = true;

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

  useEffect(() => {
    if (!props.visible || failed) return;
    function draw() {
      if (!scene.current) return;
      scene.current.render(latest.current);
      frame = requestAnimationFrame(draw);
    }
    let frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [props.visible, props.environment, failed]);

  function selectCamera(next: CameraPreset) {
    setPreset(next);
    scene.current?.setCamera(next, latest.current.snapshot);
  }

  if (failed) return <div className="mbot-3d-error" role="alert">
    <p>Die 3D-Ansicht konnte nicht gestartet werden. WebGL ist möglicherweise nicht verfügbar.</p>
    <button className="secondary-button" onClick={props.onFallback}>Zur 2D-Ansicht</button>
  </div>;

  return <>
    <div ref={container} className="mbot-three-map" />
    <ToolDialog title="Kamera" className="mbot-camera" trigger={<Icon name="camera" />}>
      <label>Perspektive
        <select value={preset} onChange={event => selectCamera(event.target.value as CameraPreset)}>
          <option value="overview">Übersicht</option>
          <option value="top">Draufsicht</option>
          <option value="follow">Roboter folgen</option>
        </select>
      </label>
      <button className="secondary-button" onClick={() => selectCamera(preset)}>Kamera zurücksetzen</button>
    </ToolDialog>
  </>;
}
