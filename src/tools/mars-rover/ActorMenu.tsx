import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { palette, type Piece } from "./layout";
import type { RoverWorld } from "./world";
import { commands, queries, type ManualCommand } from "./manual";

export type MenuTarget = { piece: Piece; clientX: number; clientY: number };

interface MenuProps {
  target: MenuTarget;
  selection: Piece[];
  world?: RoverWorld;
  edit?: {
    move: () => void;
    duplicate: () => void;
    rotate: (direction: "links" | "rechts") => void;
    remove: () => void;
  };
  control?: (command: ManualCommand) => void;
  close: () => void;
}

export function ActorMenu({
  target,
  selection,
  world,
  edit,
  control,
  close,
}: MenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<Element | null>(null);
  const { piece, clientX, clientY } = target;
  const rover =
    piece.kind === "rover" || selection.some((item) => item.kind === "rover");
  const label =
    selection.length > 1
      ? selection.length + " Objekte"
      : palette[piece.kind] + " (" + piece.x + ", " + piece.y + ")";
  const [result, setResult] = useState<{
    name: string;
    value: number | boolean;
  }>();
  const tooltipId = useId();

  function action(label: string, run: () => void) {
    return (
      <button
        key={label}
        role="menuitem"
        tabIndex={-1}
        onClick={() => {
          close();
          run();
        }}
      >
        {label}
      </button>
    );
  }

  useLayoutEffect(() => {
    const menu = ref.current!;
    if (!menu.contains(document.activeElement))
      previousFocus.current = document.activeElement;
    function position() {
      menu.style.left =
        Math.max(
          8,
          Math.min(clientX, window.innerWidth - menu.offsetWidth - 8),
        ) + "px";
      menu.style.top =
        Math.max(
          8,
          Math.min(clientY, window.innerHeight - menu.offsetHeight - 8),
        ) + "px";
    }
    function outside(event: Event) {
      if (!menu.contains(event.target as Node)) close();
    }
    position();
    menu.querySelector("button")?.focus({ preventScroll: true });
    window.addEventListener("resize", position);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
    };
  }, [clientX, clientY, close]);

  return createPortal(
    <div
      ref={ref}
      className="rover-menu"
      role="menu"
      aria-label={label}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
          if (previousFocus.current instanceof HTMLElement)
            previousFocus.current.focus({ preventScroll: true });
          return;
        }
        const items = Array.from(ref.current!.querySelectorAll("button"));
        const index = items.indexOf(
          document.activeElement as HTMLButtonElement,
        );
        const next = (
          {
            ArrowRight: index + 1,
            ArrowLeft: index - 1,
            ArrowDown: index + 1,
            ArrowUp: index - 1,
            Home: 0,
            End: items.length - 1,
          } as Record<string, number>
        )[event.key];
        if (next !== undefined) {
          event.preventDefault();
          items[(next + items.length) % items.length].focus();
        }
      }}
    >
      <strong>{label}</strong>
      {edit && (
        <>
          {rover ? (
            <div className="rover-turns">
              {action("↶ Links drehen", () => edit.rotate("links"))}
              {action("Rechts drehen ↷", () => edit.rotate("rechts"))}
            </div>
          ) : (
            <>
              {action("Verschieben", edit.move)}
              {action("Duplizieren", edit.duplicate)}
            </>
          )}
          {action("Löschen", edit.remove)}
        </>
      )}
      {rover &&
        control &&
        action("Geradeaus fahren", () => control("Geradeaus fahren"))}
      {rover && world && (
        <>
          <strong className="rover-methods">Funktionen</strong>
          {control &&
            (Object.keys(commands) as (keyof typeof commands)[]).map((name) =>
              action(name, () => control(name)),
            )}
          {Object.entries(queries).map(([name, query]) => (
            <button
              key={name}
              role="menuitem"
              tabIndex={-1}
              aria-label={name}
              aria-describedby={result?.name === name ? tooltipId : undefined}
              onClick={() => setResult({ name, value: query(world) })}
              onBlur={() => setResult(undefined)}
            >
              {name}
              {result?.name === name && (
                <span id={tooltipId} role="tooltip" aria-live="polite">
                  {String(result.value)}
                </span>
              )}
            </button>
          ))}
        </>
      )}
    </div>,
    document.body,
  );
}
