import { decode } from 'fast-png';
import type { GroundTexture, RGB } from './environment';

export function createGroundTexture(
  pixels: Uint8Array, width: number, height: number, worldWidth: number, worldHeight: number,
): GroundTexture {
  if (pixels.length !== width * height * 4) throw new Error('Expected RGBA ground pixels');
  return {
    width,
    height,
    getColorAt(xCm, yCm): RGB {
      if (!(xCm >= 0 && xCm < worldWidth && yCm >= 0 && yCm < worldHeight)) return [255, 255, 255];
      const x = Math.floor(xCm / worldWidth * width);
      const y = Math.floor(yCm / worldHeight * height);
      const index = (y * width + x) * 4;
      const alpha = pixels[index + 3] / 255;
      const composite = (channel: number) => Math.round(channel * alpha + 255 * (1 - alpha));
      return [composite(pixels[index]), composite(pixels[index + 1]), composite(pixels[index + 2])];
    },
  };
}

export function decodeGroundTexture(png: Uint8Array, worldWidth: number, worldHeight: number): GroundTexture {
  const decoded = decode(png);
  if (decoded.depth !== 8 || decoded.channels !== 4 || !(decoded.data instanceof Uint8Array)) {
    throw new Error('Expected an 8-bit RGBA ground PNG');
  }
  return createGroundTexture(decoded.data, decoded.width, decoded.height, worldWidth, worldHeight);
}

export function classifyGround(rgb: RGB) {
  const [red, green, blue] = rgb;
  const brightness = Math.round((red + green + blue) / 3);
  const line = Math.max(...rgb) <= 100;
  let color = 'unbekannt';
  if (line) color = 'schwarz';
  else if (Math.min(...rgb) >= 200) color = 'weiß';
  else if (red >= 100 && red - Math.max(green, blue) >= 45) color = 'rot';
  else if (green >= 100 && green - Math.max(red, blue) >= 45) color = 'grün';
  else if (blue >= 100 && blue - Math.max(red, green) >= 45) color = 'blau';
  return { rgb, brightness, color, line };
}
