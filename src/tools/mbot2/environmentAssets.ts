import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { validateEnvironment, type EnvironmentMetadata } from './environment';

function dimensionInPixels(value: string): number {
  const match = /^([\d.]+)(px|cm|mm|in|pt|pc)?$/.exec(value.trim());
  if (!match) throw new Error('SVG dimensions must use absolute units');
  const units = { px: 1, cm: 96 / 2.54, mm: 96 / 25.4, in: 96, pt: 96 / 72, pc: 16 };
  return Number(match[1]) * units[(match[2] || 'px') as keyof typeof units];
}

export function rasterizeGround(svg: string, metadata: EnvironmentMetadata): Buffer {
  if (/<!DOCTYPE|<\?xml-stylesheet/i.test(svg)) throw new Error('External SVG resources are not supported');
  const document = new DOMParser({ onError: (_level, message) => { throw new Error(message); } })
    .parseFromString(svg, 'image/svg+xml');
  const root = document.documentElement;
  if (!root || root.localName !== 'svg' || root.namespaceURI !== 'http://www.w3.org/2000/svg') {
    throw new Error('Expected an SVG document');
  }
  const viewBox = (root.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  const { width, height } = metadata;
  if (viewBox.length !== 4 || viewBox[0] !== 0 || viewBox[1] !== 0 || viewBox[2] !== width || viewBox[3] !== height) {
    throw new Error(`Expected SVG viewBox="0 0 ${width} ${height}"`);
  }
  const svgWidth = dimensionInPixels(root.getAttribute('width') ?? String(width));
  const svgHeight = dimensionInPixels(root.getAttribute('height') ?? String(height));
  if (!(svgWidth > 0 && svgHeight > 0) || Math.abs(svgWidth / svgHeight / (width / height) - 1) > 0.0001) {
    throw new Error('SVG document aspect ratio must match the environment');
  }
  // Resource references in drawing elements must be internal (e.g. gradients).
  // Inkscape/RDF metadata may contain namespace URLs without loading resources.
  for (const element of Array.from(document.getElementsByTagName('*'))) {
    if (element.namespaceURI !== root.namespaceURI) continue;
    if (['script', 'foreignObject', 'image', 'text', 'textPath', 'animate', 'animateTransform', 'set'].includes(element.localName ?? '')) {
      throw new Error(`Unsupported SVG element: ${element.localName}`);
    }
    const styles = [element.localName === 'style' ? element.textContent ?? '' : ''];
    for (const attribute of Array.from(element.attributes)) {
      if (attribute.localName === 'href' && !attribute.value.startsWith('#')) throw new Error('External SVG reference');
      if (/^on/i.test(attribute.name)) throw new Error('SVG event handlers are not supported');
      styles.push(attribute.value);
    }
    for (const style of styles) {
      if (/@import|@font-face/i.test(style)) throw new Error('External SVG styles are not supported');
      for (const match of style.matchAll(/url\(\s*['"]?([^)'"]+)['"]?\s*\)/gi)) {
        if (!match[1].trim().startsWith('#')) throw new Error('External SVG resource');
      }
    }
  }
  const resolution = metadata.pixelsPerCm ?? 8;
  const pixelWidth = Math.round(width * resolution);
  const pixelHeight = Math.round(height * resolution);
  root.setAttribute('width', String(pixelWidth));
  root.setAttribute('height', String(pixelHeight));
  root.setAttribute('preserveAspectRatio', 'none');
  const raster = new Resvg(new XMLSerializer().serializeToString(document), {
    font: { loadSystemFonts: false },
  }).render();
  if (raster.width !== pixelWidth || raster.height !== pixelHeight) {
    throw new Error('Raster dimensions do not match the requested resolution');
  }
  return raster.asPng();
}

export function loadEnvironmentAssets(directory: string) {
  const ids = new Set<string>();
  return readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
    .map(entry => {
      const folder = join(directory, entry.name);
      try {
        const metadata = validateEnvironment(JSON.parse(readFileSync(join(folder, 'environment.json'), 'utf8')));
        if (ids.has(metadata.id)) throw new Error(`Duplicate environment id: ${metadata.id}`);
        ids.add(metadata.id);
        const svgPath = resolve(folder, metadata.groundTexture);
        const png = rasterizeGround(readFileSync(svgPath, 'utf8'), metadata);
        return { metadata, svgPath, png };
      } catch (error) {
        throw new Error(`Environment ${entry.name}: ${error instanceof Error ? error.message : String(error)}`);
      }
    });
}
