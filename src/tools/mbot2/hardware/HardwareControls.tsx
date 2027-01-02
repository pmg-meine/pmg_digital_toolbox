import { useEffect, useRef, useState } from 'react';
import { Icon } from '../Controls';
import { useHardware } from './context';
import { supports, unavailable, type HardwareSession } from './HardwareSession';
import { hasNativeBridge, localBroker, WebKitTransport, WebSocketTransport } from './transports';
import { MockTransport, scenarios } from './MockTransport';
import { canAdvance, type Robot } from './protocol/api';
import { pairingPayload, validBrowserEndpoint, type Pairing } from './protocol/wire';
import { inProgress, snapshot, stages, type Snapshot, type Transfer } from './upload';
import './hardware.css';

type State = ReturnType<HardwareSession['read']>;

function label(state: State) {
  switch (state.phase) {
    case 'idle': return hasNativeBridge() ? 'Roboter verbinden' : 'iPad verbinden';
    case 'connecting': return 'Verbinde …';
    case 'offline':
    case 'interrupted': return 'Verbindung unterbrochen';
    case 'pairing': return state.pairing ? 'Warte auf Verbindung' : 'Neuer Code nötig';
    case 'ready':
      if (state.scanId) return 'Suche Roboter …';
      if (state.connection?.state === 'reconnecting') return 'Verbinde Roboter erneut …';
      if (state.connection?.state === 'connected') return 'Roboter verbunden';
      if (state.connection) return 'Verbinde Roboter …';
      return 'iPad verbunden';
  }
}

function PairingCode({ pairing, deadline }: { pairing: Pairing; deadline: number }) {
  const [qr, setQr] = useState('');
  const [manual, setManual] = useState(false);
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 250);
    void import('qrcode').then(module => module.default.toDataURL(pairingPayload(pairing), {
      width: 640, margin: 4, errorCorrectionLevel: 'M',
    })).then(setQr).catch(() => setManual(true));
    return () => clearInterval(timer);
  }, [pairing]);
  const seconds = Math.ceil((deadline - now) / 1000);
  if (seconds <= 0) return null;
  return <div className="mbot-pair">
    <p>Öffne die mBot2-App auf dem iPad und scanne den Code. Teile ihn nicht mit anderen.</p>
    {qr && <img src={qr} alt="QR-Code zum einmaligen Koppeln des iPads" />}
    <strong>Noch {seconds} s gültig</strong>
    <button aria-expanded={manual} onClick={() => setManual(!manual)}>Manuell koppeln</button>
    {manual && <dl>
      <dt>iPad-Adresse</dt><dd>{pairing.endpoint}</dd>
      <dt>Sitzung</dt><dd>{pairing.sessionId}</dd>
      <dt>Einmalcode</dt><dd>{pairing.pairingToken}</dd>
      <dt>Gültigkeit ab Erstellung</dt><dd>{pairing.expiresIn} s</dd>
    </dl>}
  </div>;
}

function Security({ endpoint }: { endpoint: string }) {
  return endpoint.startsWith('ws:')
    ? <strong className="mbot-plaintext">Unverschlüsselt</strong>
    : <span>Verschlüsselt</span>;
}

function BrokerLinks({ state }: { state: State }) {
  if (!state.browserEndpoint && !state.bridgeEndpoint) return null;
  return <div className="mbot-broker-links">
    {state.browserEndpoint && <div>
      <b>Browser</b><code>{state.browserEndpoint}</code><Security endpoint={state.browserEndpoint} />
    </div>}
    {state.bridgeEndpoint && <div>
      <b>iPad</b><code>{state.bridgeEndpoint}</code><Security endpoint={state.bridgeEndpoint} />
    </div>}
    {state.bridgeEndpoint?.startsWith('ws:') &&
      <p>Nur in einem vertrauenswürdigen Netz koppeln. Andere können Daten mitlesen oder verändern.</p>}
  </div>;
}

function Connect({ endpoint, setEndpoint }: { endpoint: string; setEndpoint: (value: string) => void }) {
  const { session } = useHardware();
  const [scenario, setScenario] = useState<keyof typeof scenarios>('success');
  if (hasNativeBridge()) return <>
    <p>Verbinde die Toolbox mit der mBot2-App auf diesem iPad.</p>
    <button className="primary-button" onClick={() => session.connect(new WebKitTransport())}>App verbinden</button>
  </>;
  const valid = validBrowserEndpoint(endpoint);
  return <>
    <p>Starte die Kopplung am Computer. Erlaube dem Browser bei Bedarf den Zugriff auf das lokale Netzwerk.</p>
    <label className="mbot-broker-input">
      <b>Browser → lokaler Broker</b>
      {valid && <Security endpoint={endpoint} />}
      <input type="text" aria-label="Browser-Adresse" aria-invalid={!valid} autoComplete="off"
        autoCapitalize="none" spellCheck={false} value={endpoint} onChange={event => setEndpoint(event.target.value)} />
    </label>
    {!valid && <p role="alert">Nutze ws:// oder wss:// mit 127.0.0.1, localhost oder [::1] und Port 1–65535 ohne Pfad.</p>}
    {valid && endpoint.startsWith('ws:') &&
      <p>Verwende WS nur in einem vertrauenswürdigen Netz. Andere können Daten mitlesen oder verändern.</p>}
    <button className="primary-button" disabled={!valid}
      onClick={() => session.connect(new WebSocketTransport(endpoint))}>Kopplung starten</button>
    {import.meta.env.DEV && <details>
      <summary>Testmodus ohne Hardware</summary>
      <label>Verlauf<select value={scenario} onChange={event => setScenario(event.target.value as keyof typeof scenarios)}>
        {Object.entries(scenarios).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
      </select></label>
      <button onClick={() => session.connect(new MockTransport(scenario))}>Test starten</button>
    </details>}
  </>;
}

function RobotName({ robot, id }: { robot?: Robot; id: string }) {
  return <span className="mbot-robot-name" title={id}>
    <strong>{robot?.name ?? 'mBot2'}</strong> · {id.slice(-8)}
    {robot?.rssi !== undefined && <small>{robot.rssi} dBm</small>}
  </span>;
}

export function MonitorButton() {
  const { state, session } = useHardware();
  if (!state.subscriptionId && !supports(state, 'console')) return null;
  return <button disabled={state.busy} onClick={() => session.monitor()}>
    {state.subscriptionId ? 'Ausgabe beenden' : 'Ausgabe starten'}
  </button>;
}

function Robots() {
  const { session, state } = useHardware();
  const { connection, robots, busy, scanId } = state;
  const problem = unavailable(state);
  return <>
    {problem && <p role="alert">{problem}</p>}
    {connection ? <>
      <RobotName robot={robots.find(robot => robot.robotId === connection.robotId)} id={connection.robotId} />
      <div className="mbot-hw-actions">
        <MonitorButton />
        <button disabled={busy || inProgress(state.upload)} onClick={() => session.release()}>Roboter trennen</button>
      </div>
      {state.subscriptionId && <p>Öffne in der Simulation „Programmausgabe“ und wähle „Roboter“.</p>}
    </> : <>
      {!problem && <p>{robots.length ? 'Prüfe die Kennung und verbinde deinen Roboter.' :
        scanId ? 'Suche nach Robotern in der Nähe …' : 'Schalte den mBot2 ein und starte die Suche.'}</p>}
      <button className="primary-button" disabled={busy || (!scanId && !!problem)}
        onClick={() => scanId ? session.stopScan() : session.scan()}>
        {scanId ? 'Suche beenden' : 'Roboter suchen'}
      </button>
      {!!robots.length && <ul aria-label="Gefundene Roboter">
        {robots.map(robot => <li key={robot.robotId}>
          <RobotName robot={robot} id={robot.robotId} />
          <button disabled={busy || !!problem} aria-label={'Verbinden mit ' + robot.name + ' ' + robot.robotId}
            onClick={() => session.select(robot.robotId)}>Verbinden</button>
        </li>)}
      </ul>}
    </>}
  </>;
}

function ConnectionPanel({ close }: { close: () => void }) {
  const { session, state } = useHardware();
  const cancel = state.phase === 'pairing' || state.phase === 'connecting';
  return <>
    <strong role="status">{label(state)}</strong>
    {state.phase === 'pairing' && (state.pairing
      ? <PairingCode key={state.pairing.pairingToken} pairing={state.pairing} deadline={state.deadline!} />
      : <p>{state.busy ? 'Code wird erstellt …' : 'Der Code ist nicht mehr gültig.'}</p>)}
    {state.phase === 'offline' && <p>Warte, bis das iPad die Verbindung wiederherstellt.</p>}
    {state.phase === 'ready' && <Robots />}
    {state.upload?.state && <p>Letzte Übertragung · {stages[state.upload.state]}</p>}
    <div className="mbot-hw-actions">
      {state.phase === 'pairing' && <button disabled={state.busy} onClick={() => session.renew()}>Code erneuern</button>}
      {state.phase === 'interrupted' && <button onClick={() => session.resume()}>Erneut verbinden</button>}
      <button onClick={() => { session.disconnect(); close(); }}>{cancel ? 'Abbrechen' : 'Verbindung beenden'}</button>
    </div>
  </>;
}

function Progress({ upload }: { upload: Transfer }) {
  const { session, state } = useHardware();
  return <>
    <strong role="status">{upload.state === 'awaitingConfirmation' && state.mode === 'native'
      ? 'Bitte am iPad bestätigen' : upload.state ? stages[upload.state] : 'Anfrage wird gesendet …'}</strong>
    {upload.state === 'transferring' && <>
      <progress aria-label="Übertragung" max={upload.program.size || 1} value={upload.transferred} />
      {upload.transferred} von {upload.program.size} Byte
    </>}
    {inProgress(upload) && state.phase === 'ready' && <div className="mbot-hw-actions">
      {upload.state && canAdvance(upload.state, 'cancelled') &&
        <button disabled={state.busy} onClick={() => session.cancel()}>Übertragung abbrechen</button>}
      <button disabled={state.busy} onClick={() => session.refreshUpload()}>Status prüfen</button>
    </div>}
  </>;
}

function UploadPanel({ program, transfer }: { program: Snapshot; transfer?: Transfer }) {
  const { session, state } = useHardware();
  const [submitted, setSubmitted] = useState(!!transfer);
  const tooLarge = program.size > (state.capabilities?.maxProgramBytes ?? 0);
  return <>
    <RobotName robot={state.robots.find(robot => robot.robotId === program.robotId)} id={program.robotId} />
    <p>{program.name} · {program.language === 'Blockly' ? 'Blockly → MicroPython' : 'MicroPython'} · {program.size} Byte</p>
    <details><summary>Quelltext anzeigen</summary><pre tabIndex={0}>{program.source}</pre></details>
    <p><strong>Das vorhandene Programm kann überschrieben werden.</strong> Ein Abbruch stellt es nicht wieder her.
      Der Roboter kann nach der Übertragung sofort starten.</p>
    {transfer ? <Progress upload={transfer} /> : <>
      {tooLarge && <p role="alert">Das Programm ist zu groß für dieses iPad.</p>}
      <button className="primary-button" disabled={submitted || state.busy || tooLarge ||
        !supports(state, 'program.upload') || program.connectionId !== state.connection?.connectionId}
        onClick={() => { setSubmitted(true); void session.upload(program); }}>
        {state.mode === 'native' ? 'Übertragung anfragen' : 'Programm übertragen'}
      </button>
    </>}
  </>;
}

interface Props {
  language?: Snapshot['language'];
  getSource: () => string;
}

export function HardwareControls({ language, getSource }: Props) {
  const { state } = useHardware();
  const dialog = useRef<HTMLDialogElement>(null);
  const [panel, setPanel] = useState<'connection' | 'upload'>();
  const [program, setProgram] = useState<Snapshot>();
  const [endpoint, setEndpoint] = useState(localBroker);
  const plaintext = state.browserEndpoint?.startsWith('ws:') || state.bridgeEndpoint?.startsWith('ws:');
  const [error, setError] = useState('');
  const mock = state.mode === 'mock';
  const heading = label(state);
  const active = inProgress(state.upload);
  const open = (next: 'connection' | 'upload') => {
    setError('');
    if (next === 'upload' && active) setProgram(state.upload?.program);
    else if (next === 'upload' && state.connection && language) {
      try {
        setProgram(snapshot(state.connection, language, getSource));
      } catch {
        setError('Der Quelltext konnte nicht erstellt werden. Prüfe dein Programm.');
      }
    }
    setPanel(next);
    dialog.current?.showModal();
  };
  const uploadLabel = active ? 'Übertragung anzeigen' : 'Auf Roboter übertragen';
  const close = () => dialog.current?.close();
  return <div className="mbot-hardware">
    <button title={heading} aria-label={mock ? 'Test · ' + heading : heading} aria-haspopup="dialog"
      aria-description={plaintext ? 'Unverschlüsselt' : undefined} data-connected={state.phase === 'ready'}
      onClick={() => open('connection')}>
      <Icon name="tablet" />{mock && 'Test'}
      <span className="mbot-link-state"><span>{heading}</span>{plaintext && <small className="mbot-plaintext">Unverschlüsselt</small>}</span>
    </button>
    {(active || (language && supports(state, 'program.upload'))) &&
      <button aria-label={uploadLabel} title={uploadLabel} aria-haspopup="dialog" onClick={() => open('upload')}>
        <Icon name="upload" /><span>{active ? 'Übertragung …' : 'Übertragen'}</span>
      </button>}
    <dialog ref={dialog} aria-label={panel === 'upload' ? 'Auf Roboter übertragen' : 'Hardware'}
      onKeyDown={event => event.stopPropagation()} onClose={() => { setProgram(undefined); setPanel(undefined); }}>
      <div className="mbot-dialog-header">
        <h2>{panel === 'upload' ? 'Auf Roboter übertragen' : 'iPad und Roboter'}</h2>
        <button aria-label="Schließen" onClick={close}><Icon name="close" /></button>
      </div>
      {mock && <p><strong>Testmodus ohne Hardware</strong></p>}
      <BrokerLinks state={state} />
      {panel === 'connection' && (state.phase === 'idle'
        ? <Connect endpoint={endpoint} setEndpoint={setEndpoint} />
        : <ConnectionPanel close={close} />)}
      {panel === 'upload' && program && <UploadPanel program={program}
        transfer={state.upload?.program === program ? state.upload : undefined} />}
      {panel === 'upload' && state.phase !== 'ready' && <p role="status">{heading} · Prüfe die Verbindung.</p>}
      {(error || state.error) && <p role="alert">{error || state.error}</p>}
      <p className="mbot-hw-note">Der echte Roboter läuft selbstständig. Die Simulation zu stoppen,
        die Verbindung zu trennen oder den Browser zu schließen hält ihn nicht an.</p>
    </dialog>
  </div>;
}
