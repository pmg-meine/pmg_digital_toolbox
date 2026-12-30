import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Group, Panel, Separator, useGroupRef } from 'react-resizable-panels';
import { OutputWindow } from './OutputWindow';
import { Help, Icon, Switcher } from './Controls';

type Focus = 'Programm' | 'Geteilt' | 'Simulation';
type Direction = 'horizontal' | 'vertical';

const minimum = { horizontal: 340, vertical: 300 };
const divider = 16;

export function splitDirection(width: number, height: number): Direction | null {
  const across = width >= 2 * minimum.horizontal + divider && height >= minimum.vertical;
  const down = height >= 2 * minimum.vertical + divider && width >= 520;
  if (down && (height > width || !across)) return 'vertical';
  return across ? 'horizontal' : null;
}

interface WorkspaceProps {
  toolbar: ReactNode;
  programming: boolean;
  editor: ReactNode;
  output: (visible: boolean) => ReactNode;
}

export function Workspace({ toolbar, programming, editor, output }: WorkspaceProps) {
  const space = useRef<HTMLDivElement>(null);
  const group = useGroupRef();
  const preferences = useRef({ horizontal: 50, vertical: 50 });
  const [direction, setDirection] = useState<Direction | null>('horizontal');
  const [preferred, setPreferred] = useState<Focus>('Geteilt');
  const orientation = direction ?? 'horizontal';
  const availableFocus = direction || preferred !== 'Geteilt' ? preferred : 'Programm';
  const focus = programming ? availableFocus : 'Simulation';
  const split = focus === 'Geteilt';
  const programOnly = focus === 'Programm';
  const [windowOpen, setWindowOpen] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const floating = programOnly && windowOpen;
  const outputVisible = !programOnly || floating;

  useLayoutEffect(() => {
    if (!programOnly) setWindowOpen(false);
    if (restoreFocus.current) {
      launcher.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
    }
  }, [programOnly, floating]);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setDirection(splitDirection(width, height));
    });
    observer.observe(space.current!);
    return () => observer.disconnect();
  }, []);

  function applySplit(percent: number) {
    group.current?.setLayout({ editor: percent, output: 100 - percent });
  }

  useLayoutEffect(() => {
    if (focus === 'Geteilt') applySplit(preferences.current[orientation]);
    else applySplit(focus === 'Programm' ? 100 : 0);
  }, [orientation, focus]);

  function equalize() {
    preferences.current[orientation] = 50;
    setPreferred('Geteilt');
    if (split) applySplit(50);
  }

  return <>
    <div className="mbot-toolbar">
      {toolbar}
      {programming && <div className="mbot-layout-options">
        <Switcher label="Arbeitsbereich" options={['Programm', 'Geteilt', 'Simulation']} value={focus}
          icons={{ Programm: 'program', Geteilt: 'split', Simulation: 'simulation' }}
          disabled={direction ? undefined : 'Geteilt'} onChange={setPreferred} />
        <button title="Gleichmäßig aufteilen" aria-label="Gleichmäßig aufteilen" disabled={!direction}
          onClick={equalize}><Icon name="equal" /><span>50/50</span></button>
      </div>}
      <Help />
    </div>
    <div className="mbot-space" ref={space}>
      <Group orientation={orientation} groupRef={group} disabled={!split}
        resizeTargetMinimumSize={{ fine: divider, coarse: 32 }}
        onLayoutChanged={(layout, meta) => {
          if (split && meta.isUserInteraction) {
            preferences.current[orientation] = (meta.requestedLayout ?? layout).editor;
          }
        }}>
        <Panel id="editor" minSize={split ? minimum[orientation] : 0} inert={focus === 'Simulation'}
          className="mbot-pane" aria-label="Programm">
          {editor}
        </Panel>
        <Separator aria-label="Größe der Programmierfläche" className="mbot-divider"
          disabled={!split} hidden={!split} style={{ flexBasis: divider }} />
        <Panel id="output" minSize={split ? minimum[orientation] : 0} inert={!outputVisible} aria-label="Simulation">
          <OutputWindow floating={floating} onClose={() => {
            restoreFocus.current = true;
            setWindowOpen(false);
          }}>
            {output(outputVisible)}
          </OutputWindow>
        </Panel>
      </Group>
      {programOnly && !floating && <button ref={launcher} className="primary-button mbot-launcher"
        aria-label="Simulationsfenster öffnen" aria-haspopup="dialog"
        onClick={() => setWindowOpen(true)}>
        <Icon name="window" /> Simulation
      </button>}
    </div>
  </>;
}
