import { useId, useLayoutEffect, useRef } from "react";
import { Artwork } from "./Artwork";
import type { Piece, selectionRect } from "./layout";
import { displayLeft, height, paintTextures, width } from "./renderer";
import type { Textures } from "./textures";
import { CELL_SIZE, WORLD_COLUMNS, WORLD_ROWS } from "./world";

function Terrain() {
  const id = useId();
  return (
    <>
      <defs>
        <pattern id={id} width="200" height="200" patternUnits="userSpaceOnUse">
          <path fill="#eec59a" d="M0 0H200V200H0Z" />
          <g fill="#bf7646" opacity=".33">
            <circle cx="13" cy="81" r="2" />
            <circle cx="20" cy="84" r="1.3" />
            <circle cx="130" cy="36" r="1.8" />
            <circle cx="65" cy="160" r="1.5" />
            <path d="M171 113l6 -3 4 3 -7 2ZM84 65l3 -4 5 2 -4 3ZM33 134l5 -3 4 3Z" />
          </g>
          <path
            d="M61 27l9 -2M120 144l12 -3M159 182l8 -2M175 178l4 -1M17 109l6 -2"
            stroke="#fff4cc"
            strokeWidth="2.5"
            opacity=".5"
            strokeLinecap="round"
          />
        </pattern>
      </defs>
      <rect width={width} height={height} fill={`url(#${id})`} />
      <g stroke="#c68e65" strokeWidth="1.25" shapeRendering="crispEdges">
        {Array.from({ length: WORLD_COLUMNS - 1 }, (_, i) => (
          <path key={i} d={`M${(i + 1) * CELL_SIZE} 0V${height}`} />
        ))}
        {Array.from({ length: WORLD_ROWS - 1 }, (_, i) => (
          <path key={i} d={`M0 ${(i + 1) * CELL_SIZE}H${width}`} />
        ))}
      </g>
      <rect width={width} height={CELL_SIZE} fill="#f8dcb9" />
      <path d={`M0 ${CELL_SIZE}H${width}`} stroke="#b77950" strokeWidth="2" />
    </>
  );
}

function TextureLayer({
  pieces,
  textures,
}: {
  pieces: Piece[];
  textures: Textures;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (context) paintTextures(context, pieces, textures);
  }, [pieces, textures]);
  return (
    <canvas aria-hidden="true" ref={canvas} width={width} height={height} />
  );
}

export function WorldView({
  pieces,
  textures,
  message,
  selected,
  rectangle,
}: {
  pieces: Piece[];
  textures?: Textures;
  message: string;
  selected: Piece[];
  rectangle?: ReturnType<typeof selectionRect>;
}) {
  return (
    <>
      {textures && <TextureLayer pieces={pieces} textures={textures} />}
      <svg
        role="img"
        aria-label="Marslandschaft mit 16 Spalten und 12 Zeilen"
        viewBox={`0 0 ${width} ${height}`}
      >
        {!textures && <Terrain />}
        {pieces.map((piece) => (
          <g
            key={piece.id}
            data-actor={piece.kind}
            transform={`translate(${piece.x * CELL_SIZE} ${piece.y * CELL_SIZE})`}
          >
            {!textures && (
              <g
                transform={
                  piece.kind === "rover"
                    ? `rotate(${piece.rotation} 25 25)`
                    : undefined
                }
              >
                <Artwork
                  kind={piece.kind}
                  red={piece.kind === "rock" && piece.color === "rot"}
                />
              </g>
            )}
          </g>
        ))}
        <text
          x={displayLeft + 10}
          y={CELL_SIZE / 2}
          dominantBaseline="central"
          fontSize="25"
          fill="#301e14"
        >
          {message}
        </text>
        {rectangle && (
          <rect
            className="rover-marquee"
            x={rectangle.x * CELL_SIZE + 2}
            y={rectangle.y * CELL_SIZE + 2}
            width={rectangle.width * CELL_SIZE - 4}
            height={rectangle.height * CELL_SIZE - 4}
            fill="#431273"
            fillOpacity=".12"
            stroke="#431273"
            strokeWidth="3"
            strokeDasharray="9 5"
          />
        )}
        {selected.map((piece) => (
          <g
            key={piece.id}
            pointerEvents="none"
            transform={`translate(${piece.x * CELL_SIZE} ${piece.y * CELL_SIZE})`}
            fill="none"
          >
            <rect
              x="1"
              y="1"
              width="48"
              height="48"
              rx="5"
              stroke="white"
              strokeWidth="6"
            />
            <rect
              x="1"
              y="1"
              width="48"
              height="48"
              rx="5"
              stroke="#431273"
              strokeWidth="3.5"
            />
          </g>
        ))}
      </svg>
    </>
  );
}
