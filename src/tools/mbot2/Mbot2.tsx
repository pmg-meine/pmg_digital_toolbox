import { useCallback, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { controllers, Simulation, type Pose, type RobotAPI } from './simulation';
import { environments } from './environments';
import { Icon, ToolDialog } from './Controls';
import { Workspace } from './Workspace';
import { Output } from './Output';
import { defaultLayers } from './ViewControls';
import { SimulationRuntime, simulationStep } from './runtime';
import type { ProgrammingHandle } from './blockly/BlocklyWorkspace';
import type { ProgramFeedback } from './blockly/program';
import './mbot2.css';

const BlocklyWorkspace = lazy(() => import('./blockly/BlocklyWorkspace'));

const statusLabels = {
  idle: 'Bereit', running: 'Läuft', paused: 'Pausiert',
  finished: 'Beendet', stopped: 'Gestoppt', error: 'Fehler',
};

export default function Mbot2() {
  const [scenario, setScenario] = useState(0);
  const [controller, setController] = useState('blockly');
  const [running, setRunning] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [blocklyReady, setBlocklyReady] = useState(false);
  const programming = useRef<ProgrammingHandle>(null);
  const [feedback, setFeedback] = useState<ProgramFeedback>({ status: 'idle', message: '', block: null });
  const feedbackRef = useRef(feedback);
  const onFeedback = useCallback((next: ProgramFeedback) => {
    const previous = feedbackRef.current;
    feedbackRef.current = next;
    if (previous.status !== next.status || previous.message !== next.message || previous.block !== next.block ||
        previous.output !== next.output) {
      setFeedback(next);
    }
  }, []);
  const isBlockly = controller === 'blockly';
  const programLocked = feedback.status === 'running' || feedback.status === 'paused';
  const [overlays, setOverlays] = useState({
    '2D': defaultLayers, '3D': defaultLayers,
  });
  const measureFrameRate = overlays['2D'].frameRate || overlays['3D'].frameRate;
  const [frameRate, setFrameRate] = useState<number | null>(null);
  const [runtime, setRuntime] = useState(() => new SimulationRuntime(new Simulation(environments[0])));
  const [snapshot, setSnapshot] = useState(() => runtime.simulation.snapshot());

  const paused = isBlockly ? feedback.status === 'paused' : !running && !stopped && snapshot.time > 0;

  function placeRobot(pose: Pose) {
    if (running || paused || !runtime.placeRobot(pose)) return false;
    setSnapshot(runtime.simulation.snapshot());
    return true;
  }

  function reset(index = scenario) {
    programming.current?.stop(runtime.simulation);
    onFeedback({ status: 'idle', message: '', block: null });
    const nextRuntime = new SimulationRuntime(new Simulation(environments[index]));
    setRuntime(nextRuntime);
    setStopped(false);
    setRunning(false);
    setSnapshot(nextRuntime.simulation.snapshot());
  }

  useEffect(() => {
    if (!running) return;
    const command = isBlockly ? (api: RobotAPI) => programming.current?.tick(api) : controllers[controller];
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const elapsed = (now - last) / 1000;
      last = now;
      if (!runtime.advance(elapsed, command, () =>
        !isBlockly || feedbackRef.current.status === 'running')) {
        if (isBlockly && feedbackRef.current.status === 'running') {
          programming.current?.stop(runtime.simulation);
          onFeedback({ ...feedbackRef.current, message: 'Programm wegen Kollision gestoppt.' });
        }
        if (!isBlockly) setStopped(true);
        window.clearInterval(timer);
        setSnapshot(runtime.simulation.snapshot());
        setRunning(false);
      }
    }, simulationStep * 1000);
    return () => window.clearInterval(timer);
  }, [running, runtime, controller, isBlockly]);

  useEffect(() => {
    setFrameRate(null);
    if (!running) return;

    let sampleStart: number | undefined;
    let frameCount = 0;
    function renderFrame(timestamp: number) {
      setSnapshot(runtime.simulation.snapshot());
      if (measureFrameRate) {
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
  }, [running, runtime, measureFrameRate]);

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
      return;
    }
    if (isBlockly) {
      if (paused) programming.current?.resume();
      else if (!programming.current?.start()) return;
    }
    runtime.simulation.clearCollision();
    setSnapshot(runtime.simulation.snapshot());
    setStopped(false);
    setRunning(true);
  }

  function stop() {
    setRunning(false);
    setStopped(true);
    programming.current?.stop(runtime.simulation);
    runtime.simulation.stop();
    setSnapshot(runtime.simulation.snapshot());
  }

  function runStatus() {
    if (isBlockly) return feedback.status;
    if (running) return 'running';
    if (stopped) return 'stopped';
    return paused ? 'paused' : 'idle';
  }

  const status = runStatus();
  const error = status === 'error';
  const toolbar = <>
    <div className="mbot-selectors">
      <label>Steuerung
        <select value={controller} onChange={event => {
          setController(event.target.value);
          reset();
        }}>
          <option value="blockly">Blockly</option>
          <option value="demo">Bewegungsdemo</option>
          <option value="obstacle">Hindernisstopp</option>
          <option value="line">Linie folgen</option>
        </select>
      </label>
    </div>
    <div className="mbot-run">
      <button className="primary-button" disabled={isBlockly && !blocklyReady} onClick={toggleRunning}>
        <Icon name={running ? 'pause' : 'play'} />{running ? 'Pause' : paused ? 'Fortsetzen' : 'Start'}
      </button>
      <button className="mbot-stop" onClick={stop}><Icon name="stop" />Stopp</button>
      <button aria-label="Zurücksetzen" title="Simulation zurücksetzen" onClick={() => reset()}>
        <Icon name="reset" /><span>Zurücksetzen</span>
      </button>
      <div className="mbot-state" data-running={running}>
        {error ? <ToolDialog title="Fehler anzeigen" className="mbot-error" trigger="! Fehler">
          <p role="alert">{feedback.message}</p>
        </ToolDialog> : <strong role="status">{snapshot.collision ? 'Kollision' : statusLabels[status]}</strong>}
        <span>{snapshot.time.toFixed(1)} s</span>
      </div>
    </div>
  </>;

  return <div className="mbot">
    <Workspace toolbar={toolbar} programming={isBlockly}
      editor={<Suspense fallback={<p>Blockly wird geladen …</p>}>
        <BlocklyWorkspace ref={programming} onReady={setBlocklyReady} onFeedback={onFeedback}
          activeBlock={feedback.block} locked={programLocked} />
      </Suspense>}
      output={visible => <Output visible={visible} programming={isBlockly}
        feedback={feedback} environment={environments[scenario]}
        onScenarioChange={index => {
          setScenario(index);
          reset(index);
        }}
        onPlace={running || paused ? undefined : placeRobot}
        snapshot={snapshot} path={runtime.trajectory} overlays={overlays} onOverlays={setOverlays}
        frameRate={running ? frameRate : null} />}
    />
  </div>;
}
