import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

const paths = {
  window: 'M2 4H22V20H2ZM11 11H19V17H11Z',
  expand: 'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
  restore: 'M3 9H9V3M15 3V9H21M21 15H15V21M9 21V15H3',
  resize: 'M4 20L20 4M11 20L20 11M18 20L20 18',
  move: 'M12 2V22M9 5l3-3 3 3M9 19l3 3 3-3M2 12H22M5 9l-3 3 3 3M19 9l3 3-3 3',
  play: 'M6 4l13 8-13 8Z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M5 5h14v14H5Z',
  reset: 'M3 5v6h6M3 11a9 9 0 1 1 2 7',
  turnLeft: 'M3 4v6h6M3 10a9 9 0 1 1 3 9',
  turnRight: 'M21 4v6h-6M21 10a9 9 0 1 0-3 9',
  program: 'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
  split: 'M2 4H22V20H2ZM11 4V20',
  simulation: 'M2 4H22V20H2ZM10 8l6 4-6 4Z',
  equal: 'M12 3V21M2 12h7M6 9l3 3-3 3M22 12h-7M18 9l-3 3 3 3',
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

interface DropdownProps {
  title: string;
  icon: 'layers' | 'camera';
  children: ReactNode | ((close: () => void) => ReactNode);
}

export function SettingsDropdown({ title, icon, children }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: Event) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismissOutside, true);
    document.addEventListener('focusin', dismissOutside, true);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside, true);
      document.removeEventListener('focusin', dismissOutside, true);
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return <div ref={root} className="mbot-dropdown" onKeyDown={event => {
    if (open && event.key === 'Escape') {
      event.stopPropagation();
      close();
    }
  }}>
    <button ref={trigger} title={title} aria-label={title} aria-expanded={open} aria-controls={id}
      onClick={event => {
        event.currentTarget.focus({ preventScroll: true });
        setOpen(!open);
      }}>
      <Icon name={icon} /><span>{title}</span>
    </button>
    <div id={id} role="group" tabIndex={-1} aria-label={title} hidden={!open} className="mbot-settings">
      {typeof children === 'function' ? children(close) : children}
    </div>
  </div>;
}

export function Help() {
  return <ToolDialog title="Hilfe" trigger={<Icon name="help" />}>
    <p>Wähle ein Szenario und eine Steuerung. Mit Blockly verbindest du deine Blöcke mit dem Startblock.
      Stoppe das Programm vor dem Bearbeiten. Zurücksetzen stellt den Roboter an den Start.</p>
    <p>Mit „gib aus“ unter Ausgabe schreibst du Texte und Messwerte in die Programmausgabe.</p>
    <p>Ziehe die Trennlinie oder wähle sie mit Tab und nutze die Pfeiltasten.
      Programm und Simulation vergrößern jeweils eine Seite. Geteilt stellt die Aufteilung wieder her.</p>
    <p>Im Bereich „Programm“ öffnest du unten rechts das Simulationsfenster.
      Ziehe das Fenster an der Titelleiste oder wähle die Leiste per Tab und nutze die Pfeiltasten.
      Ziehe oben links oder unten rechts an der Ecke, um die Größe zu ändern.
      Auch die Ecken kannst du mit Tab auswählen und mit den Pfeiltasten verschieben.
      Mit „Vollbild im Simulationsfenster“ füllt die Ansicht das Fenster aus.
      Mit der Taste oben rechts oder Esc blendest du die Bedienelemente wieder ein.
      Schließe das Fenster mit dem Kreuz oder mit Esc. Das Programm läuft dabei weiter.</p>
    <p>Nach Stopp kannst du den Roboter in 2D ziehen. Drehe ihn mit dem runden Griff oder den
      Drehtasten. Mit der Tastatur wählst du den Roboter per Tab und verschiebst ihn mit den Pfeiltasten.
      Umschalt und Pfeil links oder rechts drehen ihn. Start beginnt das Programm an der neuen Position.</p>
    <p>In 2D verschiebst du die Karte mit Maus, Finger oder Pfeiltasten. Der gelbe Pfeil zeigt die Fahrtrichtung.
      In 3D drehst du die Kamera durch Ziehen und verschiebst sie mit der rechten Maustaste oder zwei Fingern.
      Zum Zoomen nutze zwei Finger oder in 3D das Mausrad.</p>
    <p>Die Messwerte sind idealisiert und noch nicht am echten Roboter überprüft.
      L2, L1, R1 und R2 liegen in Fahrtrichtung von links nach rechts.</p>
    <p><strong>Arbeitsauftrag</strong> Wähle das Szenario „Hindernis“ und das Beispiel „Abstand ausgeben“.
      Drehe den Roboter und starte das Programm erneut. Wie verändert sich der Ultraschallwert?</p>
  </ToolDialog>;
}

export function Switcher<T extends string>({ label, options, value, onChange, disabled, icons }: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (choice: T) => void;
  disabled?: T;
  icons?: Record<T, keyof typeof paths>;
}) {
  return <div role="group" aria-label={label} className="mbot-switch">
    {options.map(choice => <button key={choice} aria-label={choice} title={choice} aria-pressed={choice === value} disabled={choice === disabled}
      onClick={() => onChange(choice)}>
      {icons && <Icon name={icons[choice]} />}<span>{choice}</span>
    </button>)}
  </div>;
}
