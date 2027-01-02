import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

interface Size { width: number; height: number }
interface Geometry { left: number; top: number; width: number }

// Fixed-height header, LEDs and controller, less the screen's horizontal inset.
const extraHeight = 210;
const minimum = 240;

function clamp(value: number, max: number) {
  return Math.max(0, Math.min(value, max));
}

export function fitWindow(bounds: Size, saved?: Geometry, maximized = false) {
  const max = Math.min(bounds.width, Math.max(minimum, bounds.height - extraHeight));
  const width = maximized ? max : Math.min(max, Math.max(minimum, saved?.width ?? 284));
  const right = bounds.width - width;
  const bottom = bounds.height - width - extraHeight;
  const left = maximized ? right / 2 : clamp(saved?.left ?? right - 12, right);
  const top = maximized ? bottom / 2 : clamp(saved?.top ?? 60, bottom);
  return { left, top: Math.max(0, top), width };
}

export function useWindow() {
  const anchor = useRef<HTMLSpanElement>(null);
  const [bounds, setBounds] = useState<Size>({ width: 0, height: 0 });
  const [saved, save] = useState<Geometry>();
  const [maximized, maximize] = useState(false);
  const drag = useRef<{ id: number; rect: Geometry; x: number; y: number } | null>(null);
  const rect = fitWindow(bounds, saved, maximized);

  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setBounds(entry.contentRect));
    observer.observe(anchor.current!.parentElement!);
    return () => observer.disconnect();
  }, []);

  function adjust(resize: boolean, start: Geometry, dx: number, dy: number) {
    if (resize) {
      const right = start.left + start.width;
      const delta = Math.abs(dx) > Math.abs(dy) ? -dx : dy;
      const width = Math.min(right, bounds.height - start.top - extraHeight, Math.max(minimum, start.width + delta));
      if (width >= minimum) save({ left: right - width, top: start.top, width });
    } else {
      save(fitWindow(bounds, { ...start, left: start.left + dx, top: start.top + dy }));
    }
  }

  function handle(resize: boolean) {
    const label = resize ? 'CyberPi-Größe ändern' : 'CyberPi verschieben';
    return {
      'aria-label': label,
      title: label + ' durch Ziehen oder mit den Pfeiltasten',
      disabled: maximized,
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (event.button !== 0 || drag.current) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, rect, x: event.clientX, y: event.clientY };
      },
      onPointerMove(event: PointerEvent<HTMLButtonElement>) {
        const start = drag.current;
        if (start?.id === event.pointerId) adjust(resize, start.rect, event.clientX - start.x, event.clientY - start.y);
      },
      onLostPointerCapture() { drag.current = null; },
      onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
        const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
        if (!dx && !dy) return;
        event.preventDefault();
        event.stopPropagation();
        adjust(resize, rect, dx * 10, dy * 10);
      },
    };
  }

  function reset() {
    save(undefined);
    maximize(false);
  }

  return { rect, anchor, handle, maximized, maximize, reset, drag };
}
