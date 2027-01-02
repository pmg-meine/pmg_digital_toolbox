import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { robotModel, type Pose } from './simulation';
import type { Point } from './environment';

type Drag = { pointerId: number; offset: Point; rotate: boolean };

interface Props {
  pose: Pose;
  selected: boolean;
  onSelect: (selected: boolean) => void;
  onPlace: (pose: Pose) => boolean;
  zoom: number;
}

// Convert through the SVG transform so letterboxing, zoom and pan all apply.
function worldPoint(event: PointerEvent<SVGGElement>) {
  const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
  if (!matrix) return;
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
}

export function RobotPlacement({ pose, selected, onSelect, onPlace, zoom }: Props) {
  const group = useRef<SVGGElement>(null);
  const drag = useRef<Drag | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [pixel, setPixel] = useState(1);
  const { x, y, heading } = pose;
  const halfLength = robotModel.length / 2;
  const halfWidth = robotModel.width / 2;

  useLayoutEffect(() => {
    const svg = group.current!.ownerSVGElement!;
    function measure() {
      const scale = svg.getScreenCTM?.()?.a;
      if (scale) setPixel(1 / scale);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [zoom]);

  function begin(event: PointerEvent<SVGGElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    const point = worldPoint(event);
    if (!point) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rotate = (event.target as Element).closest('[data-rotate]') !== null;
    drag.current = { pointerId: event.pointerId, offset: { x: point.x - x, y: point.y - y }, rotate };
    setBlocked(false);
    onSelect(true);
  }

  function move(event: PointerEvent<SVGGElement>) {
    const gesture = drag.current;
    if (gesture?.pointerId !== event.pointerId) return;
    const point = worldPoint(event);
    if (!point) return;
    if (gesture.rotate) {
      // Unwrap across ±π so the relative gyro follows the short turn.
      const delta = Math.atan2(point.y - y, point.x - x) - heading;
      const next = heading + Math.atan2(Math.sin(delta), Math.cos(delta));
      setBlocked(!onPlace({ x, y, heading: next }));
    } else {
      setBlocked(!onPlace({ x: point.x - gesture.offset.x, y: point.y - gesture.offset.y, heading }));
    }
  }

  function end(event: PointerEvent<SVGGElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setBlocked(false);
  }

  function keyDown(event: KeyboardEvent<SVGGElement>) {
    const directions: Record<string, Point> = {
      ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
      ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
    };
    const direction = directions[event.key];
    if (direction) {
      onSelect(true);
      const next = event.shiftKey && direction.x
        ? { x, y, heading: heading + direction.x * Math.PI / 36 }
        : { x: x + direction.x, y: y + direction.y, heading };
      setBlocked(!onPlace(next));
    } else if (event.key === 'Enter' || event.key === ' ') {
      onSelect(!selected);
    } else if (event.key === 'Escape') {
      onSelect(false);
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  const hitWidth = Math.max(robotModel.length, 44 * pixel);
  const hitHeight = Math.max(robotModel.width, 44 * pixel);
  const handleX = hitWidth / 2 + 30 * pixel;
  return <g ref={group} transform={`translate(${x} ${y}) rotate(${heading * 180 / Math.PI})`}
    className="mbot-placement" tabIndex={0} role="button" aria-pressed={selected}
    aria-label="Roboter positionieren" aria-description="Pfeiltasten zum Verschieben, Umschalt und Pfeil links oder rechts zum Drehen."
    onClick={event => { if (event.detail === 0) onSelect(!selected); }}
    onPointerDown={begin} onPointerMove={move} onLostPointerCapture={end}
    onPointerUp={end} onPointerCancel={end} onKeyDown={keyDown}>
    <title>Roboter ziehen und mit dem Griff drehen</title>
    <rect x={-hitWidth / 2} y={-hitHeight / 2} width={hitWidth} height={hitHeight} fill="transparent" />
    {selected && <g stroke={blocked ? '#bb2439' : '#431273'} strokeWidth={2 * pixel} fill="none">
      <rect x={-halfLength - pixel * 3} y={-halfWidth - pixel * 3}
        width={robotModel.length + pixel * 6} height={robotModel.width + pixel * 6} rx={4 * pixel} />
      <line x1={halfLength + pixel * 3} x2={handleX} pointerEvents="none" />
      <g transform={`translate(${handleX} 0) scale(${pixel})`} data-rotate="" strokeWidth="2">
        <title>Fahrtrichtung durch Ziehen ändern</title>
        <circle r="22" fill="transparent" stroke="none" />
        <circle r="13" fill="white" />
        <path d="M-6 0H6M1 -5L6 0 1 5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </g>}
  </g>;
}
