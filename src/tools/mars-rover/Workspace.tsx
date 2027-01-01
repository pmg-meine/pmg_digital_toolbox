import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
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

type DebugView = {
  debug: boolean;
  setDebug: (visible: boolean) => void;
};
function ViewOptions({
  debug,
  setDebug,
  focus,
  canSplit,
  change,
}: DebugView & {
  focus: Focus;
  canSplit: boolean;
  change: (value: Focus) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (
        !(event.target instanceof Node) ||
        !root.current?.contains(event.target)
      )
        setOpen(false);
    }
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    window.addEventListener("blur", outside);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("blur", outside);
    };
  }, [open]);

  return (
    <div
      className="rover-view"
      ref={root}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        className="secondary-button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Ansicht
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="m3 6 5 5 5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
      </button>
      {open && (
        <div
          className="rover-view-options"
          role="group"
          aria-label="Sichtbare Bereiche"
        >
          {(["Programm", "Simulation"] as const).map((pane) => (
            <label key={pane}>
              <input
                type="checkbox"
                checked={focus === "Geteilt" || focus === pane}
                disabled={focus === pane}
                onChange={() => {
                  if (!canSplit) change(pane);
                  else if (focus === "Geteilt")
                    change(pane === "Programm" ? "Simulation" : "Programm");
                  else change("Geteilt");
                }}
              />
              {pane}
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={debug && focus !== "Simulation"}
              onChange={(event) => {
                if (focus === "Simulation")
                  change(canSplit ? "Geteilt" : "Programm");
                setDebug(event.target.checked);
              }}
            />
            Debugger
          </label>
        </div>
      )}
    </div>
  );
}

interface WorkspaceProps extends DebugView {
  stopped?: object;
  showingFrame: boolean;
  controls: ReactNode;
  program: ReactNode;
  simulation: ReactNode;
}

export function Workspace({
  stopped,
  debug,
  setDebug,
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
  useLayoutEffect(() => {
    if (stopped) {
      setPreferred((previous) =>
        previous === "Simulation"
          ? orientation
            ? "Geteilt"
            : "Programm"
          : previous,
      );
    }
  }, [stopped]);
  // On a phone, follow Act into the world until the user picks a pane.
  const compactFocus = showingFrame && !stopped ? "Simulation" : "Programm";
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
        <ViewOptions
          debug={debug}
          setDebug={setDebug}
          focus={focus}
          canSplit={!!orientation}
          change={setPreferred}
        />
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
