import { memo, useContext, useEffect, useRef, useState } from 'react';
import { WindowMode } from './OutputWindow';
import { Icon, ToolDialog } from './Controls';
import type { ProgramFeedback } from './blockly/program';
import { formatHeading } from './viewTypes';
import type { Snapshot } from './simulation';

const labels = ['L2', 'L1', 'R1', 'R2'];

function GroundSensors({ sensors }: Pick<Snapshot, 'sensors'>) {
  return <div className="mbot-probes">
    <ol aria-label="Bodensensoren von links nach rechts">
      {sensors.map((sensor, index) => <li key={labels[index]} data-line={sensor.line}>
        <strong>{labels[index]}</strong>
        <span className="mbot-swatch" style={{ backgroundColor: `rgb(${sensor.rgb.join(',')})` }} />
        <span>{sensor.line ? 'Linie' : 'Frei'}</span>
      </li>)}
    </ol>
    <ToolDialog title="RGB und Helligkeit" trigger="RGB">
      <table>
        <thead><tr><th>Sensor</th><th>Farbe</th><th>RGB</th><th>Helligkeit</th></tr></thead>
        <tbody>{sensors.map((sensor, index) => <tr key={labels[index]}>
          <th scope="row">{labels[index]}</th><td>{sensor.color}</td>
          <td>{sensor.rgb.join(' / ')}</td><td>{sensor.brightness}</td>
        </tr>)}</tbody>
      </table>
    </ToolDialog>
  </div>;
}

function Telemetry({ snapshot }: { snapshot: Snapshot }) {
  const values = [
    ['Position x / y', `${snapshot.x.toFixed(1)} / ${snapshot.y.toFixed(1)} cm`],
    ['Motoren L / R', `${snapshot.left.toFixed(0)} / ${snapshot.right.toFixed(0)} U/min`],
    ['Encoder L / R', `${snapshot.leftEncoder.toFixed(0)}° / ${snapshot.rightEncoder.toFixed(0)}°`],
    ['Ultraschall', `${snapshot.distance.toFixed(1)} cm`],
    ['Richtung', formatHeading(snapshot.heading)],
    ['Gyroskop', `${snapshot.gyro.toFixed(0)}°`],
    ['Kollision', snapshot.collision ? 'Ja' : 'Nein'],
    ['Mission', snapshot.mission],
  ];
  return <>
    <GroundSensors sensors={snapshot.sensors} />
    <dl>{values.map(([label, value]) => <div key={label}>
      <dt>{label}</dt><dd>{value}</dd>
    </div>)}</dl>
  </>;
}

interface ReadingsProps {
  snapshot: Snapshot;
  programming: boolean;
  feedback: ProgramFeedback;
}

function ProgramOutput({ message, output }: ProgramFeedback) {
  const consoleRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = consoleRef.current;
    if (panel) panel.scrollTop = panel.scrollHeight;
  }, [output]);

  return <div className="mbot-data mbot-console" ref={consoleRef} tabIndex={0} aria-label="Programmausgabe">
    {output?.length ? <pre>{output.join('\n')}</pre> : null}
    <p role="status">{message || 'Bereit'}</p>
  </div>;
}

export function Readings({ snapshot, programming, feedback }: ReadingsProps) {
  const error = feedback.status === 'error';
  const [expanded, setExpanded] = useState(true);
  const [consoleSelected, setConsoleSelected] = useState(false);
  const fullscreen = useContext(WindowMode) === 'fullscreen';
  const showConsole = programming && consoleSelected;

  function select(consoleTab: boolean) {
    setExpanded(true);
    setConsoleSelected(consoleTab);
  }

  return <section className="mbot-readings" aria-label="Rückmeldung" hidden={fullscreen}>
    <div className="mbot-tabs">
      <button aria-pressed={!showConsole} onClick={() => select(false)}>Messwerte</button>
      {programming && <button aria-pressed={showConsole} onClick={() => select(true)}
        className={error ? 'mbot-error' : ''}>{error && '! '}Programmausgabe
        <span aria-hidden="true" className={feedback.output?.length ? 'mbot-output-dot has-output' : 'mbot-output-dot'} />
      </button>}
      <button aria-expanded={expanded} aria-label={expanded ? 'Panel einklappen' : 'Panel ausklappen'}
        onClick={() => setExpanded(!expanded)}><Icon name={expanded ? 'down' : 'up'} /></button>
    </div>
    {expanded && (showConsole
      ? <ProgramOutput {...feedback} />
      : <div className="mbot-data"><Telemetry snapshot={snapshot} /></div>)}
  </section>;
}

// Expiry belongs to the display. Pausing a program must not freeze its messages.
const PrintLine = memo(function PrintLine({ text, visible }: { text: string; visible: boolean }) {
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const timeout = window.setTimeout(() => setExpired(true), 3000);
    return () => window.clearTimeout(timeout);
  }, []);
  return visible && !expired ? <span>{text}</span> : null;
});

export function FloatingOutput({ feedback }: { feedback: ProgramFeedback }) {
  const fullscreen = useContext(WindowMode) === 'fullscreen';
  const lines = feedback.output?.slice(-10) ?? [];
  const first = (feedback.outputCount ?? lines.length) - lines.length;

  return <div className="mbot-floating-output" aria-hidden="true">
    {lines.map((text, index) => <PrintLine key={first + index} text={text} visible={fullscreen} />)}
  </div>;
}
