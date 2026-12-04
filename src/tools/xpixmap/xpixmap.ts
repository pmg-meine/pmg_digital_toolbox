export type Picture = { width: number; height: number; colors: string[]; pixels: number[][] };

export const example: Picture = {
  width: 7, height: 11, colors: ['#000000', '#707070', '#CCCCCC', '#FFFFFF'],
  pixels: ['wwhsdww', 'whsssdw', 'hsdsdsd', 'hhdsddd', 'wwhsdww', 'wwhsdww', 'wwhsdww', 'wwhsdww', 'wwhsdww', 'wwhsdww', 'wwhhdww'].map(row => [...row].map(symbol => 'sdhw'.indexOf(symbol))),
};

export const basicColors = ['#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#00FFFF', '#FF00FF'];

export function randomPicture(): Picture {
  const width = 4 + Math.floor(Math.random() * 5);
  const height = 4 + Math.floor(Math.random() * 5);
  const availableColors = [...basicColors];
  const colors: string[] = [];
  while (colors.length < 4) {
    const index = Math.floor(Math.random() * availableColors.length);
    colors.push(availableColors.splice(index, 1)[0]);
  }
  if (Math.random() < 0.25) {
    let specialColor: string;
    do {
      specialColor = `#${Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, '0').toUpperCase()}`;
    } while (basicColors.includes(specialColor));
    colors[3] = specialColor;
  }
  const values = Array.from({ length: width * height }, (_, index) => index < 4 ? index : Math.floor(Math.random() * 4));
  for (let index = values.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [values[index], values[other]] = [values[other], values[index]];
  }
  return { width, height, colors, pixels: Array.from({ length: height }, (_, row) => values.slice(row * width, (row + 1) * width)) };
}

export function formatPicture(picture: Picture): string {
  const lines = [`"${picture.width} ${picture.height} 4"`, ...picture.colors.map((color, index) => `"${'abcd'[index]} c ${color}"`), ...picture.pixels.map(row => `"${row.map(pixel => 'abcd'[pixel]).join('')}"`)];
  return `Xmp-bild = {\n${lines.join(',\n')}\n};`;
}

export function checkText(text: string, picture: Picture, wrongPixels: Set<string> = new Set()): string[] {
  const match = text.trim().match(/^Xmp-bild\s*=\s*\{\s*([\s\S]*?)\s*\};$/);
  if (!match) return ['Die Datei muss mit „Xmp-bild = {“ beginnen und mit „};“ enden.'];
  const parts = match[1].split(/,\s*/);
  if (parts.some(part => !/^"[^"\r\n]*"$/.test(part.trim()))) return ['Jede Angabe muss in Anführungszeichen stehen und durch Kommas getrennt sein.'];
  const lines = parts.map(part => part.trim().slice(1, -1));
  if (!/^\d+ \d+ 4$/.test(lines[0] ?? '')) return ['Die erste Zeile muss „Breite Höhe 4“ mit jeweils einem Leerzeichen enthalten.'];
  const [width, height] = lines[0].split(' ').map(Number);
  const errors: string[] = [];
  if (width !== picture.width || height !== picture.height) errors.push(`Die Größe muss ${picture.width} Spalten und ${picture.height} Zeilen betragen.`);
  if (lines.length !== 5 + height) errors.push(`Nach den vier Farbdefinitionen werden ${height} Bildzeilen erwartet.`);
  const symbols = new Map<string, string>();
  for (let index = 1; index <= 4; index++) {
    const color = lines[index]?.match(/^(\S) c (#[0-9A-Fa-f]{6})$/);
    if (!color) { errors.push(`Farbdefinition ${index}: Erwartet wird ein Symbol, „ c “ und ein sechsstelliger Hex-Code mit #.`); continue; }
    if (symbols.has(color[1])) errors.push(`Das Symbol „${color[1]}“ wird mehrfach verwendet.`);
    symbols.set(color[1], color[2].toUpperCase());
  }
  if (symbols.size === 4 && new Set(symbols.values()).size !== 4) errors.push('Die vier Farben müssen unterschiedlich sein.');
  if (symbols.size === 4 && picture.colors.some(color => ![...symbols.values()].includes(color))) errors.push(`Die Farben müssen ${picture.colors.join(', ')} sein.`);
  for (let row = 0; row < Math.min(height, picture.height, lines.length - 5); row++) {
    let pixels = lines[row + 5];
    // The supplied example writes one leading space before each seven-pixel row.
    if (pixels.length === width + 1 && pixels.startsWith(' ')) pixels = pixels.slice(1);
    if (pixels.length !== width) { errors.push(`Bildzeile ${row + 1} enthält ${pixels.length} statt ${width} Pixel.`); continue; }
    for (let col = 0; col < Math.min(width, picture.width); col++) {
      const color = symbols.get(pixels[col]);
      if (!color) errors.push(`Zeile ${row + 1}, Spalte ${col + 1}: Symbol „${pixels[col]}“ ist nicht definiert.`);
      else if (color !== picture.colors[picture.pixels[row][col]]) {
        errors.push(`Zeile ${row + 1}, Spalte ${col + 1}: falsche Farbe.`);
        wrongPixels.add(`${row}-${col}`);
      }
    }
  }
  return errors;
}

const colorNames: Record<string, string> = { schwarz: '#000000', black: '#000000', weiß: '#FFFFFF', weiss: '#FFFFFF', white: '#FFFFFF', rot: '#FF0000', red: '#FF0000', grün: '#00FF00', gruen: '#00FF00', green: '#00FF00', blau: '#0000FF', blue: '#0000FF', gelb: '#FFFF00', yellow: '#FFFF00', cyan: '#00FFFF', türkis: '#00FFFF', tuerkis: '#00FFFF', magenta: '#FF00FF', grau: '#808080', gray: '#808080', grey: '#808080', orange: '#FFA500', lila: '#800080', purple: '#800080', pink: '#FFC0CB', braun: '#A52A2A', brown: '#A52A2A' };
export function parseColor(value: string): string | null {
  const trimmed = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  return colorNames[trimmed] ?? null;
}
