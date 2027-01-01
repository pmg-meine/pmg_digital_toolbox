import { useCallback, useEffect, useRef, useState } from 'react';
import type { PanelState } from './bridge';
import { Icon } from '../Controls';

export interface CyberPiProps {
  state: PanelState;
  onButton: (index: number, down: boolean) => void;
  running: boolean;
}

// Bit order follows the simulated CyberPi controller.
const controls = [
  { label: 'A', name: 'Taste A', key: 'a' },
  { label: 'B', name: 'Taste B', key: 'b' },
  { label: '↑', name: 'Joystick Oben', key: 'ArrowUp' },
  { label: '↓', name: 'Joystick Unten', key: 'ArrowDown' },
  { label: '←', name: 'Joystick Links', key: 'ArrowLeft' },
  { label: '→', name: 'Joystick Rechts', key: 'ArrowRight' },
  { label: '●', name: 'Joystick Mitte', key: 'x' },
];

function shortcutIndex(event: KeyboardEvent) {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  return controls.findIndex(control => control.key === key);
}

function acceptsShortcuts(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return false;
  }
  const target = event.target;
  if (!(target instanceof Element) || target === document.body) return true;
  return target.closest('.mbot') && !target.closest(
    'input, textarea, select, [contenteditable], [role="separator"], dialog, [popover], .mbot-programming',
  );
}

function useController(running: boolean, onButton: CyberPiProps['onButton']) {
  // A touch and a keyboard shortcut can hold the same control independently.
  const held = useRef(new Map<string, number>());
  const [pressed, setPressed] = useState<number[]>([]);
  const update = useCallback((source: string, index?: number) => {
    const inputs = held.current;
    if (index === undefined) {
      const previous = inputs.get(source);
      if (previous === undefined) return;
      inputs.delete(source);
      if (![...inputs.values()].includes(previous)) onButton(previous, false);
    } else {
      if (!running || inputs.has(source)) return;
      if (![...inputs.values()].includes(index)) onButton(index, true);
      inputs.set(source, index);
    }
    setPressed([...inputs.values()]);
  }, [onButton, running]);

  useEffect(() => {
    if (!running) return;
    function press(event: KeyboardEvent) {
      const index = shortcutIndex(event);
      if (index < 0 || !acceptsShortcuts(event)) return;
      event.preventDefault();
      if (!event.repeat) update('key' + index, index);
    }
    function release(event: KeyboardEvent) {
      update('key' + shortcutIndex(event));
    }
    function releaseAll() {
      for (const source of held.current.keys()) update(source);
    }
    window.addEventListener('keydown', press);
    window.addEventListener('keyup', release);
    window.addEventListener('blur', releaseAll);
    return () => {
      window.removeEventListener('keydown', press);
      window.removeEventListener('keyup', release);
      window.removeEventListener('blur', releaseAll);
      releaseAll();
    };
  }, [running, update]);

  function releasePanel() {
    // Removing a captured touch target can suppress lostpointercapture.
    for (const source of held.current.keys()) {
      if (!source.startsWith('key')) update(source);
    }
  }

  return { pressed, update, releasePanel };
}

export function CyberPi({ state, onButton, running }: CyberPiProps) {
  const [open, setOpen] = useState(false);
  const { pressed, update, releasePanel } = useController(running, onButton);
  const preview = !open && state.display.trim();

  return <>
    <button aria-expanded={open} aria-label="CyberPi" title="CyberPi" className="mbot-cyber-toggle"
      onClick={() => {
        if (open) releasePanel();
        setOpen(!open);
      }}><Icon name="cyberpi" />
      {preview ? <span className="mbot-display-preview" title={state.display}>{preview}</span> : <span>CyberPi</span>}
    </button>
    {open && <section className="mbot-cyber" aria-label="CyberPi-Bedienfeld">
      <div className="mbot-leds">
        {state.leds.map((rgb, i) => {
          const color = '#' + rgb.toString(16).padStart(6, '0');
          return <span key={i} style={{ background: color }} role="img" aria-label={`LED ${i + 1} ${color}`} />;
        })}
      </div>
      <pre aria-label="CyberPi-Display">{state.display}</pre>
      <div className="mbot-buttons">
        {controls.map(({ label, name, key }, index) => <button key={key} aria-label={name}
          aria-keyshortcuts={key} data-held={pressed.includes(index)}
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            update('pointer' + event.pointerId, index);
          }}
          onLostPointerCapture={event => update('pointer' + event.pointerId)}
          onKeyDown={event => {
            if (event.key === ' ' || event.key === 'Enter') update('focus' + index, index);
          }}
          onKeyUp={event => {
            if (event.key === ' ' || event.key === 'Enter') update('focus' + index);
          }}
          onBlur={() => update('focus' + index)}>{label}</button>)}
      </div>
      <p>Pfeiltasten für die Richtung<br />X für die Mitte · A und B für die Tasten</p>
    </section>}
  </>;
}
