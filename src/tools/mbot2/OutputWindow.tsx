import { createContext, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Icon } from './Controls';

export const WindowMode = createContext<'docked' | 'floating' | 'fullscreen'>('docked');

interface WindowProps {
  floating: boolean;
  onClose: () => void;
  children: ReactNode;
}

type Offset = { x: number; y: number };
type Corner = 'topLeft' | 'bottomRight';
type Action = 'move' | Corner;
type Drag = Offset & { pointerId: number; rect: DOMRect; action: Action };

const arrows: Record<string, Offset> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
};

// Keep the opposite corner fixed and leave room for the controls and map.
function resize(rect: DOMRect, corner: Corner, dx: number, dy: number) {
  const fromStart = corner === 'topLeft';
  const maxWidth = fromStart ? rect.right : document.documentElement.clientWidth - rect.left;
  const maxHeight = fromStart ? rect.bottom : document.documentElement.clientHeight - rect.top;
  // A small viewport can already be narrower or shorter than the usual minimum.
  const minWidth = Math.min(176, rect.width);
  const minHeight = Math.min(164, rect.height);
  const width = Math.min(maxWidth, Math.max(minWidth, rect.width + (fromStart ? -dx : dx)));
  const height = Math.min(maxHeight, Math.max(minHeight, rect.height + (fromStart ? -dy : dy)));
  const x = fromStart ? rect.right - width : rect.left;
  const y = fromStart ? rect.bottom - height : rect.top;
  return { position: { x, y }, size: { width, height } };
}

/** Keep the same output mounted as it moves between the split and floating layouts. */
export function OutputWindow({ floating, onClose, children }: WindowProps) {
  const panel = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const fullscreenButton = useRef<HTMLButtonElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const drag = useRef<Drag | null>(null);
  const [position, setPosition] = useState<Offset | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  useLayoutEffect(() => {
    if (floating) handle.current?.focus({ preventScroll: true });
    else setFullscreen(false);
    return () => { drag.current = null; };
  }, [floating]);

  function toggleFullscreen() {
    drag.current = null;
    setFullscreen(!fullscreen);
    fullscreenButton.current?.focus({ preventScroll: true });
  }

  function adjust(action: Action, rect: DOMRect, dx: number, dy: number) {
    if (action === 'move') {
      setPosition({ x: rect.left + dx, y: rect.top + dy });
      return;
    }
    const next = resize(rect, action, dx, dy);
    setPosition(next.position);
    setSize(next.size);
  }

  function beginDrag(event: PointerEvent<HTMLDivElement>, action: Action) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    drag.current = {
      action, pointerId: event.pointerId, rect: panel.current!.getBoundingClientRect(),
      x: event.clientX, y: event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (start?.pointerId !== event.pointerId) return;
    adjust(start.action, start.rect, event.clientX - start.x, event.clientY - start.y);
  }

  function adjustByKey(event: KeyboardEvent<HTMLDivElement>, action: Action) {
    const direction = arrows[event.key];
    if (!direction) return;
    event.preventDefault();
    event.stopPropagation();
    const step = event.shiftKey ? 50 : 10;
    adjust(action, panel.current!.getBoundingClientRect(), step * direction.x, step * direction.y);
  }

  function interaction(action: Action) {
    return {
      tabIndex: 0,
      role: 'group',
      'aria-description': 'Mit den Pfeiltasten verschieben, mit Umschalt in größeren Schritten.',
      onPointerDown: (event: PointerEvent<HTMLDivElement>) => beginDrag(event, action),
      onPointerMove: move,
      onLostPointerCapture: () => { drag.current = null; },
      onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => adjustByKey(event, action),
    };
  }

  function grip(corner: Corner) {
    const label = corner === 'topLeft' ? 'oben links' : 'unten rechts';
    return <div {...interaction(corner)} className="mbot-window-grip" data-corner={corner}
      aria-label={`Fenstergröße ändern (${label})`} title="Größe durch Ziehen oder mit den Pfeiltasten ändern">
      <Icon name="resize" />
    </div>;
  }

  // CSS clamps the displayed bounds on rotation without discarding the preferred size.
  const windowStyle = floating && position ? {
    left: `clamp(0px, ${position.x}px, 100% - var(--window-width))`,
    top: `clamp(0px, ${position.y}px, 100% - var(--window-height))`,
    '--window-width': size ? `min(100%, ${size.width}px)` : undefined,
    '--window-height': size ? `min(100%, ${size.height}px)` : undefined,
  } : undefined;

  const mode = !floating ? 'docked' : fullscreen ? 'fullscreen' : 'floating';
  const fullscreenLabel = fullscreen ? 'Vollbild im Simulationsfenster verlassen' : 'Vollbild im Simulationsfenster';
  return <div ref={panel} className={floating ? 'mbot-pane mbot-floating' : 'mbot-pane'}
    role={floating ? 'dialog' : undefined} aria-label={floating ? 'Simulationsfenster' : undefined}
    style={windowStyle}
    onKeyDown={event => {
      if (floating && event.key === 'Escape') {
        event.stopPropagation();
        if (fullscreen) toggleFullscreen();
        else onClose();
      }
    }}>
    {floating && <div className="mbot-window-header" data-fullscreen={fullscreen}>
      {grip('topLeft')}
      <div ref={handle} className="mbot-window-handle" {...interaction('move')}
        aria-label="Simulationsfenster verschieben" title="Ziehen oder mit den Pfeiltasten verschieben">
        <Icon name="move" /> <span>Simulation</span>
      </div>
      <button ref={fullscreenButton} aria-label={fullscreenLabel} title={fullscreenLabel} onClick={toggleFullscreen}>
        <Icon name={fullscreen ? 'restore' : 'expand'} />
      </button>
      {!fullscreen && <button aria-label="Simulationsfenster schließen" title="Schließen (Esc)" onClick={onClose}>
        <Icon name="close" />
      </button>}
    </div>}
    <WindowMode.Provider value={mode}>{children}</WindowMode.Provider>
    {floating && !fullscreen && grip('bottomRight')}
  </div>;
}
