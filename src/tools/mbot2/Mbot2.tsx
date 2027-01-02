import { useCallback, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { controllers, Simulation, type Pose } from './simulation';
import { environments } from './environments';
import { Icon, ToolDialog } from './Controls';
import { Workspace } from './Workspace';
import { Output } from './Output';
import { defaultLayers } from './ViewControls';
import { SimulationRuntime, simulationStep } from './runtime';
import type { ProgrammingHandle } from './blockly/BlocklyWorkspace';
import { idleFeedback, type ProgramFeedback } from './program';
import { PythonProgram } from './python/PythonProgram';
import { pythonExamples } from './python/examples';
import { emptyPanel } from './python/bridge';
import './mbot2.css';
import { HardwareSession } from './hardware/HardwareSession';
import { Hardware } from './hardware/context';
import { HardwareControls } from './hardware/HardwareControls';

const PythonEditor = lazy(() => import('./python/PythonEditor'));

const BlocklyWorkspace = lazy(() => import('./blockly/BlocklyWorkspace'));

const statusLabels = {
  idle: 'Bereit', running: 'Läuft', paused: 'Pausiert',
  finished: 'Beendet', stopped: 'Gestoppt', error: 'Fehler',
};

export default function Mbot2() {
  const [hardware] = useState(() => new HardwareSession());
  useEffect(() => {
    window.addEventListener('pagehide', hardware.disconnect);
    return () => {
      window.removeEventListener('pagehide', hardware.disconnect);
      hardware.disconnect();
    };
  }, [hardware]);
  const [scenario, setScenario] = useState(0);
  const [controller, setController] = useState('blockly');
  const [running, setRunning] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [blocklyReady, setBlocklyReady] = useState(false);
  const programming = useRef<ProgrammingHandle>(null);
  const [feedback, setFeedback] = useState<ProgramFeedback>(idleFeedback);
  const feedbackRef = useRef(feedback);
  const onFeedback = useCallback((next: ProgramFeedback) => {
    feedbackRef.current = next;
    hardware.output.recordSimulation(next.outputCount ?? 0, next.output?.length ?? 0);
    setFeedback(next);
  }, [hardware]);
  const isBlockly = controller === 'blockly';
  const isPython = controller === 'python';
  const isProgram = isBlockly || isPython;
  const [panel, setPanel] = useState(emptyPanel);
  const [python] = useState(() => new PythonProgram(onFeedback, setPanel));
  const [draft, setDraft] = useState<string | null>(null);
  const source = draft ?? pythonExamples.movement.source;

  const programLocked = feedback.status === 'running' || feedback.status === 'paused';
  const [overlays, setOverlays] = useState({
    '2D': defaultLayers, '3D': defaultLayers,
  });
  const measureFrameRate = overlays['2D'].frameRate || overlays['3D'].frameRate;
  const [frameRate, setFrameRate] = useState<number | null>(null);
  const [runtime, setRuntime] = useState(() => new SimulationRuntime(new Simulation(environments[0])));
  const [snapshot, setSnapshot] = useState(() => runtime.simulation.snapshot());

  useEffect(() => () => {
    python.dispose();
    runtime.simulation.stop();
  }, [python, runtime]);

  const paused = isProgram ? feedback.status === 'paused' : !running && !stopped && snapshot.time > 0;

  function placeRobot(pose: Pose) {
    if (running || paused || !runtime.placeRobot(pose)) return false;
    setSnapshot(runtime.simulation.snapshot());
    return true;
  }

  function stopProgram() {
    if (isProgram) python.stop(runtime.simulation);
  }

  function reset(index = scenario) {
    stopProgram();
    setPanel(emptyPanel);
    onFeedback(idleFeedback);
    const nextRuntime = new SimulationRuntime(new Simulation(environments[index]));
    setRuntime(nextRuntime);
    setStopped(false);
    setRunning(false);
    setSnapshot(nextRuntime.simulation.snapshot());
  }

  useEffect(() => {
    if (!running) return;
    const command = isProgram ? python.tick : controllers[controller];
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      let elapsed = (now - last) / 1000;
      // The worker needs fresh sensor data after every physics step. Never
      // advance with stale commands or catch up on time spent loading Wasm.
      if (isProgram) {
        if (!python.ready || elapsed < simulationStep) return;
        elapsed = simulationStep;
        last = Math.max(last + simulationStep * 1000, now - simulationStep * 1000);
      } else last = now;
      const active = runtime.advance(elapsed, command, () =>
        !isProgram || feedbackRef.current.status === 'running');
      if (active) {
        if (isProgram) python.request(runtime.simulation);
        return;
      }
      if (isProgram && feedbackRef.current.status === 'running') {
        stopProgram();
        onFeedback({ ...feedbackRef.current, message: 'Programm wegen Kollision gestoppt.' });
      }
      if (!isProgram) setStopped(true);
      window.clearInterval(timer);
      setSnapshot(runtime.simulation.snapshot());
      setRunning(false);
    }, simulationStep * (isProgram ? 500 : 1000));
    return () => window.clearInterval(timer);
  }, [running, runtime, controller, isProgram, python, onFeedback]);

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
        if (isProgram) python.pause();
        else runtime.simulation.stop();
        setRunning(false);
        setSnapshot(runtime.simulation.snapshot());
      }
    }
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => document.removeEventListener('visibilitychange', pauseWhenHidden);
  }, [runtime, isProgram, python]);

  function toggleRunning() {
    if (running) {
      if (isProgram) python.pause();
      setRunning(false);
      setSnapshot(runtime.simulation.snapshot());
      return;
    }
    if (isProgram) {
      if (paused) python.resume();
      else {
        const code = isBlockly ? programming.current?.prepareRun() : source;
        if (code === undefined) return;
        python.start(code, runtime.simulation, true);
      }
    }
    runtime.simulation.clearCollision();
    setSnapshot(runtime.simulation.snapshot());
    setStopped(false);
    setRunning(true);
  }

  function stop() {
    setRunning(false);
    setStopped(true);
    stopProgram();
    runtime.simulation.stop();
    setSnapshot(runtime.simulation.snapshot());
  }

  function runStatus() {
    if (isProgram) return feedback.status;
    if (running) return 'running';
    if (stopped) return 'stopped';
    return paused ? 'paused' : 'idle';
  }

  function switchController(next: string) {
    if (isProgram && (next === 'python' || next === 'blockly')) {
      stop();
      onFeedback(idleFeedback);
    } else reset();
    setController(next);
    if (next === 'python' && draft === null) setDraft(source);
  }

  function openPython(code: string) {
    if (draft && draft !== pythonExamples.movement.source && draft !== code &&
        !window.confirm('Den aktuellen Text im MicroPython-Editor ersetzen?')) return false;
    switchController('python');
    setDraft(code);
    return true;
  }

  const changeSource = useCallback((value: string) => {
    if (feedbackRef.current.status === 'error') onFeedback(idleFeedback);
    setDraft(value);
  }, [onFeedback]);

  const status = runStatus();
  const waiting = isProgram && status === 'running' && feedback.waiting;
  const error = status === 'error';
  const runAction = running ? 'Simulation pausieren' : paused ? 'Simulation fortsetzen' : 'Simulation starten';
  const toolbar = <>
    <div className="mbot-selectors">
      <label>Steuerung
        <select value={controller} onChange={event => switchController(event.target.value)}>
          <option value="blockly">Blockly</option>
          <option value="python">MicroPython</option>
          <option value="demo">Bewegungsdemo</option>
          <option value="obstacle">Hindernisstopp</option>
          <option value="line">Linie folgen</option>
        </select>
      </label>
    </div>
    <div className="mbot-run" role="group" aria-label="Simulation">
      <button className="primary-button" aria-label={runAction} title={runAction}
        disabled={isBlockly && !blocklyReady} onClick={toggleRunning}>
        <Icon name={running ? 'pause' : 'play'} />{running ? 'Pause' : paused ? 'Fortsetzen' : 'Start'}
      </button>
      <button className="mbot-stop" aria-label="Simulation stoppen" title="Simulation stoppen" onClick={stop}><Icon name="stop" />Stopp</button>
      <button aria-label="Zurücksetzen" title="Simulation zurücksetzen" onClick={() => reset()}>
        <Icon name="reset" /><span>Zurücksetzen</span>
      </button>
      <div className="mbot-state" data-running={running}>
        {error ? <ToolDialog title="Fehler anzeigen" className="mbot-error" trigger="! Fehler">
          <p role="alert">{feedback.message}</p>
          {isBlockly && feedback.executionLocations.length > 0 && <p>Prüfe die Eingaben des markierten Blocks.</p>}
        </ToolDialog> : <strong role="status">
          {snapshot.collision ? 'Kollision' : waiting ? feedback.message : statusLabels[status]}
        </strong>}
        <span>{snapshot.time.toFixed(1)} s</span>
      </div>
    </div>
    <HardwareControls language={isPython ? 'MicroPython' : isBlockly && blocklyReady ? 'Blockly' : undefined}
      getSource={() => isPython ? source : programming.current!.getPython()} />
  </>;

  return <Hardware.Provider value={hardware}><div className="mbot">
    <Workspace toolbar={toolbar} programming={isProgram}
      editor={<>
        <div className="mbot-language" hidden={isPython}>
          <Suspense fallback={<p>Blockly wird geladen …</p>}>
            <BlocklyWorkspace ref={programming} onReady={setBlocklyReady} onFeedback={onFeedback}
              feedback={isBlockly ? feedback : idleFeedback} locked={programLocked} onOpenPython={openPython} />
          </Suspense>
        </div>
        {draft !== null && <div className="mbot-language" hidden={!isPython}>
          <Suspense fallback={<p>MicroPython wird geladen …</p>}>
            <PythonEditor value={source} onChange={changeSource} locked={programLocked || !isPython}
              locations={isPython ? feedback.executionLocations : idleFeedback.executionLocations} />
          </Suspense>
        </div>}
      </>}
      cyberPi={isProgram ? { state: panel, onButton: python.button, running } : undefined}
      output={(visible, slot) => <Output visible={visible} programming={isProgram}
        cyberPi={isProgram ? slot : undefined}
        feedback={feedback} environment={environments[scenario]}
        onScenarioChange={index => {
          setScenario(index);
          reset(index);
        }}
        onPlace={running || paused ? undefined : placeRobot}
        snapshot={snapshot} path={runtime.trajectory} overlays={overlays} onOverlays={setOverlays}
        frameRate={running ? frameRate : null} />}
    />
  </div></Hardware.Provider>;
}
