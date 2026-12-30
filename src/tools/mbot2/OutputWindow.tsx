import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Icon } from './Controls';

interface WindowProps {
  floating: boolean;
  onClose: () => void;
  children: ReactNode;
}

type Offset = { x: number; y: number };

const arrows: Record<string, Offset> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
};

/** Keep the same output mounted as it moves between the split and floating layouts. */
export function OutputWindow({ floating, onClose, children }: WindowProps) {
  const panel = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef<(Offset & { pointerId: number }) | null>(null);
  const [position, setPosition] = useState<Offset | null>(null);

  useLayoutEffect(() => {
    if (floating) handle.current?.focus({ preventScroll: true });
    return () => { drag.current = null; };
  }, [floating]);

  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    const rect = panel.current!.getBoundingClientRect();
    drag.current = { pointerId: event.pointerId, x: event.clientX - rect.left, y: event.clientY - rect.top };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const offset = drag.current;
    if (offset?.pointerId !== event.pointerId) return;
    setPosition({ x: event.clientX - offset.x, y: event.clientY - offset.y });
  }

  function moveByKey(event: KeyboardEvent<HTMLDivElement>) {
    const direction = arrows[event.key];
    if (!direction) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = panel.current!.getBoundingClientRect();
    const step = event.shiftKey ? 50 : 10;
    setPosition({ x: rect.left + step * direction.x, y: rect.top + step * direction.y });
  }

  return <div ref={panel} className={floating ? 'mbot-pane mbot-floating' : 'mbot-pane'}
    role={floating ? 'dialog' : undefined} aria-label={floating ? 'Simulationsfenster' : undefined}
    style={floating && position ? {
      left: `clamp(0px, ${position.x}px, 100% - var(--window-width))`,
      top: `clamp(0px, ${position.y}px, 100% - var(--window-height))`,
    } : undefined}
    onKeyDown={event => {
      if (floating && event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    }}>
    {floating && <div className="mbot-window-header">
      <div ref={handle} className="mbot-window-handle" tabIndex={0} role="group"
        aria-label="Simulationsfenster verschieben" aria-description="Mit den Pfeiltasten verschieben, mit Umschalt in größeren Schritten."
        title="Ziehen oder mit den Pfeiltasten verschieben" onKeyDown={moveByKey}
        onPointerDown={beginDrag} onPointerMove={move}
        onLostPointerCapture={() => { drag.current = null; }}>
        <Icon name="move" /> Simulation
      </div>
      <button aria-label="Simulationsfenster schließen" title="Schließen (Esc)" onClick={onClose}>
        <Icon name="close" />
      </button>
    </div>}
    {children}
  </div>;
}
