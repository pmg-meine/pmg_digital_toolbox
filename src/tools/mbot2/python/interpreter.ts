import { simulationHistory } from '../OutputHistory';
import init from './runtime/micropython.mjs';
import time from './firmware/time.py?raw';
import mbot2 from './firmware/mbot2.py?raw';
import mbuild from './firmware/mbuild.py?raw';
import { side } from './display/Surface';
import { Display } from './display/Display';
import graphics from './firmware/graphics.py?raw';
import cyberpi from './firmware/cyberpi.py?raw';
import event from './firmware/event.py?raw';
import { emptyPanel, sourceLimit, type Frame } from './bridge';

// Numeric pins shared with firmware/graphics.py. One linear range addresses
// the composite and background writes, the next reads the background alone.
const pixelStart = 100;
const pixelCount = side * side;
const backgroundStart = pixelStart + pixelCount;

function explain(trace: string) {
  const line = Array.from(trace.matchAll(/"main\.py", line (\d+)/g)).at(-1)?.[1];
  const detail = trace.trim().split('\n').at(-1) ?? '';
  const hints: Record<string, string> = {
    SyntaxError: 'Prüfe Klammern, Anführungszeichen und Doppelpunkte.',
    IndentationError: 'Prüfe die Einrückung.',
    NameError: 'Prüfe die Schreibweise und ob der Name definiert ist.',
    ImportError: 'Dieses Modul ist im Simulator nicht verfügbar.',
    AttributeError: 'Prüfe den Funktionsnamen. Der Simulator unterstützt nur einen Teil der Firmware.',
    TypeError: 'Prüfe die Anzahl und den Typ der Werte.',
    ZeroDivisionError: 'Du kannst nicht durch null teilen.',
    MemoryError: 'Der Speicher des simulierten CyberPi ist voll.',
    RuntimeError: 'Prüfe die Aufruftiefe und den Speicherbedarf deines Programms.',
    IndexError: 'Der Index liegt außerhalb des gültigen Bereichs.',
  };
  const errorType = detail.split(':')[0];
  const hint = hints[errorType] ?? 'Prüfe den angegebenen Wert.';
  const handler = trace.match(/^Ereignis \d+/)?.[0];
  const name = trace.match(/"main\.py", line \d+, in (\S+)/)?.[1];
  const context = handler ? handler + (name ? ' (' + name + ')' : '') + ' · ' : '';
  const location = line ? 'Fehler in Zeile ' + line : 'MicroPython-Fehler';
  const message = context + location + '. ' + hint + ' ' + detail;
  return { message, errorType, line: Number(line ?? 0) };
}

// All mutable state belongs to this run. The VM never sees a JS object,
// message port, filesystem, or the simulation itself.
export async function runMicroPython(source: string, initial: number[],
  exchange: (frame: Frame) => Promise<number[]>, wasmBinary?: Uint8Array,
  traceExecution = false): Promise<Frame> {
  let pins = initial;
  pins[26] = pins[4];
  let yawOffset = 0;
  let resets: number[] = [];
  let output = simulationHistory();
  let partial = '';
  let trace = '';
  const leds = [...emptyPanel.leds];
  const display = new Display();
  const displayDecoder = new TextDecoder();
  const decoder = new TextDecoder();

  function frame(status: Frame['status'], message = '', lines: ArrayLike<number> = []): Frame {
    if (status !== 'running' && partial) output.append(partial);
    return { status, message, screen: display.takeFrame(),
      executionLocations: Array.from(lines).filter(line => line > 0).map(line => ({ filename: 'main.py', line })),
      motors: [pins[0], pins[1]], resets, panel: { leds: [...leds] },
      output: output.snapshot(), discardedLines: output.discarded };
  }

  if (source.includes('\0') || new TextEncoder().encode(source).length > sourceLimit) {
    return frame('error', 'Erwartet wird eine Textdatei ohne Nullzeichen mit höchstens 100 kB.');
  }

  const vm = await init({
    wasmBinary,
    async nextTick(lines, waiting) {
      const update = frame('running', waiting ? 'Warte auf Ereignis …' : '', lines);
      if (waiting) display.beginInteraction();
      update.waiting = waiting;
      const next = await exchange(update);
      next[0] = pins[0];
      next[1] = pins[1];
      next[26] = next[4] + yawOffset;
      pins = next;
      resets = [];
      output = simulationHistory();
    },
    readInput(pin) {
      if (pin >= pixelStart && pin < backgroundStart + pixelCount) {
        const index = (pin - pixelStart) % pixelCount;
        return display.read(index % side, Math.floor(index / side), pin >= backgroundStart);
      }
      return pins[pin] ?? 0;
    },
    writeOutput(pin, value) {
      if (!Number.isFinite(value)) return;
      if (pin >= pixelStart && pin < backgroundStart) {
        const index = pin - pixelStart;
        display.setPixel(index % side, Math.floor(index / side), value & 0xffffff);
        return;
      }
      if (pin === 0 || pin === 1) pins[pin] = Math.max(-pins[28], Math.min(pins[28], value));
      if (pin >= 2 && pin <= 4) {
        if (pin === 4) yawOffset += pins[4];
        pins[pin] = 0;
        if (!resets.includes(pin)) resets.push(pin);
      }
      if (pin === 26) {
        pins[26] = 0;
        yawOffset = -pins[4];
      }
      if (pin >= 30 && pin < 35) leds[pin - 30] = value & 0xffffff;
    },
    sendText(channel, bytes) {
      if (channel === 2) {
        if (bytes.length <= 10000) display.command(displayDecoder.decode(bytes));
        return;
      }
      const text = decoder.decode(bytes, { stream: true });
      if (channel === 1) trace = (trace + text).slice(-4096);
      else {
        const lines = text.replaceAll('\r', '').split('\n');
        lines[0] = partial + lines[0];
        partial = lines.pop()!.slice(0, 512);
        for (const line of lines) output.append(line.slice(0, 512));
      }
    },
  });
  vm._init_python(Number(traceExecution));
  const modules = { time, mbot2, mbuild, _graphics: graphics, cyberpi, event, __main__: source };
  for (const [name, code] of Object.entries(modules)) {
    const failed = await vm.ccall('execute', 'number', ['string', 'string'], [name, code], { async: true });
    if (failed || trace) {
      const { message, line, errorType } = explain(trace);
      return { ...frame('error', message, [line]), errorType };
    }
  }
  return frame('finished', 'Programm beendet.');
}
