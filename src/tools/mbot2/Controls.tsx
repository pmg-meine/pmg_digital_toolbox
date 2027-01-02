import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const paths = {
  settings: 'M3 7h3m4 0h11M3 17h11m4 0h3M6 4h4v6H6ZM14 14h4v6h-4Z',
  tablet: 'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2M11 18h2',
  copy: 'M9 9h12v12H9zM15 5V3H3v12h2',
  download: 'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
  upload: 'M12 16V3M6 9l6-6 6 6M3 15v5h18v-5',
  cyberpi: 'M2 5h20v14H2zM5 8h9v8H5zM17 10h2m-2 4h2',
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
  views: 'M2 3H18V16H2ZM6 20H22V7',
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
  children: ReactNode | ((close: () => void) => ReactNode);
  onOpen?: () => void;
  className?: string;
}

export function ToolDialog({ title, trigger, children, className, onOpen }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return <>
    <button className={className} aria-label={title} title={title} aria-haspopup="dialog"
      onClick={() => { onOpen?.(); dialog.current?.showModal(); }}>{trigger}</button>
    <dialog ref={dialog} aria-labelledby={titleId} onKeyDown={event => event.stopPropagation()}>
      <div className="mbot-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button aria-label="Schließen" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
      </div>
      {typeof children === 'function' ? children(() => dialog.current?.close()) : children}
    </dialog>
  </>;
}

interface DropdownProps {
  title: string;
  icon: keyof typeof paths;
  caption?: string;
  children: ReactNode | ((close: () => void) => ReactNode);
}

export function SettingsDropdown({ title, icon, caption, children }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  // A dual view can be smaller than its menu. Use the browser's top layer
  // so the pane boundaries never clip settings or their touch targets.
  useLayoutEffect(() => {
    const panel = menu.current;
    if (!open || !panel?.showPopover) return;
    panel.showPopover();
    const anchor = trigger.current!.getBoundingClientRect();
    const below = window.innerHeight - anchor.bottom;
    const upwards = below < panel.offsetHeight + 12 && anchor.top > below;
    const space = upwards ? anchor.top : below;
    const left = Math.max(8, Math.min(anchor.right - panel.offsetWidth, window.innerWidth - panel.offsetWidth - 8));
    panel.style.left = `${left}px`;
    panel.style.maxHeight = `${space - 12}px`;
    panel.style.top = `${upwards ? anchor.top - panel.offsetHeight - 4 : anchor.bottom + 4}px`;
    return () => {
      panel.hidePopover();
      panel.removeAttribute('style');
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: Event) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    const dismiss = () => setOpen(false);
    window.addEventListener('resize', dismiss);
    document.addEventListener('pointerdown', dismissOutside, true);
    document.addEventListener('focusin', dismissOutside, true);
    return () => {
      window.removeEventListener('resize', dismiss);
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
      <Icon name={icon} />{caption && <><span>{caption}</span><Icon name="down" /></>}
    </button>
    <div id={id} ref={menu} popover="manual" role="group" tabIndex={-1} aria-label={title} hidden={!open} className="mbot-settings">
      {typeof children === 'function' ? children(close) : children}
    </div>
  </div>;
}

export function Help() {
  return <ToolDialog title="Hilfe" trigger={<Icon name="help" />}>
    <p>Wähle ein Szenario und eine Steuerung. In Blockly beginnt jeder Stapel mit einem Block aus „Ereignisse“.
      Alle Startstapel laufen gleichzeitig. Bei „Warte“ läuft der Rest weiter. Lose Blöcke bleiben liegen.
      Variablen und Motoren gehören allen Stapeln gemeinsam. Bei zwei Motorbefehlen gilt der letzte.
      Mit A, B oder dem Joystick am CyberPi startest du weitere Stapel. Halten wiederholt die Aktion nicht.
      Bei der Joystick-Steuerung fährt der Roboter nach dem Loslassen weiter. Drücke die Mitte zum Stoppen.
      Stoppe das Programm vor dem Bearbeiten. Zurücksetzen stellt den Roboter an den Start.</p>
    <p>Ziehe Befehle aus „Bewegung“ unter dein Ereignis. Unter „Steuerung“ findest du Wartezeiten,
      Schleifen und Bedingungen. „Sensoren“ liefert Messwerte und die Simulationszeit.
      Mit „Operatoren“ kannst du rechnen, vergleichen und Texte einfügen. Unter „Variablen“ legst du eigene Werte an.
      Klicke erneut auf die Kategorie, um die Palette zu schließen.</p>
    <p>Bei laufender Simulation steuern die Pfeiltasten den Joystick. X drückt die Mitte, A und B die Tasten.
      Öffne „CyberPi“ neben dem Szenario für die Bildschirmtasten und das Display.
      Unter „Sensoren“ kannst du abfragen, ob eine Taste gerade gedrückt ist.</p>
    <p>Unter „Aussehen“ zeigt „Zeige … auf dem Display“ Texte und Messwerte auf dem CyberPi.
      Mit „gib aus“ schreibst du in die Programmausgabe.</p>
    <p>Ziehe das CyberPi-Fenster an der Titelleiste und ändere seine Größe unten links.
      Unter „Display“ platzierst du bis zu acht Texte. Der Punkt (0, 0) liegt links oben.
      „Zeichnen“ enthält Farben und Formen. Unter „Zeichenstift“ bewegst du den Stift wie eine Schildkröte.
      Unter „Diagramme“ findest du auch die Tabelle. Probiere „Hallo CyberPi“ oder „Farbige Spirale“.</p>
    <p>„MicroPython-Vorschau“ zeigt dir den Text, den die Simulation ausführt. Bei einer Wartezeit
      bleibt der Warteblock gelb umrandet. Bei einem Fehler prüfe den rot umrandeten Block und die Programmausgabe.
      Öffne eine Kopie im
      Editor oder wähle unter „Steuerung“ direkt MicroPython. Textänderungen ändern deine Blöcke nicht.
      Lade den Text über „Datei“ als main.py herunter, bevor du die Seite verlässt.</p>
    <p>Start, Pause und Stopp steuern nur die Simulation. Mit print() schreibst du in die Programmausgabe.
      Probiere das Beispiel „CyberPi bedienen“ und öffne das CyberPi-Symbol neben dem Szenario.
      Drücke A, B oder die Mitte des Joysticks. Die Hardwarefunktionen sind nur teilweise nachgebildet.</p>
    <p>Für einen echten mBot2 öffnest du das Tablet-Symbol. Am Computer koppelst du zuerst ein
      iPad per QR-Code. Prüfe die Adressen für Browser und iPad. Nutze unverschlüsselte
      Verbindungen nur in einem vertrauenswürdigen Netz.</p>
    <p>Suche deinen Roboter, prüfe die Kennung und wähle „Verbinden“.
      Mit „Ausgabe starten“ kannst du unter „Programmausgabe“ die Quelle „Roboter“ mitlesen.</p>
    <p>Mit dem Pfeil nach oben öffnest du „Auf Roboter übertragen“. Prüfe den Quelltext
      und bestätige auf dem iPad. Das Programm kann sofort starten. Stopp in der Simulation,
      Trennen und Schließen des Browsers halten den echten Roboter nicht an.</p>
    <p>Unter „Arbeitsbereich“ wählst du Programm, Simulation oder beides.
      Ziehe die Trennlinie oder wähle sie mit Tab und nutze die Pfeiltasten.
      Im Ansichtsmenü neben dem Szenario kannst du 2D und 3D einzeln einblenden.</p>
    <p>Wenn nur „Programm“ sichtbar ist, öffnest du unten rechts das Simulationsfenster.
      Ziehe oben links am Pfeilkreuz zum Verschieben oder an den schrägen Linien zum Vergrößern
      und Verkleinern. Das geht auch im Fenstervollbild und mit Tab und den Pfeiltasten.
      Nur im Fenstervollbild erscheint die Ausgabe unten für drei Sekunden.
      Der Verlauf bleibt in der Programmausgabe.</p>
    <p>Mit der Taste oben rechts oder Esc verlässt du das Fenstervollbild.
      Schließe das Fenster mit dem Kreuz oder mit Esc. Das Programm läuft dabei weiter.</p>
    <p>Nach Stopp kannst du den Roboter in 2D ziehen. Drehe ihn mit dem runden Griff oder den
      Drehtasten. Mit der Tastatur wählst du den Roboter per Tab und verschiebst ihn mit den Pfeiltasten.
      Umschalt und Pfeil links oder rechts drehen ihn. Start beginnt das Programm an der neuen Position.</p>
    <p>In 2D verschiebst du die Karte mit Maus, Finger oder Pfeiltasten. Der gelbe Pfeil zeigt die Fahrtrichtung.
      In 3D drehst du die Kamera durch Ziehen und verschiebst sie mit der rechten Maustaste oder zwei Fingern.
      Zum Zoomen nutze Plus und Minus, zwei Finger oder in 3D das Mausrad.
      Oben rechts hat jede Ansicht eigene Einblendungen und ein Kameramenü.
      Dort kannst du die Kamera zurücksetzen und in kleinen Ansichten zoomen.</p>
    <p>Die Messwerte sind idealisiert und noch nicht am echten Roboter überprüft.
      L2, L1, R1 und R2 liegen in Fahrtrichtung von links nach rechts.</p>
    <p><strong>Arbeitsauftrag</strong> Wähle das Szenario „Hindernis“ und das Beispiel „Abstand ausgeben“.
      Drehe den Roboter und starte das Programm erneut. Wie verändert sich der Ultraschallwert?</p>
  </ToolDialog>;
}

export type Selection<T extends string> = T | 'both';

interface VisibilityMenuProps<T extends string> {
  title: string;
  caption: string;
  icon: keyof typeof paths;
  options: readonly [T, T];
  value: Selection<T>;
  onChange: (selection: Selection<T>) => void;
  allowBoth?: boolean;
}

export function VisibilityMenu<T extends string>({ title, caption, icon, options, value,
  onChange, allowBoth = true }: VisibilityMenuProps<T>) {
  return <SettingsDropdown title={title} caption={caption} icon={icon}>
    {close => options.map((option, index) => <label key={option}>
      <input type="checkbox" checked={value === 'both' || value === option}
        disabled={value === option}
        onChange={() => {
          if (allowBoth) {
            onChange(value === 'both' ? options[1 - index] : 'both');
          } else {
            onChange(option);
            close();
          }
        }} />
      {option}
    </label>)}
  </SettingsDropdown>;
}
