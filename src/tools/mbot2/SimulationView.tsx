import { useEffect, useId, useRef, useState, type PointerEvent, type Dispatch, type SetStateAction } from 'react';
import { RobotPlacement } from './RobotPlacement';
import { Icon } from './Controls';
import { robotModel, transform, type Pose } from './simulation';
import type { Point } from './environment';
import { formatHeading, type VisualizationProps } from './viewTypes';

export const minZoom = .5;
export const maxZoom = 4;

export function RobotGraphic() {
  const { length, width, wheelDiameter, trackWidth } = robotModel;
  const wheelWidth = width - trackWidth;
  return <g>
    {[-1, 1].map(side => <rect key={side}
      x={-wheelDiameter / 2} y={side * trackWidth / 2 - wheelWidth / 2}
      width={wheelDiameter} height={wheelWidth} rx={wheelWidth / 3} fill="#343342" />)}
    <rect x={-length / 2} y={-trackWidth / 2 + wheelWidth / 2}
      width={length} height={trackWidth - wheelWidth} rx={length * .12}
      fill="#3985b5" stroke="#1b4e73" strokeWidth=".35" />
    <rect x={-length * .33} y={-width * .27} width={length * .31} height={width * .54}
      rx={.6} fill="#252c38" />
    <rect x={-length * .29} y={-width * .21} width={length * .21} height={width * .42}
      rx={.3} fill="#b9e8f4" />
    <rect x={length * .28} y={-width * .32} width={length * .18} height={width * .64}
      rx={.7} fill="#34495e" />
    {[-1, 1].map(side => <circle key={side} cx={length * .40} cy={side * width * .18}
      r={width * .095} fill="#cbd5df" stroke="#566475" strokeWidth=".3" />)}
    <path d={`M ${length * .25} 0 L 0 ${-width * .18} V ${width * .18} Z`} fill="#f6c526" />
  </g>;
}

interface Props extends VisualizationProps {
  onPlace?: (pose: Pose) => boolean;
  zoom: number;
  onZoom: Dispatch<SetStateAction<number>>;
  pan: Point;
  onPan: Dispatch<SetStateAction<Point>>;
}

export function SimulationView({ environment, snapshot, path, overlays, zoom, onZoom, pan, onPan, onPlace }: Props) {
  const [selected, setSelected] = useState(false);
  const editable = !!onPlace;
  useEffect(() => {
    if (!editable) setSelected(false);
  }, [editable]);

  const gridId = useId();
  const pointers = useRef(new Map<number, Point>());
  const [dragging, setDragging] = useState(false);
  const { width, height } = environment;
  const headingDeg = snapshot.heading * 180 / Math.PI;
  const rayOrigin = transform(snapshot, snapshot.heading, robotModel.ultrasonicForward, 0);
  const viewWidth = width / zoom;
  const viewHeight = height / zoom;

  function pointerDown(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return;
    setSelected(false);
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    setDragging(true);
  }

  function pointerMove(event: PointerEvent<SVGSVGElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const current = { x: event.clientX, y: event.clientY };
    const screenMatrix = event.currentTarget.getScreenCTM();
    if (!screenMatrix) return;
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    pointers.current.set(event.pointerId, current);
    if (other) {
      const oldDistance = Math.hypot(previous.x - other.x, previous.y - other.y);
      const newDistance = Math.hypot(current.x - other.x, current.y - other.y);
      if (oldDistance > 0) onZoom(value => Math.max(minZoom, Math.min(maxZoom, value * newDistance / oldDistance)));
    } else {
      onPan(value => ({
        x: value.x - (current.x - previous.x) / screenMatrix.a,
        y: value.y - (current.y - previous.y) / screenMatrix.d,
      }));
    }
  }

  function pointerEnd(event: PointerEvent<SVGSVGElement>) {
    pointers.current.delete(event.pointerId);
    setDragging(pointers.current.size > 0);
  }

  function turn(degrees: number) {
    onPlace?.({ x: snapshot.x, y: snapshot.y, heading: snapshot.heading + degrees * Math.PI / 180 });
  }

  return <>
    <svg className={dragging ? 'mbot-map dragging' : 'mbot-map'}
      viewBox={`${pan.x + (width - viewWidth) / 2} ${pan.y + (height - viewHeight) / 2} ${viewWidth} ${viewHeight}`}
      style={{ aspectRatio: `${width} / ${height}` }}
      role="group" aria-label="2D-Karte verschieben"
      tabIndex={0} onPointerDown={pointerDown} onPointerMove={pointerMove}
      onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onLostPointerCapture={pointerEnd}
      onKeyDown={event => {
        const directions: Record<string, Point> = {
          ArrowLeft: { x: -5, y: 0 }, ArrowRight: { x: 5, y: 0 },
          ArrowUp: { x: 0, y: -5 }, ArrowDown: { x: 0, y: 5 },
        };
        const direction = directions[event.key];
        if (direction) {
          event.preventDefault();
          onPan(value => ({ x: value.x + direction.x / zoom, y: value.y + direction.y / zoom }));
        }
      }}>
      <defs>
        <pattern id={gridId} width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0 H0 V10" fill="none" stroke="#c5c5c5" strokeOpacity=".7" strokeWidth=".25" />
        </pattern>
      </defs>
      <g role="img" aria-label="Draufsicht auf den Roboter und das gewählte Szenario">
        <g aria-label="Boden">
          <rect width={width} height={height} fill="white" />
          <image href={environment.svgUrl} width={width} height={height} preserveAspectRatio="none" />
        </g>
        {overlays.grid && <rect width={width} height={height} fill={`url(#${gridId})`} />}
        <g fill="#555" stroke="#484848" strokeWidth=".4">
          {environment.obstacles.map((obstacle, index) => <rect key={index} x={obstacle.x} y={obstacle.y} width={obstacle.width} height={obstacle.height} />)}
          <rect width={width} height={height} fill="none" />
        </g>
        {overlays.zones && <g fill="none" stroke="#176b38" strokeWidth=".5" strokeDasharray="1.5 1">
          {Object.entries(environment.zones ?? {}).map(([id, zone]) => <rect key={id} {...zone}>
            <title>{id}</title>
          </rect>)}
        </g>}
        {overlays.trajectory && <polyline points={path.map(point => `${point.x},${point.y}`).join(' ')}
          fill="none" stroke="#3578bb" strokeWidth=".4" />}
        <g transform={`translate(${snapshot.x} ${snapshot.y}) rotate(${headingDeg})`}>
          <RobotGraphic />
          {overlays.footprint && <rect x={-robotModel.length / 2} y={-robotModel.width / 2}
            width={robotModel.length} height={robotModel.width}
            fill="none" stroke="#e65c00" strokeWidth=".4" />}
        </g>
        {overlays.rays && <g stroke="#e09a00" strokeWidth=".25">
          {snapshot.rays.map((point, index) => <line key={index} x1={rayOrigin.x} y1={rayOrigin.y} x2={point.x} y2={point.y} />)}
        </g>}
        {overlays.sensors && <g stroke="#343342" strokeWidth=".12">
          {snapshot.sensors.map((sensor, index) => <circle key={index}
            cx={sensor.position.x} cy={sensor.position.y} r=".45" fill={sensor.line ? '#f6c526' : '#ee4788'} />)}
        </g>}
      </g>
      {onPlace && <RobotPlacement pose={snapshot} zoom={zoom} selected={selected}
        onPlace={onPlace} onSelect={setSelected} />}
    </svg>
    {selected && onPlace && <div className="mbot-heading" data-bottom={snapshot.y < pan.y + height / 2}>
      <button aria-label="15° nach links drehen" onClick={() => turn(-15)}><Icon name="turnLeft" /></button>
      <span>{formatHeading(snapshot.heading)}</span>
      <button aria-label="15° nach rechts drehen" onClick={() => turn(15)}><Icon name="turnRight" /></button>
      <button aria-label="Auswahl aufheben" onClick={() => setSelected(false)}><Icon name="close" /></button>
    </div>}
  </>;
}
