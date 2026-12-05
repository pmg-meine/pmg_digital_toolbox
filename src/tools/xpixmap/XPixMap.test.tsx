// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import XPixMap from './XPixMap';

afterEach(cleanup);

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
    fireEvent.change(screen.getByLabelText('Spalten'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Zeilen'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Raster erstellen' }));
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
    fireEvent.change(screen.getByLabelText('Spalten'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Zeilen'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Raster erstellen' }));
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

});
