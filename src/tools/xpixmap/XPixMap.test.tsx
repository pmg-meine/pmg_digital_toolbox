// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import XPixMap from './XPixMap';

afterEach(cleanup);

function createCorrectCanvas() {
  const file = screen.getByText(/^Xmp-bild =/).textContent || '';
  const dimensions = file.match(/"(\d+) (\d+) 4"/);
  if (!dimensions) throw new Error('Missing picture dimensions');
  fireEvent.change(screen.getByLabelText('Spalten'), { target: { value: dimensions[1] } });
  fireEvent.change(screen.getByLabelText('Zeilen'), { target: { value: dimensions[2] } });
  fireEvent.click(screen.getByRole('button', { name: 'Raster erstellen' }));
}


describe('XPixMap interaction', () => {
  it('keeps an editable template in the random picture task and restores it for a new task', () => {
    render(<XPixMap />);
    fireEvent.click(screen.getByRole('button', { name: 'Zufallsbild kodieren' }));
    const editor = screen.getByLabelText('Dateiinhalt') as HTMLTextAreaElement;
    expect(editor.value).toContain('Breite Höhe 4');
    fireEvent.change(editor, { target: { value: editor.value.replace('Breite', '8') } });
    expect(editor.value).toContain('8 Höhe 4');
    fireEvent.click(screen.getByRole('button', { name: 'Neu' }));
    expect(editor.value).toContain('Breite Höhe 4');
  });

  it('offers the generated special color for painting only when present', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.1);
    try {
      render(<XPixMap />);
      fireEvent.click(screen.getByRole('button', { name: 'XPixMap malen' }));
      expect(screen.getByText(/oder die Sonderfarbe/)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Sonderfarbe #199999 wählen' }));
      expect(screen.getByRole('button', { name: 'Farbe #199999 wählen' })).toBeTruthy();
      random.mockReturnValue(0.5);
      fireEvent.click(screen.getByRole('button', { name: 'Neu' }));
      expect(screen.queryByText(/oder die Sonderfarbe/)).toBeNull();
      expect(screen.queryByRole('button', { name: /Sonderfarbe .* wählen/ })).toBeNull();
    } finally {
      random.mockRestore();
    }
  });

  it('uses a contrasting frame for incorrect painted pixels', () => {
    render(<XPixMap />);
    fireEvent.click(screen.getByRole('button', { name: 'XPixMap malen' }));
    createCorrectCanvas();
    const pixel = screen.getByRole('button', { name: /Zeile 1, Spalte 1/ });
    fireEvent.click(pixel);
    expect(pixel.style.outlineColor).toBe('rgb(255, 255, 255)');
    fireEvent.click(screen.getByRole('button', { name: 'Weiß #FFFFFF wählen' }));
    fireEvent.click(pixel);
    expect(pixel.style.outlineColor).toBe('rgb(0, 0, 0)');
  });

  it('selects wheel colors, remembers distinct recent colors, and marks unpainted pixels', () => {
    render(<XPixMap />);
    fireEvent.click(screen.getByRole('button', { name: 'XPixMap malen' }));
    createCorrectCanvas();
    const pixel = screen.getByRole('button', { name: /Zeile 1, Spalte 1/ });
    expect(pixel.classList.contains('xpix-unpainted')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Rot #FF0000 wählen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Blau #0000FF wählen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rot #FF0000 wählen' }));
    expect(screen.getAllByRole('button', { name: /Farbe #.* wählen/ })).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Farbe #0000FF wählen' }));
    fireEvent.click(pixel);
    expect(pixel.style.backgroundColor).toBe('rgb(0, 0, 255)');
    expect(pixel.classList.contains('xpix-unpainted')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Farbe #0000FF entfernen' }));
    expect(screen.queryByRole('button', { name: 'Farbe #0000FF wählen' })).toBeNull();
    fireEvent.click(pixel);
    expect(pixel.style.backgroundColor).toBe('rgb(0, 0, 255)');
  });

  it('keeps FIFO palette order, allows rearranging and erases pixels', () => {
    render(<XPixMap />);
    fireEvent.click(screen.getByRole('button', { name: 'XPixMap malen' }));
    createCorrectCanvas();
    for (const name of ['Rot', 'Grün', 'Blau', 'Gelb', 'Rot', 'Cyan']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name} #`) }));
    }
    expect(screen.queryByRole('button', { name: 'Farbe #FF0000 wählen' })).toBeNull();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Farbe #00FFFF verschieben' }), { key: 'ArrowLeft' });
    const palette = screen.getByLabelText('Zuletzt gewählte Farben');
    expect(Array.from(palette.querySelectorAll('.xpix-recent-color > button:first-child')).map(button => button.textContent))
      .toEqual(['#00FF00', '#0000FF', '#00FFFF', '#FFFF00']);
    fireEvent.change(screen.getByLabelText('Beschriftung für #00FFFF (optional)'), { target: { value: 'Himmel' } });
    expect((screen.getByLabelText('Beschriftung für #00FFFF (optional)') as HTMLInputElement).value).toBe('Himmel');
    const pixel = screen.getByRole('button', { name: /Zeile 1, Spalte 1/ });
    fireEvent.click(pixel);
    fireEvent.doubleClick(pixel);
    expect(pixel.classList.contains('xpix-unpainted')).toBe(true);
    fireEvent.click(pixel);
    fireEvent.click(screen.getByRole('button', { name: 'Alle Pixel löschen' }));
    expect(pixel.classList.contains('xpix-unpainted')).toBe(true);
  });

  it('shows the insertion position during a drag and moves the color there', () => {
    render(<XPixMap />);
    fireEvent.click(screen.getByRole('button', { name: 'XPixMap malen' }));
    for (const name of ['Rot', 'Grün', 'Blau']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name} #`) }));
    }
    const handle = screen.getByRole('button', { name: 'Farbe #FF0000 verschieben' });
    const target = screen.getByRole('button', { name: 'Farbe #0000FF wählen' }).closest('.xpix-recent-color') as HTMLElement;
    handle.setPointerCapture = vi.fn();
    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = vi.fn().mockReturnValue(target);
    const originalPointerEvent = window.PointerEvent;
    window.PointerEvent = MouseEvent as typeof PointerEvent;
    try {
      fireEvent.pointerDown(handle, { pointerId: 1 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: 100 });
      expect(target.classList.contains('xpix-drop-after')).toBe(true);
      fireEvent.pointerUp(handle, { pointerId: 1 });
      const palette = screen.getByLabelText('Zuletzt gewählte Farben');
      expect(Array.from(palette.querySelectorAll('.xpix-recent-color')).map(item => item.getAttribute('data-color')))
        .toEqual(['#00FF00', '#0000FF', '#FF0000']);
      expect(palette.querySelector('.xpix-drop-after')).toBeNull();
    } finally {
      document.elementFromPoint = originalElementFromPoint;
      window.PointerEvent = originalPointerEvent;
    }
  });

  it('rejects incorrect dimensions and removes an existing grid', () => {
    render(<XPixMap />);
    fireEvent.click(screen.getByRole('button', { name: 'XPixMap malen' }));
    createCorrectCanvas();
    fireEvent.change(screen.getByLabelText('Spalten'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Raster erstellen' }));
    expect(screen.queryByRole('button', { name: /Zeile 1, Spalte 1/ })).toBeNull();
    expect(screen.getByText(/Abmessungen stimmen nicht/)).toBeTruthy();
  });

  it('gives immediate dimension feedback and a useful hint', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    try {
      render(<XPixMap />);
      fireEvent.click(screen.getByRole('button', { name: 'XPixMap malen' }));
      fireEvent.change(screen.getByLabelText('Spalten'), { target: { value: '1' } });
      expect(screen.getByText(/Spalten: (Zu klein|Zu groß|richtig)/)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Hinweis' }));
      expect(screen.getByText(/erste Zeile gibt Spalten/)).toBeTruthy();
    } finally {
      vi.restoreAllMocks();
    }
  });

});
