import { memo, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { SettingsDropdown } from '../Controls';
import { useHardware } from './context';
import { MonitorButton } from './HardwareControls';
import type { ProgramFeedback } from '../blockly/program';

export const ProgramOutput = memo(function ProgramOutput({ message, output = [], outputCount = output.length }: ProgramFeedback) {
  const { session, state } = useHardware();
  const buffer = session.output;
  const { lines, system } = useSyncExternalStore(buffer.subscribe, buffer.read);
  const [channel, setChannel] = useState(state.subscriptionId ? 'Roboter' : 'Simulation');
  const [timestamps, setTimestamps] = useState(false);
  const [copyMessage, setCopyMessage] = useState('');
  const [, refresh] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const simulation = channel === 'Simulation';
  const diagnostics = channel === 'System';
  const offset = Math.max(0, buffer.clearedThrough - outputCount + output.length);
  const text = simulation ? output.slice(offset).map((line, index) => {
    const time = buffer.simulationTimes[offset + index];
    return timestamps && time ? '[' + time + '] ' + line : line;
  }).join('\n') : (diagnostics ? system : lines).map(({ time, text, stream }) =>
    (timestamps ? '[' + time + '] ' : '') + (stream === 'stderr' ? '[Fehler] ' : '') + text
  ).join(diagnostics ? '\n' : '');

  useEffect(() => {
    if (panel.current) panel.current.scrollTop = panel.current.scrollHeight;
  }, [text, outputCount, channel]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyMessage('Kopiert');
    } catch {
      setCopyMessage('Kopieren nicht möglich. Markiere den Text.');
    }
  }

  return <>
    <div className="mbot-channel">
      <select aria-label="Ausgabequelle" value={channel}
        onChange={event => { setChannel(event.target.value); setCopyMessage(''); }}>
        <option>Simulation</option><option>Roboter</option><option>System</option>
      </select>
      {channel === 'Roboter' && <MonitorButton />}
      <SettingsDropdown title="Ausgabeoptionen" icon="settings" caption="Optionen">
        <label><input type="checkbox" checked={timestamps} onChange={() => setTimestamps(!timestamps)} />Zeitstempel</label>
        <button disabled={!text} onClick={copy}>Kopieren</button>
        <button disabled={!text} onClick={() => {
          if (simulation) {
            buffer.clearedThrough = outputCount;
            refresh(value => value + 1);
          } else buffer.clear(diagnostics);
          setCopyMessage('');
        }}>Leeren</button>
        {copyMessage && <span role="status">{copyMessage}</span>}
      </SettingsDropdown>
    </div>
    <div className="mbot-data mbot-console" ref={panel} tabIndex={0} aria-label="Programmausgabe">
      {text && <pre>{text}</pre>}
      {simulation ? <p role="status">{message || 'Bereit'}</p> :
        !text && <p>{diagnostics ? 'Keine Meldungen' : state.subscriptionId ? 'Warte auf Ausgabe …' : 'Ausgabe nicht aktiv'}</p>}
    </div>
  </>;
});
