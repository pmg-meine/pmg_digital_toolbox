import { useCallback, lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { controllers, robotModel, Simulation } from './simulation';
import { environments } from './environments';
import { SimulationView } from './SimulationView';
import { SimulationRuntime, simulationStep } from './runtime';
import type { ProgrammingHandle } from './blockly/BlocklyWorkspace';
import type { ProgramFeedback } from './blockly/program';
import './mbot2.css';

const BlocklyWorkspace = lazy(() => import('./blockly/BlocklyWorkspace'));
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

export default function Mbot2() {
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [scenario, setScenario] = useState(0);
  const [controller, setController] = useState('manual');
  const [running, setRunning] = useState(false);
  const [programWidth, setProgramWidth] = useState(50);
  const [blocklyLoaded, setBlocklyLoaded] = useState(false);
  const [blocklyReady, setBlocklyReady] = useState(false);
  const programming = useRef<ProgrammingHandle>(null);
  const [feedback, setFeedback] = useState<ProgramFeedback>({ status: 'idle', message: '', block: null });
  const feedbackRef = useRef(feedback);
  const onFeedback = useCallback((next: ProgramFeedback) => {
    const previous = feedbackRef.current;
    feedbackRef.current = next;
    if (previous.status !== next.status || previous.message !== next.message || previous.block !== next.block) setFeedback(next);
  }, []);
  const isBlockly = controller === 'blockly';
  const programLocked = feedback.status === 'running' || feedback.status === 'paused';
  const [left, setLeft] = useState(50);
  const [right, setRight] = useState(50);
  const [overlays, setOverlays] = useState({
    grid: true, zones: true, rays: false, trajectory: false, footprint: false, sensors: true, frameRate: false,
  });
  const [frameRate, setFrameRate] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [runtime, setRuntime] = useState(() => new SimulationRuntime(new Simulation(environments[0])));
  const [snapshot, setSnapshot] = useState(() => runtime.simulation.snapshot());
  const command = useRef(controllers.demo);

  useEffect(() => {
    command.current = controller === 'blockly' ? api => programming.current?.tick(api)
      : controller === 'manual' ? api => api.setMotorSpeeds(left, right) : controllers[controller];
  }, [controller, left, right]);

  function reset(index = scenario) {
    programming.current?.stop(runtime.simulation);
    onFeedback({ status: 'idle', message: '', block: null });
    const nextRuntime = new SimulationRuntime(new Simulation(environments[index]));
    setRuntime(nextRuntime);
    setRunning(false);
    setSnapshot(nextRuntime.simulation.snapshot());
  }

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const elapsed = (now - last) / 1000;
      last = now;
      if (!runtime.advance(elapsed, command.current, () =>
        !isBlockly || feedbackRef.current.status === 'running')) {
        if (isBlockly && feedbackRef.current.status === 'running') {
          programming.current?.stop(runtime.simulation);
          onFeedback({ status: 'stopped', message: 'Programm wegen Kollision gestoppt.', block: null });
        }
        window.clearInterval(timer);
        setSnapshot(runtime.simulation.snapshot());
        setRunning(false);
      }
    }, simulationStep * 1000);
    return () => window.clearInterval(timer);
  }, [running, runtime, isBlockly]);

  useEffect(() => {
    setFrameRate(null);
    if (!running) return;

    let sampleStart: number | undefined;
    let frameCount = 0;
    function renderFrame(timestamp: number) {
      setSnapshot(runtime.simulation.snapshot());
      if (overlays.frameRate) {
        if (sampleStart === undefined) {
          sampleStart = timestamp;
        } else {
          frameCount++;
          const elapsed = timestamp - sampleStart;
          if (elapsed >= 500) {
            setFrameRate(Math.round(frameCount * 1000 / elapsed));
            sampleStart = timestamp;
            frameCount = 0;
          }
        }
      }
      frame = requestAnimationFrame(renderFrame);
    }
    let frame = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(frame);
  }, [running, runtime, overlays.frameRate]);

  useEffect(() => {
    function pauseWhenHidden() {
      if (document.hidden) {
        if (isBlockly) programming.current?.pause();
        else runtime.simulation.stop();
        setRunning(false);
        setSnapshot(runtime.simulation.snapshot());
      }
    }
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => document.removeEventListener('visibilitychange', pauseWhenHidden);
  }, [runtime, isBlockly]);

  function toggleRunning() {
    if (running) {
      if (isBlockly) programming.current?.pause();
      setRunning(false);
      setSnapshot(runtime.simulation.snapshot());
    } else if (isBlockly) {
      if (feedbackRef.current.status === 'paused') {
        programming.current?.resume();
        setRunning(true);
      } else {
        setRunning(programming.current?.start() ?? false);
      }
    } else {
      setRunning(true);
    }
  }

  const selectors = <>
    <label>Szenario <select value={scenario} onChange={event => {
      const index = Number(event.target.value);
      setScenario(index);
      reset(index);
      resetView();
    }}>
      {environments.map((environment, index) => <option value={index} key={environment.id}>{environment.title}</option>)}
    </select></label>
    <label>Steuerung <select value={controller} onChange={event => {
      setController(event.target.value);
      if (event.target.value === 'blockly') setBlocklyLoaded(true);
      reset();
    }}>
      <option value="manual">Manuell</option>
      <option value="blockly">Blockly</option>
      <option value="demo">Bewegung demonstrieren</option>
      <option value="obstacle">Vor Hindernis anhalten</option>
      <option value="line">Linie folgen</option>
    </select></label>
  </>;
  const buttons = (
    <div className="mbot-buttons">
      <button className="primary-button" disabled={isBlockly && !blocklyReady} onClick={toggleRunning}>{running ? 'Pause' : (isBlockly ? feedback.status === 'paused' : snapshot.time > 0) ? 'Fortsetzen' : 'Start'}</button>
      <button className="secondary-button" onClick={() => {
        setRunning(false);
        programming.current?.stop(runtime.simulation);
        runtime.simulation.stop();
        setSnapshot(runtime.simulation.snapshot());
      }}>Stopp</button>
      <button className="secondary-button" onClick={() => reset()}>Zurücksetzen</button>
    </div>
  );

  return <div className="mbot sim-content">
    <p className="mbot-intro">Steuere den virtuellen mBot2 und beobachte Motoren und Sensoren. Die Werte sind idealisiert und noch nicht am echten Roboter überprüft.</p>
    {isBlockly && <div className="mbot-program-runbar">{selectors}{buttons}
      <label className="mbot-program-width">Programmierfläche
        <input aria-label="Breite der Programmierfläche" type="range" min="40" max="65" value={programWidth}
          onChange={event => setProgramWidth(Number(event.target.value))} />
      </label>
    </div>}
    <div className={isBlockly ? 'mbot-layout mbot-blockly-layout' : 'mbot-layout'}
      style={isBlockly ? { '--program-width': programWidth + 'fr', '--view-width': (100 - programWidth) + 'fr' } as CSSProperties : undefined}>
      {blocklyLoaded && <div className="mbot-program-column" hidden={!isBlockly}>
        <Suspense fallback={<p>Blockly wird geladen …</p>}>
          <BlocklyWorkspace ref={programming} onReady={setBlocklyReady} onFeedback={onFeedback} activeBlock={feedback.block} locked={programLocked} />
        </Suspense>
      </div>}
      <div>
        <div className="mbot-mode">
          <label>Ansicht <select value={viewMode} onChange={event => setViewMode(event.target.value as '2d' | '3d')}>
            <option value="2d">2D</option>
            <option value="3d">3D</option>
          </select></label>
        </div>
        <div className="mbot-view">
          {viewMode === '2d' ? <SimulationView environment={environments[scenario]} snapshot={snapshot}
            path={runtime.trajectory} overlays={overlays}
            zoom={zoom} onZoom={setZoom} pan={pan} onPan={setPan} /> :
            <Suspense fallback={<p className="mbot-3d-error">3D-Ansicht wird geladen …</p>}>
              <ThreeSimulationView environment={environments[scenario]} snapshot={snapshot}
                path={runtime.trajectory} overlays={overlays} onFallback={() => setViewMode('2d')} />
            </Suspense>}
          {overlays.frameRate && <span className="mbot-frame-rate" title="Bildrate der laufenden Simulation">
            {running ? frameRate ?? '–' : '–'} FPS
          </span>}
        </div>
        <div className="mbot-options">
          {overlayOptions.map(([key, label]) => <label key={key}>
            <input type="checkbox" checked={overlays[key]}
              onChange={event => setOverlays({ ...overlays, [key]: event.target.checked })} />
            {label}
          </label>)}
          {viewMode === '2d' && <><label>Zoom <input type="range" min="1" max="4" step="0.1" value={zoom}
            onChange={event => setZoom(Number(event.target.value))} /></label>
          <button className="secondary-button" onClick={resetView}>Ansicht zurücksetzen</button></>}
        </div>
        <p>{viewMode === '2d'
          ? 'Ansicht mit Maus, Finger oder Pfeiltasten verschieben. Gelber Pfeil: Fahrtrichtung.'
          : 'Ziehen zum Drehen, Mausrad oder zwei Finger zum Zoomen. Rechts ziehen oder mit zwei Fingern verschieben.'}</p>
      </div>
      <div className="mbot-controls">
        {!isBlockly && selectors}
        {controller === 'manual' && <>
          <label>Motor links: {left} U/min
            <input type="range" min={-robotModel.maxRpm} max={robotModel.maxRpm}
              value={left} onChange={event => setLeft(Number(event.target.value))} />
          </label>
          <label>Motor rechts: {right} U/min
            <input type="range" min={-robotModel.maxRpm} max={robotModel.maxRpm}
              value={right} onChange={event => setRight(Number(event.target.value))} />
          </label>
        </>}
        {!isBlockly && buttons}
        {isBlockly && <div className="mbot-program-console" role="status">
          <h3>Programmausgabe</h3>
          <p>{feedback.message || 'Bereit'}</p>
        </div>}
        <h3>Messwerte</h3>
        <dl>
          <dt>Zeit</dt><dd>{snapshot.time.toFixed(1)} s</dd>
          <dt>Motoren links / rechts</dt><dd>{snapshot.left.toFixed(0)} / {snapshot.right.toFixed(0)} U/min</dd>
          <dt>Encoder links / rechts</dt><dd>{snapshot.leftEncoder.toFixed(0)}° / {snapshot.rightEncoder.toFixed(0)}°</dd>
          <dt>Ultraschall</dt><dd>{snapshot.distance.toFixed(1)} cm</dd>
          <dt>Richtung</dt><dd>{(snapshot.heading * 180 / Math.PI).toFixed(0)}°</dd>
          <dt>Gyroskop</dt><dd>{snapshot.gyro.toFixed(0)}°</dd>
          <dt>Kollision</dt><dd>{snapshot.collision ? 'Ja' : 'Nein'}</dd>
          <dt>Mission</dt><dd>{snapshot.mission}</dd>
        </dl>
        <h3>Bodensensoren (links → rechts)</h3>
        <ol className="mbot-sensors">
          {snapshot.sensors.map((sensor, index) => <li key={index}>
            <span className="mbot-swatch" style={{ backgroundColor: `rgb(${sensor.rgb.join(',')})` }} />
            <span>{['L2', 'L1', 'R1', 'R2'][index]} · {sensor.color} · RGB {sensor.rgb.join('/')} · Helligkeit {sensor.brightness}{sensor.line && ' · Linie'}</span>
          </li>)}
        </ol>
      </div>
    </div>
    <p><strong>Arbeitsauftrag:</strong> Wähle das Hindernis und vergleiche die manuelle Fahrt mit dem Beispielprogramm. Wie verändert sich der Ultraschallwert?</p>
  </div>;
}
