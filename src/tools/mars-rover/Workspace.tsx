import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Group, Panel, Separator, useGroupRef } from "react-resizable-panels";

type Orientation = "horizontal" | "vertical";
type Focus = "Programm" | "Geteilt" | "Simulation";

const minimum = { horizontal: 320, vertical: 280 };
const divider = 16;

export function orientationFor(
  width: number,
  height: number,
): Orientation | null {
  const across = width >= 2 * minimum.horizontal + divider;
  const stacked = height >= 2 * minimum.vertical + divider && width >= 470;
  if (stacked && (height > width || !across)) return "vertical";
  return across ? "horizontal" : null;
}

interface WorkspaceProps {
  showingFrame: boolean;
  controls: ReactNode;
  program: ReactNode;
  simulation: ReactNode;
}

export function Workspace({
  controls,
  program,
  simulation,
  showingFrame,
}: WorkspaceProps) {
  const space = useRef<HTMLDivElement>(null);
  const group = useGroupRef();
  const sizes = useRef({ horizontal: 50, vertical: 50 });
  const [orientation, setOrientation] = useState<Orientation | null>(
    "horizontal",
  );
  const [preferred, setPreferred] = useState<Focus>("Geteilt");
  // On a phone, follow Act into the world until the user picks a pane.
  const compactFocus = showingFrame ? "Simulation" : "Programm";
  const focus =
    !orientation && preferred === "Geteilt" ? compactFocus : preferred;
  const split = focus === "Geteilt";
  const direction = orientation ?? "horizontal";
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setOrientation(orientationFor(width, height));
    });
    observer.observe(space.current!);
    return () => observer.disconnect();
  }, []);

  function resize(program: number) {
    group.current?.setLayout({ program, simulation: 100 - program });
  }
  useLayoutEffect(() => {
    resize(
      focus === "Geteilt"
        ? sizes.current[direction]
        : focus === "Programm"
          ? 100
          : 0,
    );
  }, [focus, direction]);
  return (
    <>
      <div className="rover-toolbar">
        {controls}
        <div className="rover-switch" role="group" aria-label="Arbeitsbereich">
          {(["Programm", "Geteilt", "Simulation"] as const).map((mode) => (
            <button
              key={mode}
              disabled={!orientation && mode === "Geteilt"}
              aria-pressed={focus === mode}
              onClick={() => setPreferred(mode)}
            >
              {mode}
            </button>
          ))}
          <button
            title="Gleichmäßig aufteilen"
            aria-label="Gleichmäßig aufteilen"
            disabled={!orientation}
            onClick={() => {
              sizes.current[direction] = 50;
              setPreferred("Geteilt");
              if (split) resize(50);
            }}
          >
            50/50
          </button>
        </div>
      </div>
      <div className="rover-space" ref={space}>
        <Group
          orientation={direction}
          groupRef={group}
          disabled={!split}
          resizeTargetMinimumSize={{ fine: divider, coarse: 32 }}
          onLayoutChanged={(layout, meta) => {
            if (split && meta.isUserInteraction)
              sizes.current[direction] = (
                meta.requestedLayout ?? layout
              ).program;
          }}
        >
          <Panel
            id="program"
            className="rover-pane"
            minSize={split ? minimum[direction] : 0}
            inert={focus === "Simulation"}
            aria-label="Programm"
          >
            {program}
          </Panel>
          <Separator
            aria-label="Größe der Programmierfläche"
            className="rover-divider"
            disabled={!split}
            hidden={!split}
            style={{ flexBasis: divider }}
          />
          <Panel
            id="simulation"
            className="rover-pane"
            minSize={split ? minimum[direction] : 0}
            inert={focus === "Programm"}
            aria-label="Simulation"
          >
            {simulation}
          </Panel>
        </Group>
      </div>
    </>
  );
}
