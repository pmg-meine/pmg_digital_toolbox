import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { palette, type Piece } from "./layout";
import { commands, type ManualCommand } from "./manual";

export type MenuTarget = { piece: Piece; clientX: number; clientY: number };

interface MenuProps {
  target: MenuTarget;
  selection: Piece[];
  edit?: {
    move: () => void;
    duplicate: () => void;
    rotate: () => void;
    remove: () => void;
  };
  control?: (command: ManualCommand) => void;
  close: () => void;
}

export function ActorMenu({
  target,
  selection,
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
  const actions: { label: string; run: () => void; firstCommand?: boolean }[] =
    [];
  if (edit) {
    actions.push(
      { label: "Verschieben", run: edit.move },
      rover
        ? { label: "Rover drehen ↷", run: edit.rotate }
        : { label: "Duplizieren", run: edit.duplicate },
      { label: "Löschen", run: edit.remove },
    );
  }
  if (rover && control) {
    const manual: ManualCommand[] = [
      ...(Object.keys(commands) as (keyof typeof commands)[]),
      "Geradeaus fahren",
    ];
    for (const name of manual)
      actions.push({
        label: name,
        run: () => control(name),
        firstCommand: !!edit && name === manual[0],
      });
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
      {actions.map((action) => (
        <button
          key={action.label}
          className={action.firstCommand ? "rover-first-command" : undefined}
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            close();
            action.run();
          }}
        >
          {action.label}
        </button>
      ))}
    </div>,
    document.body,
  );
}
