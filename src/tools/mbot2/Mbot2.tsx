import { useCallback, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { controllers, robotModel, Simulation } from './simulation';
import { environments } from './environments';
import { Icon, ToolDialog } from './Controls';
import { Workspace } from './Workspace';
import { Output } from './Output';
import { SimulationRuntime, simulationStep } from './runtime';
import type { ProgrammingHandle } from './blockly/BlocklyWorkspace';
import type { ProgramFeedback } from './blockly/program';
import './mbot2.css';

const BlocklyWorkspace = lazy(() => import('./blockly/BlocklyWorkspace'));

function Motor({ side, value, onChange }: {
  side: string;
  value: number;
  onChange: (rpm: number) => void;
}) {
  return <label>Motor {side}
    <input type="range" min={-robotModel.maxRpm} max={robotModel.maxRpm}
      value={value} onChange={event => onChange(Number(event.target.value))} />
    <span>{value} U/min</span>
  </label>;
}

const statusLabels = {
  idle: 'Bereit', running: 'Läuft', paused: 'Pausiert',
  finished: 'Beendet', stopped: 'Gestoppt', error: 'Fehler',
};

export default function Mbot2() {
  const [scenario, setScenario] = useState(0);
  const [controller, setController] = useState('manual');
  const [running, setRunning] = useState(false);
  const [stopped, setStopped] = useState(false);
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
    setStopped(false);
    setRunning(false);
    setSnapshot(nextRuntime.simulation.snapshot());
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
      setStopped(false);
      setRunning(true);
    }
  }

  function stop() {
    setRunning(false);
    setStopped(true);
    programming.current?.stop(runtime.simulation);
    runtime.simulation.stop();
    setSnapshot(runtime.simulation.snapshot());
  }

  const paused = isBlockly ? feedback.status === 'paused' : !running && !stopped && snapshot.time > 0;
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
      <label>Szenario
        <select value={scenario} onChange={event => {
          const index = Number(event.target.value);
          setScenario(index);
          reset(index);
        }}>
          {environments.map((environment, index) =>
            <option value={index} key={environment.id}>{environment.title}</option>)}
        </select>
      </label>
      <label>Steuerung
        <select value={controller} onChange={event => {
          setController(event.target.value);
          if (event.target.value === 'blockly') setBlocklyLoaded(true);
          reset();
        }}>
          <option value="manual">Manuell</option>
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
      editor={blocklyLoaded && <Suspense fallback={<p>Blockly wird geladen …</p>}>
        <BlocklyWorkspace ref={programming} onReady={setBlocklyReady} onFeedback={onFeedback}
          activeBlock={feedback.block} locked={programLocked} />
      </Suspense>}
      output={visible => <Output visible={visible} programming={isBlockly}
        message={feedback.message} error={error} environment={environments[scenario]}
        snapshot={snapshot} path={runtime.trajectory} overlays={overlays} onOverlays={setOverlays}
        frameRate={running ? frameRate : null}
        motorControls={controller === 'manual' && <div className="mbot-motors">
          <Motor side="links" value={left} onChange={setLeft} />
          <Motor side="rechts" value={right} onChange={setRight} />
        </div>} />}
    />
  </div>;
}
