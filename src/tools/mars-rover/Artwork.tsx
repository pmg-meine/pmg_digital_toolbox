import type { Brush } from "./layout";

// All actor artwork is drawn in the same 50 × 50 tile coordinates as the board.
function Rover() {
  return (
    <g strokeLinejoin="round">
      <path d="M7 14H40V36H7Z" fill="#283440" />
      {[5, 37].map((y) => (
        <g key={y} transform={`translate(0 ${y})`}>
          {[6, 19, 32].map((x) => (
            <g key={x} transform={`translate(${x} 0)`}>
              <rect width="11" height="8" rx="2" fill="#202c39" />
              <path d="M3 2V6M7 2V6" stroke="#647383" strokeWidth="1.5" />
            </g>
          ))}
        </g>
      ))}
      <path
        d="M5 12H34L42 18V32L34 38H5Z"
        fill="#fff5df"
        stroke="#253746"
        strokeWidth="2.5"
      />
      <rect x="8" y="15" width="13" height="20" rx="2" fill="#205579" />
      <path
        d="M14.5 16V34M9 22H20M9 28H20"
        stroke="#84bfd6"
        strokeWidth="1.3"
      />
      <path d="M26 16L37 25L26 34Z" fill="#253746" />
      <path
        d="M41 19H46V31H41Z"
        fill="#ffb331"
        stroke="#253746"
        strokeWidth="2"
      />
    </g>
  );
}

function Hill() {
  return (
    <g strokeLinejoin="round">
      <path
        d="M3 40L11 21L17 19L23 7L31 11L39 26L44 30L48 40L33 44L12 43Z"
        fill="#804329"
        stroke="#693820"
        strokeWidth="2"
      />
      <path d="M4 39L12 22L18 20L24 8L22 23L13 34Z" fill="#e69a5e" />
      <path d="M24 8L30 12L37 26L30 23L22 23Z" fill="#bd663d" />
      <path d="M10 40L22 23L30 23L25 29L22 38Z" fill="#ce7846" />
      <path d="M24 39L31 26L36 27L43 32L46 39L34 41Z" fill="#a05230" />
      <path d="M4 40L13 34L22 38L29 37L35 42L13 42Z" fill="#693820" />
      <path d="M18 20L24 8L30 12L25 13L23 17Z" fill="#ffd29a" />
    </g>
  );
}

function Rock({ red }: { red: boolean }) {
  const [shadow, base, facet, light] = red
    ? ["#702d24", "#ae4432", "#e26949", "#ffac73"]
    : ["#193e58", "#215e84", "#4094b9", "#89d5e0"];
  return (
    <g strokeLinejoin="round">
      <ellipse cx="25" cy="37" rx="18" ry="4" fill="#76381e" opacity=".22" />
      <path
        d="M8 31L13 18L25 10L37 15L42 29L36 37L20 39Z"
        fill={base}
        stroke={shadow}
        strokeWidth="2.5"
      />
      <path d="M10 30L14 19L25 11L27 20L20 28Z" fill={facet} />
      <path d="M14 19L25 11L36 16L27 20Z" fill={light} />
      <path d="M20 28L32 25L36 16L41 29L35 36L20 38Z" fill={shadow} />
      <path d="M20 28L27 20L36 16L32 25Z" fill={base} />
    </g>
  );
}

function Marker() {
  return (
    <g strokeLinejoin="round">
      <rect
        x="3"
        y="3"
        width="44"
        height="44"
        rx="6"
        fill="none"
        stroke="#fff9ed"
        strokeWidth="6"
      />
      <rect
        x="3"
        y="3"
        width="44"
        height="44"
        rx="6"
        fill="none"
        stroke="#b42531"
        strokeWidth="3.5"
      />
      <path
        d="M17 38V12L36 19L17 26"
        fill="#db3040"
        stroke="#fff9ed"
        strokeWidth="5"
      />
      <path
        d="M17 38V12L36 19L17 26"
        fill="#db3040"
        stroke="#9e1927"
        strokeWidth="3"
      />
    </g>
  );
}

export function Artwork({ kind, red = false }: { kind: Brush; red?: boolean }) {
  switch (kind) {
    case "rover":
      return <Rover />;
    case "hill":
      return <Hill />;
    case "rock":
      return <Rock red={red} />;
    case "marker":
      return <Marker />;
    case "select":
      return (
        <path
          d="M9 5L42 25L28 27L36 41L29 45L21 31L12 42Z"
          fill="currentColor"
        />
      );
    case "remove":
      return (
        <path
          d="M6 30L29 6L45 22L24 43H19ZM16 20L32 36M22 43H45"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      );
  }
}
