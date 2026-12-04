import { describe, expect, it, vi } from 'vitest';
import { basicColors, checkText, example, formatPicture, parseColor, randomPicture } from './xpixmap';

describe('XPixMap', () => {
  it('accepts a correct image with arbitrary unique symbols', () => {
    expect(checkText(formatPicture(example), example)).toEqual([]);
    expect(checkText(formatPicture(example).replace(/a/g, 'z'), example)).toEqual([]);
  });
  it('reports incorrect pixels and malformed colors', () => {
    const source = formatPicture(example);
    expect(checkText(source.replace('ddcabdd', 'adсabdd'), example).length).toBeGreaterThan(0);
    expect(checkText(source.replace('#000000', '#00000'), example).join(' ')).toContain('Farbdefinition');
  });
  it('generates images within the requested dimensions with four distinct colors and all colors present', () => {
    for (let i = 0; i < 100; i++) {
      const picture = randomPicture();
      expect(picture.width).toBeGreaterThanOrEqual(4);
      expect(picture.width).toBeLessThanOrEqual(8);
      expect(picture.height).toBeGreaterThanOrEqual(4);
      expect(picture.height).toBeLessThanOrEqual(8);
      expect(new Set(picture.colors).size).toBe(4);
      expect(new Set(picture.pixels.flat()).size).toBe(4);
      expect(checkText(formatPicture(picture), picture)).toEqual([]);
    }
  });
  it('uses the basic palette and occasionally one distinct special color', () => {
    const random = vi.spyOn(Math, 'random');
    try {
      random.mockReturnValue(0.5);
      expect(randomPicture().colors.every(color => basicColors.includes(color))).toBe(true);
      random.mockReturnValue(0.1);
      const colors = randomPicture().colors;
      expect(colors.filter(color => !basicColors.includes(color))).toHaveLength(1);
      expect(new Set(colors).size).toBe(4);
    } finally { random.mockRestore(); }
  });
  it('identifies pixels with incorrect colors', () => {
    const wrongPixels = new Set<string>();
    const source = formatPicture(example).replace('ddcabdd', 'adcabdd');
    expect(checkText(source, example, wrongPixels).join(' ')).toContain('Zeile 1, Spalte 1: falsche Farbe');
    expect([...wrongPixels]).toEqual(['0-0']);
  });
  it('recognizes hex values and German and English color names', () => {
    expect(parseColor('#aabbcc')).toBe('#AABBCC');
    expect(parseColor('Rot')).toBe('#FF0000');
    expect(parseColor('red')).toBe('#FF0000');
    expect(parseColor('grün')).toBe('#00FF00');
    expect(parseColor('cyan')).toBe('#00FFFF');
    expect(parseColor('magenta')).toBe('#FF00FF');
    expect(parseColor('#fff')).toBeNull();
  });
});
