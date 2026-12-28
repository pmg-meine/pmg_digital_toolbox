import { useId, useRef, type ReactNode } from 'react';

const paths = {
  play: 'M6 4l13 8-13 8Z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M5 5h14v14H5Z',
  reset: 'M3 5v6h6M3 11a9 9 0 1 1 2 7',
  undo: 'M9 5l-6 6 6 6M3 11h11a6 6 0 0 1 6 6v2',
  redo: 'M15 5l6 6-6 6M21 11H10a6 6 0 0 0-6 6v2',
  folder: 'M3 6V4h7l3 3h8v13H3ZM3 10h18',
  layers: 'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3l-1 1v1m0 3v.1',
  close: 'M5 5l14 14M19 5L5 19',
  down: 'M5 9l7 7 7-7',
  up: 'M5 15l7-7 7 7',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  fit: 'M2 9V3h6M16 3h6v6M22 15v6h-6M8 21H2v-6M8 9h8v6H8Z',
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} fill={name === 'play' || name === 'stop' ? 'currentColor' : 'none'} />
  </svg>;
}

interface DialogProps {
  title: string;
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
}

export function ToolDialog({ title, trigger, children, className }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return <>
    <button className={className} aria-label={title} title={title} aria-haspopup="dialog"
      onClick={() => dialog.current?.showModal()}>{trigger}</button>
    <dialog ref={dialog} aria-labelledby={titleId} onKeyDown={event => event.stopPropagation()}>
      <div className="mbot-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button aria-label="Schließen" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
      </div>
      {children}
    </dialog>
  </>;
}

export function Help() {
  return <ToolDialog title="Hilfe" trigger={<Icon name="help" />}>
    <p>Wähle ein Szenario und eine Steuerung. Mit Blockly verbindest du deine Blöcke mit dem Startblock.
      Stoppe das Programm vor dem Bearbeiten. Zurücksetzen stellt den Roboter an den Start.</p>
    <p>Ziehe die Trennlinie oder wähle sie mit Tab und nutze die Pfeiltasten.
      Programm und Simulation vergrößern jeweils eine Seite. Geteilt stellt die Aufteilung wieder her.</p>
    <p>In 2D verschiebst du die Karte mit Maus, Finger oder Pfeiltasten. Der gelbe Pfeil zeigt die Fahrtrichtung.
      In 3D drehst du die Kamera durch Ziehen und verschiebst sie mit der rechten Maustaste oder zwei Fingern.
      Zum Zoomen nutze zwei Finger oder in 3D das Mausrad.</p>
    <p>Die Messwerte sind idealisiert und noch nicht am echten Roboter überprüft.
      L2, L1, R1 und R2 liegen in Fahrtrichtung von links nach rechts.</p>
    <p><strong>Arbeitsauftrag</strong> Wähle das Hindernis und vergleiche die manuelle Fahrt mit dem
      Beispielprogramm. Wie verändert sich der Ultraschallwert?</p>
  </ToolDialog>;
}

export function Switcher<T extends string>({ label, options, value, onChange, disabled }: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (choice: T) => void;
  disabled?: T;
}) {
  return <div role="group" aria-label={label} className="mbot-switch">
    {options.map(choice => <button key={choice} aria-pressed={choice === value} disabled={choice === disabled}
      onClick={() => onChange(choice)}>{choice}</button>)}
  </div>;
}
