import { useState } from 'react';
import { checkText, example, formatPicture, parseColor, randomPicture, type Picture } from './xpixmap';
import './xpixmap.css';

function PictureGrid({ picture, wrongPixels }: { picture: Picture; wrongPixels: Set<string> }) {
  return <div className="xpix-picture" role="img" aria-label={`Vorlage: ${picture.width} Spalten und ${picture.height} Zeilen. Die Farben sind ${picture.colors.join(', ')}.`} style={{ gridTemplateColumns: `repeat(${picture.width}, 1fr)` }}>
    {picture.pixels.flatMap((row, y) => row.map((pixel, x) => <span key={`${y}-${x}`} className={wrongPixels.has(`${y}-${x}`) ? 'xpix-wrong' : undefined} style={{ backgroundColor: picture.colors[pixel] }} />))}
  </div>;
}

export default function XPixMap() {
  const [tab, setTab] = useState(0);
  const [picture, setPicture] = useState(randomPicture);
  const [drawingPicture, setDrawingPicture] = useState(randomPicture);
  const [text, setText] = useState(['Xmp-bild = {\n"Breite Höhe 4",\n\n};', '']);
  const [wrongPixels, setWrongPixels] = useState<Set<string>>(new Set());
  const [hint, setHint] = useState(false);
  const [feedback, setFeedback] = useState<string[]>([]);
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [canvas, setCanvas] = useState<string[][]>([]);
  const [colorInput, setColorInput] = useState('#000000');
  const [color, setColor] = useState('#000000');
  const [colorError, setColorError] = useState('');

  function newTask() {
    if (tab === 1) { setPicture(randomPicture()); setText([text[0], '']); }
    else { setDrawingPicture(randomPicture()); setWidth(''); setHeight(''); setCanvas([]); }
    setFeedback([]);
    setWrongPixels(new Set());
  }
  function createCanvas() {
    const columns = Number(width), rows = Number(height);
    if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 1 || columns > 12 || rows < 1 || rows > 10) {
      setFeedback(['Bitte gib ganze Zahlen von 1 bis 12 für Spalten und 1 bis 10 für Zeilen ein.']); return;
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
  return <div className="sim-content xpix">
    <div className="sim-topline"><span className="sim-eyebrow">XPIXMAP · BILDKONTROLLE</span><span className="sim-note">Bilder als Text kodieren und dekodieren</span></div>
    <nav className="subject-tabs" aria-label="Aufgabe auswählen">{['Vorlage kodieren', 'Zufallsbild kodieren', 'XPixMap malen'].map((label, index) => <button key={label} className={`tab${tab === index ? ' active' : ''}`} aria-current={tab === index ? 'page' : undefined} onClick={() => { setTab(index); setHint(false); setFeedback([]); setWrongPixels(new Set()); }}>{label}</button>)}</nav>
    {tab < 2 ? <div className="xpix-layout"><section><h2>Bildvorlage</h2><PictureGrid picture={target} wrongPixels={wrongPixels} />{tab === 0 && <p className="sim-caption">(c) Auszug aus Kultusministerium Niedersachsen - 2011InformatikEAAufg2</p>}</section><section><h2>XPixMap schreiben</h2><label htmlFor="xpix-text">Dateiinhalt</label><textarea id="xpix-text" spellCheck={false} value={text[tab]} onChange={event => { const next = [...text]; next[tab] = event.target.value; setText(next); setFeedback([]); setWrongPixels(new Set()); }} placeholder={'Xmp-bild = {\n"Breite Höhe 4",\n…\n};'} /></section></div> : <div className="xpix-layout"><section><h2>XPixMap-Datei</h2><pre>{formatPicture(drawingPicture)}</pre></section><section><h2>Bild malen</h2><div className="xpix-fields"><label>Spalten <input type="number" min="1" max="12" value={width} onChange={event => setWidth(event.target.value)} /></label><label>Zeilen <input type="number" min="1" max="10" value={height} onChange={event => setHeight(event.target.value)} /></label><button className="secondary-button" onClick={createCanvas}>Raster erstellen</button></div><div className="xpix-fields"><label htmlFor="xpix-color">Farbe (Hex-Code oder Farbname) <input id="xpix-color" value={colorInput} onChange={event => setColorInput(event.target.value)} /></label><button className="secondary-button" onClick={() => { const parsed = parseColor(colorInput); if (parsed) { setColor(parsed); setColorError(''); } else setColorError('Unbekannte Farbe. Nutze einen sechsstelligen Hex-Code oder einen Farbnamen.'); }}>Farbe wählen</button><label htmlFor="xpix-color" className="xpix-swatch" style={{ backgroundColor: color }} aria-label={`Aktuelle Farbe ${color}; Farbeingabe öffnen`} /> <span>{color}</span></div>{colorError && <p role="alert">{colorError}</p>}{canvas.length > 0 && <div className="xpix-canvas" style={{ gridTemplateColumns: `repeat(${canvas[0].length}, 44px)` }}>{canvas.flatMap((row, y) => row.map((pixel, x) => <button key={`${y}-${x}`} className={wrongPixels.has(`${y}-${x}`) ? 'xpix-wrong' : undefined} aria-label={`Zeile ${y + 1}, Spalte ${x + 1}: ${pixel || 'ungefärbt'}`} style={{ backgroundColor: pixel || 'transparent' }} onClick={() => { setCanvas(canvas.map((line, rowIndex) => line.map((value, colIndex) => rowIndex === y && colIndex === x ? color : value))); setFeedback([]); setWrongPixels(new Set()); }} />))}</div>}</section></div>}
    <div className="button-line"><button className="primary-button" onClick={() => { if (tab === 2) checkDrawing(); else { const incorrectPixels = new Set<string>(); const errors = checkText(text[tab], target, incorrectPixels); setWrongPixels(incorrectPixels); setFeedback(errors.length ? errors : ['Richtig! Die XPixMap beschreibt das Bild vollständig.']); } }}>Prüfe</button>{tab > 0 && <button className="secondary-button" onClick={newTask}>Neu</button>}<button className="secondary-button" aria-expanded={hint} onClick={() => setHint(!hint)}>Hinweis</button></div>
    {hint && <p className="xpix-hint">{tab === 2 ? 'Die erste Zeile gibt Spalten, Zeilen und die Anzahl der Farben an. Ordne jedes Symbol seiner Farbe zu und lies die Bildzeilen von links nach rechts.' : 'Beginne mit Breite, Höhe und Farbanzahl. Definiere für jede Farbe ein eigenes Zeichen und schreibe dann für jede Bildzeile eine Zeichenfolge. Beispiel: "a c #FFFFFF".'}</p>}
    {feedback.length > 0 && <div className="xpix-feedback" role="status"><strong>Rückmeldung</strong><ul>{feedback.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
  </div>;
}
