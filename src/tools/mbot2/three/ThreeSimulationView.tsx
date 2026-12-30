import { useEffect, useRef, useState } from 'react';
import { Icon } from '../Controls';
import { ViewControls, type ViewSettings } from '../ViewControls';
import type { VisualizationProps } from '../viewTypes';
import { createSimulationScene, type CameraPreset } from './scene';

type ThreeViewProps = VisualizationProps & ViewSettings & {
  visible: boolean;
  fullscreen: boolean;
  onFallback: () => void;
};

const presets = [
  ['overview', 'Übersicht'],
  ['top', 'Draufsicht'],
  ['follow', 'Roboter folgen'],
] as const;

export default function ThreeSimulationView(props: ThreeViewProps) {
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
    {!props.fullscreen && <button className="secondary-button" onClick={props.onFallback}>Zur 2D-Ansicht</button>}
  </div>;

  return <>
    <div ref={container} className="mbot-three-map" />
    {props.visible && !props.fullscreen && <ViewControls view="3D" overlays={props.overlays}
      onOverlays={props.onOverlays} frameRate={props.frameRate}
      zoomIn={() => scene.current?.zoom(.8)} zoomOut={() => scene.current?.zoom(1.25)}
      camera={close => <>
        {presets.map(([value, name]) => <button key={value} aria-pressed={preset === value}
          onClick={() => { selectCamera(value); close(); }}>
          {name}
          {preset === value && <span aria-hidden="true">✓</span>}
        </button>)}
        <button onClick={() => { selectCamera(preset); close(); }}>
          <Icon name="reset" /> Kamera zurücksetzen
        </button>
      </>} />}
  </>;
}
