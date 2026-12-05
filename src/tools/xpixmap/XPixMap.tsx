import { useRef, useState } from 'react';
import { basicColors, checkText, example, formatPicture, randomPicture, type Picture } from './xpixmap';
import './xpixmap.css';

const textTemplate = 'Xmp-bild = {\n"Breite Höhe 4",\n\n};';

function contrastingBorder(color: string) {
  const hex = color || '#FFFFFF';
  const channels = [1, 3, 5].map(index => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > 0.179 ? '#000000' : '#FFFFFF';
}

function PictureGrid({ picture, wrongPixels, revealSpecialColors }: { picture: Picture; wrongPixels: Set<string>; revealSpecialColors: boolean }) {
  const [selectedPixel, setSelectedPixel] = useState<string | null>(null);
  return <div className="xpix-picture" aria-label={`Vorlage: ${picture.width} Spalten und ${picture.height} Zeilen.`} style={{ gridTemplateColumns: `repeat(${picture.width}, 1fr)` }}>
    {picture.pixels.flatMap((row, y) => row.map((pixel, x) => {
      const key = `${y}-${x}`;
      const pixelColor = picture.colors[pixel];
      const wrong = wrongPixels.has(key) ? ' xpix-wrong' : '';
      if (revealSpecialColors && !basicColors.includes(pixelColor)) {
        return <button type="button" key={key} className={`xpix-special${wrong}`} style={{ backgroundColor: pixelColor }} aria-label={`Zeile ${y + 1}, Spalte ${x + 1}: Sonderfarbe ${pixelColor}`} aria-pressed={selectedPixel === key} onClick={() => setSelectedPixel(selectedPixel === key ? null : key)}><span className="xpix-color-code">{pixelColor}</span></button>;
      }
      return <span key={key} className={wrong.trim() || undefined} style={{ backgroundColor: pixelColor }} />;
    }))}
  </div>;
}

function AdditiveColorWheel({ onSelect }: { onSelect?: (color: string) => void }) {
  const wheelColors = [
    { name: 'Schwarz', value: '#000000', x: 14, y: 18 },
    { name: 'Rot', value: '#FF0000', x: 50, y: 22 },
    { name: 'Grün', value: '#00FF00', x: 25, y: 70 },
    { name: 'Blau', value: '#0000FF', x: 75, y: 70 },
    { name: 'Gelb', value: '#FFFF00', x: 32, y: 42 },
    { name: 'Cyan', value: '#00FFFF', x: 50, y: 78 },
    { name: 'Magenta', value: '#FF00FF', x: 68, y: 42 },
    { name: 'Weiß', value: '#FFFFFF', x: 50, y: 55 },
  ];
  return <figure className="xpix-wheel">
    <div className="xpix-wheel-display"><svg viewBox="0 0 200 200" role="img" aria-label="Additiver Farbkreis: Rot und Grün ergeben Gelb, Grün und Blau ergeben Cyan, Blau und Rot ergeben Magenta; alle drei ergeben Weiß.">
      <circle cx="100" cy="100" r="98" fill="#000" />
      <g style={{ isolation: 'isolate' }}>
        <circle cx="100" cy="65" r="55" fill="#f00" style={{ mixBlendMode: 'screen' }} />
        <circle cx="70" cy="120" r="55" fill="#0f0" style={{ mixBlendMode: 'screen' }} />
        <circle cx="130" cy="120" r="55" fill="#00f" style={{ mixBlendMode: 'screen' }} />
      </g>
    </svg>
    {onSelect && wheelColors.map(({ name, value, x, y }) => <button key={value} type="button" className={`xpix-wheel-color${value === '#000000' ? ' xpix-wheel-black' : ''}`} style={{ left: `${x}%`, top: `${y}%` }} aria-label={`${name} ${value} wählen`} onClick={() => onSelect(value)} />)}
    </div>
    <figcaption>Additive Farbmischung: Rot + Grün = Gelb, Grün + Blau = Cyan, Blau + Rot = Magenta.</figcaption>
  </figure>;
}

export default function XPixMap() {
  const [tab, setTab] = useState(0);
  const [picture, setPicture] = useState(randomPicture);
  const [drawingPicture, setDrawingPicture] = useState(randomPicture);
  const [text, setText] = useState([textTemplate, textTemplate]);
  const [wrongPixels, setWrongPixels] = useState<Set<string>>(new Set());
  const [hint, setHint] = useState(false);
  const [feedback, setFeedback] = useState<string[]>([]);
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [canvas, setCanvas] = useState<string[][]>([]);
  const [color, setColor] = useState('#000000');
  const [recentColors, setRecentColors] = useState<string[]>([]);
  const draggedColor = useRef<string | null>(null);
  const [dropPosition, setDropPosition] = useState<{ color: string; side: 'before' | 'after' } | null>(null);
  const [colorLabels, setColorLabels] = useState<Record<string, string>>({});

  function selectColor(selectedColor: string) {
    setColor(selectedColor);
    setRecentColors(previous => previous.includes(selectedColor) ? previous : [...previous, selectedColor].slice(-4));
  }

  function moveColor(index: number, destination: number) {
    setRecentColors(previous => {
      const next = [...previous];
      if (destination < 0 || destination >= next.length) return previous;
      const [moved] = next.splice(index, 1);
      next.splice(destination, 0, moved);
      return next;
    });
  }

  function updatePixel(y: number, x: number, value: string) {
    setCanvas(previous => previous.map((row, rowIndex) => row.map((pixel, columnIndex) =>
      rowIndex === y && columnIndex === x ? value : pixel)));
    setFeedback([]);
    setWrongPixels(new Set());
  }

  function dimensionFeedback(value: string, expected: number, name: string) {
    if (!value) return '';
    const number = Number(value);
    if (!Number.isInteger(number) || number < 1) return `${name}: Bitte eine positive ganze Zahl eingeben.`;
    if (number === expected) return `${name}: richtig.`;
    return `${name}: ${number < expected ? 'Zu klein' : 'Zu groß'}. Lies die erste Zeile der XPixMap.`;
  }

  function newTask() {
    if (tab === 1) { setPicture(randomPicture()); setText([text[0], textTemplate]); }
    else { setDrawingPicture(randomPicture()); setWidth(''); setHeight(''); setCanvas([]); }
    setFeedback([]);
    setWrongPixels(new Set());
  }
  function createCanvas() {
    const columns = Number(width), rows = Number(height);
    if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 1 || columns > 12 || rows < 1 || rows > 10) {
      setCanvas([]);
      setWrongPixels(new Set());
      setFeedback(['Bitte gib ganze Zahlen von 1 bis 12 für Spalten und 1 bis 10 für Zeilen ein.']); return;
    }
    if (columns !== drawingPicture.width || rows !== drawingPicture.height) {
      setCanvas([]);
      setWrongPixels(new Set());
      setFeedback(['Die Abmessungen stimmen nicht mit der ersten Zeile der XPixMap überein.']);
      return;
    }
    setCanvas(Array.from({ length: rows }, () => Array(columns).fill('')));
    setFeedback([]);
    setWrongPixels(new Set());
  }
  function checkDrawing() {
    const errors: string[] = [];
    const incorrectPixels = new Set<string>();
    if (Number(width) !== drawingPicture.width) errors.push(`Spaltenzahl: erwartet werden ${drawingPicture.width}.`);
    if (Number(height) !== drawingPicture.height) errors.push(`Zeilenzahl: erwartet werden ${drawingPicture.height}.`);
    if (!canvas.length) errors.push('Erstelle zuerst das Pixelraster.');
    else {
      if (canvas.length !== Number(height) || canvas[0].length !== Number(width)) errors.push('Erstelle das Raster mit den aktuellen Abmessungen erneut.');
      for (let y = 0; y < Math.min(canvas.length, drawingPicture.height); y++) for (let x = 0; x < Math.min(canvas[y].length, drawingPicture.width); x++) {
        if (canvas[y][x] !== drawingPicture.colors[drawingPicture.pixels[y][x]]) {
          errors.push(`Zeile ${y + 1}, Spalte ${x + 1}: ${canvas[y][x] ? 'falsche Farbe' : 'noch nicht ausgemalt'}.`);
          incorrectPixels.add(`${y}-${x}`);
        }
      }
    }
    setWrongPixels(incorrectPixels);
    setFeedback(errors.length ? errors : ['Richtig! Das Bild stimmt vollständig.']);
  }
  const target = tab === 0 ? example : picture;
  const specialColor = drawingPicture.colors.find(pictureColor => !basicColors.includes(pictureColor));
  return <div className="sim-content xpix">
    <div className="sim-topline"><span className="sim-eyebrow">XPIXMAP · BILDKONTROLLE</span><span className="sim-note">Bilder als Text kodieren und dekodieren</span></div>
    <nav className="subject-tabs" aria-label="Aufgabe auswählen">{['Vorlage kodieren', 'Zufallsbild kodieren', 'XPixMap malen'].map((label, index) => <button key={label} className={`tab${tab === index ? ' active' : ''}`} aria-current={tab === index ? 'page' : undefined} onClick={() => { setTab(index); setHint(false); setFeedback([]); setWrongPixels(new Set()); }}>{label}</button>)}</nav>
    {tab < 2 ? <div className="xpix-layout"><section><h2>Bildvorlage</h2><PictureGrid key={tab === 1 ? picture.colors.join() : 'example'} picture={target} wrongPixels={wrongPixels} revealSpecialColors={tab === 1} />{tab === 1 && picture.colors.some(color => !basicColors.includes(color)) && <p className="sim-caption">Sonderfarbe: Pixel berühren, anklicken oder mit der Tastatur auswählen, um den Hex-Code zu sehen.</p>}{tab === 1 && picture.colors.some(color => ['#FFFF00', '#00FFFF', '#FF00FF'].includes(color)) && <AdditiveColorWheel />}{tab === 0 && <p className="sim-caption">(c) Auszug aus Kultusministerium Niedersachsen - 2011InformatikEAAufg2</p>}</section><section><h2>XPixMap schreiben</h2><label htmlFor="xpix-text">Dateiinhalt</label><textarea id="xpix-text" spellCheck={false} value={text[tab]} onChange={event => { const next = [...text]; next[tab] = event.target.value; setText(next); setFeedback([]); setWrongPixels(new Set()); }} /></section></div> : <div className="xpix-layout"><section><h2>XPixMap-Datei</h2><pre>{formatPicture(drawingPicture)}</pre><AdditiveColorWheel onSelect={selectColor} /></section><section><h2>Bild malen</h2><div className="xpix-fields"><label>Spalten <input type="number" min="1" max="12" value={width} onChange={event => setWidth(event.target.value)} /></label><label>Zeilen <input type="number" min="1" max="10" value={height} onChange={event => setHeight(event.target.value)} /></label><button className="secondary-button" onClick={createCanvas}>Raster erstellen</button></div><div role="status" aria-live="polite">
      {width && <p>{dimensionFeedback(width, drawingPicture.width, 'Spalten')}</p>}
      {height && <p>{dimensionFeedback(height, drawingPicture.height, 'Zeilen')}</p>}
    </div><p>Zur Farbauswahl auf den Farbkreis{specialColor && ' oder die Sonderfarbe'} klicken.</p><div className="xpix-fields"><span className="xpix-swatch" style={{ backgroundColor: color }} aria-label={`Aktuelle Farbe ${color}`} /> <span>{color}</span>{specialColor && <button type="button" className="xpix-special-color" onClick={() => selectColor(specialColor)} aria-label={`Sonderfarbe ${specialColor} wählen`}><span className="xpix-recent-swatch" style={{ backgroundColor: specialColor }} />Sonderfarbe {specialColor}</button>}</div>{recentColors.length > 0 && <div className="xpix-recent-colors" aria-label="Zuletzt gewählte Farben">{recentColors.map((recentColor, index) => <div className={`xpix-recent-color${dropPosition?.color === recentColor ? ` xpix-drop-${dropPosition.side}` : ''}`} data-color={recentColor} key={recentColor}>
      <button type="button" onClick={() => selectColor(recentColor)} aria-label={`Farbe ${recentColor} wählen`}><span className="xpix-recent-swatch" style={{ backgroundColor: recentColor }} />{recentColor}</button>
      <label className="xpix-color-label"><span className="xpix-visually-hidden">Beschriftung für {recentColor} (optional)</span><input placeholder="Beschriftung" value={colorLabels[recentColor] || ''} onChange={event => setColorLabels(previous => ({ ...previous, [recentColor]: event.target.value }))} /></label>
      <button type="button" className="xpix-drag-color" aria-label={`Farbe ${recentColor} verschieben`} title="Ziehen oder mit den Pfeiltasten verschieben"
        onPointerDown={event => { draggedColor.current = recentColor; event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={event => {
          if (draggedColor.current !== recentColor) return;
          const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('.xpix-recent-color');
          if (!target?.dataset.color) {
            setDropPosition(null);
            return;
          }
          const bounds = target.getBoundingClientRect();
          setDropPosition({ color: target.dataset.color, side: event.clientX < bounds.left + bounds.width / 2 ? 'before' : 'after' });
        }}
        onPointerUp={() => {
          if (draggedColor.current === recentColor && dropPosition) {
            const targetIndex = recentColors.indexOf(dropPosition.color);
            if (targetIndex !== -1) {
              const insertionIndex = targetIndex + (dropPosition.side === 'after' ? 1 : 0);
              moveColor(index, insertionIndex > index ? insertionIndex - 1 : insertionIndex);
            }
          }
          draggedColor.current = null;
          setDropPosition(null);
        }}
        onPointerCancel={() => { draggedColor.current = null; setDropPosition(null); }}
        onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            event.preventDefault();
            moveColor(index, index + (event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1));
          }
        }}>⋮⋮</button>
      <button type="button" className="xpix-remove-color" onClick={() => setRecentColors(previous => previous.filter(item => item !== recentColor))} aria-label={`Farbe ${recentColor} entfernen`}>×</button>
    </div>)}</div>}{canvas.length > 0 && <div className="xpix-canvas" style={{ gridTemplateColumns: `repeat(${canvas[0].length}, 44px)` }}>{canvas.flatMap((row, y) => row.map((pixel, x) => <button key={`${y}-${x}`} className={[!pixel && 'xpix-unpainted', wrongPixels.has(`${y}-${x}`) && 'xpix-wrong'].filter(Boolean).join(' ')} aria-label={`Zeile ${y + 1}, Spalte ${x + 1}: ${pixel || 'ungefärbt'}`} style={{ backgroundColor: pixel || '#FFFFFF', outlineColor: contrastingBorder(pixel) }} onClick={() => updatePixel(y, x, color)} onDoubleClick={() => updatePixel(y, x, '')} onKeyDown={event => { if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); updatePixel(y, x, ''); } }} />))}</div>}{canvas.length > 0 && <><p className="sim-caption">Doppelklick auf ein Pixel löscht es. Mit der Tastatur: Entf oder Rücktaste.</p><button type="button" className="secondary-button" onClick={() => { setCanvas(previous => previous.map(row => row.map(() => ''))); setFeedback([]); setWrongPixels(new Set()); }}>Alle Pixel löschen</button></>}</section></div>}
    <div className="button-line"><button className="primary-button" onClick={() => { if (tab === 2) checkDrawing(); else { const incorrectPixels = new Set<string>(); const errors = checkText(text[tab], target, incorrectPixels); setWrongPixels(incorrectPixels); setFeedback(errors.length ? errors : ['Richtig! Die XPixMap beschreibt das Bild vollständig.']); } }}>Prüfe</button>{tab > 0 && <button className="secondary-button" onClick={newTask}>Neu</button>}<button className="secondary-button" aria-expanded={hint} onClick={() => setHint(!hint)}>Hinweis</button></div>
    {hint && <p className="xpix-hint">{tab === 2 ? 'Die erste Zeile gibt Spalten, Zeilen und die Anzahl der Farben an. Ordne jedes Symbol seiner Farbe zu und lies die Bildzeilen von links nach rechts.' : 'Beginne mit Breite, Höhe und Farbanzahl. Definiere für jede Farbe ein eigenes Zeichen und schreibe dann für jede Bildzeile eine Zeichenfolge. Beispiel: "a c #FFFFFF".'}</p>}
    {feedback.length > 0 && <div className="xpix-feedback" role="status"><strong>Rückmeldung</strong><ul>{feedback.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
  </div>;
}
