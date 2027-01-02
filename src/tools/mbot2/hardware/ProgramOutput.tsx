import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Icon, SettingsDropdown } from '../Controls';
import { useHardware } from './context';
import { MonitorButton } from './HardwareControls';
import type { ProgramFeedback } from '../program';

function download(channel: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mbot2-' + channel.toLowerCase() + '-' + new Date().toISOString().replaceAll(':', '-') + '.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

// Stable groups let the browser keep unchanged text laid out as the history rolls.
function groupLines(lines: string[], first: number) {
  const groups = [];
  for (let i = 0; i < lines.length;) {
    const end = i + 100 - (first + i) % 100;
    groups.push(<span key={first + i}>{lines.slice(i, end).join('')}</span>);
    i = end;
  }
  return groups;
}

export const ProgramOutput = memo(function ProgramOutput({ message, output = [], outputCount = output.length }: ProgramFeedback) {
  const { session, state } = useHardware();
  const buffer = session.output;
  const { lines, system, discarded, systemDiscarded } = useSyncExternalStore(buffer.subscribe, buffer.read);
  const [channel, setChannel] = useState(state.subscriptionId ? 'Roboter' : 'Simulation');
  const [timestamps, setTimestamps] = useState(buffer.timestamps);
  const [copyMessage, setCopyMessage] = useState('');
  const [follow, setFollow] = useState(true);
  const [, refresh] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const simulation = channel === 'Simulation';
  const diagnostics = channel === 'System';
  const first = outputCount - output.length;
  const offset = Math.max(0, buffer.clearedThrough - first);
  const removed = simulation ? Math.max(0, first - buffer.clearedThrough) : diagnostics ? systemDiscarded : discarded;
  const entries = diagnostics ? system : lines;
  const rows = useMemo(() => {
    const prefix = (time: string) => timestamps && time ? '[' + time + '] ' : '';
    if (simulation) {
      return output.slice(offset).map((line, index) =>
        prefix(buffer.simulationTimes[offset + index]) + line + '\n');
    }
    return entries.map(({ time, text, stream }) =>
      prefix(time) + (stream === 'stderr' ? '[Fehler] ' : '') + text + (diagnostics ? '\n' : ''));
  }, [simulation, diagnostics, timestamps, output, offset, buffer.simulationTimes, entries]);
  const groups = useMemo(() => groupLines(rows, simulation ? first + offset : removed),
    [rows, simulation, first, offset, removed]);

  useLayoutEffect(() => {
    if (panel.current && follow) panel.current.scrollTop = panel.current.scrollHeight;
  }, [groups, follow, message, copyMessage]);

  useEffect(() => {
    if (!copyMessage) return;
    const timer = setTimeout(() => setCopyMessage(''), 3000);
    return () => clearTimeout(timer);
  }, [copyMessage]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(rows.join(''));
      setCopyMessage('Kopiert');
    } catch {
      setCopyMessage('Kopieren nicht möglich. Markiere den Text.');
    }
  }

  function clear() {
    if (simulation) {
      buffer.clearedThrough = outputCount;
      refresh(value => value + 1);
    } else buffer.clear(diagnostics);
    setFollow(true);
    setCopyMessage('');
  }

  return <>
    <div className="mbot-channel">
      <select aria-label="Ausgabequelle" value={channel}
        onChange={event => { setChannel(event.target.value); setCopyMessage(''); setFollow(true); }}>
        <option>Simulation</option><option>Roboter</option><option>System</option>
      </select>
      {channel === 'Roboter' && <MonitorButton />}
      {!follow && <button title="Zur neuesten Ausgabe" aria-label="Zur neuesten Ausgabe" onClick={() => setFollow(true)}>
        <Icon name="down" />
      </button>}
      <button title="Gesamte Ausgabe kopieren" aria-label="Gesamte Ausgabe kopieren" disabled={!rows.length} onClick={copy}>
        <Icon name="copy" />
      </button>
      <button title="Ausgabe als Textdatei herunterladen" aria-label="Ausgabe als Textdatei herunterladen"
        disabled={!rows.length} onClick={() => download(channel, rows.join(''))}>
        <Icon name="download" />
      </button>
      <SettingsDropdown title="Ausgabeoptionen" icon="settings" caption="Optionen">
        <label><input type="checkbox" checked={timestamps} onChange={event => {
          buffer.timestamps = event.target.checked;
          setTimestamps(buffer.timestamps);
        }} />Zeitstempel</label>
        <button disabled={!rows.length} onClick={clear}>Leeren</button>
      </SettingsDropdown>
    </div>
    {copyMessage && <span className="mbot-output-note" role="status">{copyMessage}</span>}
    {removed > 0 && <span className="mbot-output-note">
      {removed === 1 ? '1 ältere Zeile entfernt' : removed + ' ältere Zeilen entfernt'}
    </span>}
    <div className="mbot-data mbot-console" ref={panel} tabIndex={0} aria-label="Programmausgabe"
      onScroll={({ currentTarget }) => {
        const { scrollHeight, scrollTop, clientHeight } = currentTarget;
        setFollow(scrollHeight - scrollTop - clientHeight <= 4);
      }}>
      {!!rows.length && <pre>{groups}</pre>}
      {simulation ? <p role="status">{message || 'Bereit'}</p> :
        !rows.length && <p>{diagnostics ? 'Keine Meldungen' : state.subscriptionId ? 'Warte auf Ausgabe …' : 'Ausgabe nicht aktiv'}</p>}
    </div>
  </>;
});
