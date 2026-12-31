import { useEffect, useState } from 'react';
import type { PanelState } from './bridge';
import { Icon } from '../Controls';

export interface CyberPiProps {
  state: PanelState;
  onButton: (index: number, down: boolean) => void;
}

const controls = ['A', 'B', '↑', '↓', '←', '→', '●'];
const directions = ['Oben', 'Unten', 'Links', 'Rechts', 'Mitte'];

export function CyberPi({ state, onButton }: CyberPiProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function release() { controls.forEach((_, index) => onButton(index, false)); }
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('blur', release);
      release();
    };
  }, [onButton, open]);

  return <>
    <button aria-expanded={open} aria-label="CyberPi" title="CyberPi" className="mbot-cyber-toggle"
      onClick={() => setOpen(!open)}><Icon name="cyberpi" /><span>CyberPi</span></button>
    {open && <section className="mbot-cyber" aria-label="CyberPi-Bedienfeld">
      <div className="mbot-leds">
        {state.leds.map((rgb, i) => {
          const color = '#' + rgb.toString(16).padStart(6, '0');
          return <span key={i} style={{ background: color }} role="img" aria-label={`LED ${i + 1} ${color}`} />;
        })}
      </div>
      <pre aria-label="CyberPi-Display">{state.display}</pre>
      <div className="mbot-buttons">
        {controls.map((label, index) => <button key={label} aria-label={index < 2 ? 'Taste ' + label : 'Joystick ' + directions[index - 2]}
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            onButton(index, true);
          }}
          onLostPointerCapture={() => onButton(index, false)}
          onKeyDown={event => {
            if (event.key === ' ' || event.key === 'Enter') onButton(index, true);
          }}
          onKeyUp={() => onButton(index, false)}
          onBlur={() => onButton(index, false)}>{label}</button>)}
      </div>
    </section>}
  </>;
}
