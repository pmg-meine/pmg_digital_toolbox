import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { loadEnvironmentAssets, rasterizeGround } from './environmentAssets';
import { validateEnvironment } from './environment';
import { decodeGroundTexture, classifyGround } from './groundTexture';
import { environments } from './environments';
import { Simulation } from './simulation';

const empty = environments.find(environment => environment.id === 'empty')!;
const line = environments.find(environment => environment.id === 'line')!;

describe('mBot2 environment assets', () => {
  it('discovers and loads all environment directories without a DOM', () => {
    const assets = loadEnvironmentAssets(resolve('src/tools/mbot2/environments'));
    expect(assets.map(asset => asset.metadata.id)).toEqual(expect.arrayContaining(['empty', 'line', 'obstacle']));
    for (const asset of assets) {
      const texture = decodeGroundTexture(asset.png, asset.metadata.width, asset.metadata.height);
      expect(texture.width).toBe(Math.round(asset.metadata.width * (asset.metadata.pixelsPerCm ?? 8)));
      expect(texture.height).toBe(Math.round(asset.metadata.height * (asset.metadata.pixelsPerCm ?? 8)));
    }
  });

  it('rejects invalid metadata and missing mission zone references', () => {
    expect(() => validateEnvironment({ ...empty, version: 1 })).toThrow('version');
    expect(() => validateEnvironment({ ...empty, width: 0 })).toThrow('dimensions');
    expect(() => validateEnvironment({ ...empty, obstacles: [{ x: 199, y: 1, width: 2, height: 2 }] })).toThrow('obstacle');
    expect(() => validateEnvironment({ ...empty, goals: [{ type: 'stop', zone: 'missing' }] })).toThrow('zone');
  });

  it('validates SVG world alignment and document aspect ratio', () => {
    expect(() => rasterizeGround('<svg xmlns="http://www.w3.org/2000/svg" viewBox="1 0 200 150"/>', empty)).toThrow('viewBox');
    expect(() => rasterizeGround('<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="100mm" viewBox="0 0 200 150"/>', empty)).toThrow('aspect ratio');
    expect(() => rasterizeGround('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150"><use href="https://example.com/a.svg"/></svg>', empty)).toThrow('External');
  });

  it('samples ground coordinates, curves, line edges and coloured markers', () => {
    expect(empty.texture.getColorAt(160, 70)).toEqual([0, 180, 0]);
    expect(empty.texture.getColorAt(149.9, 70)).toEqual([255, 255, 255]);
    expect(line.texture.getColorAt(45, 75)).toEqual([0, 0, 0]);
    expect(line.texture.getColorAt(45, 73.875)).toEqual([255, 255, 255]);
    expect(line.texture.getColorAt(45, 74.125)).toEqual([0, 0, 0]);
    expect(classifyGround(line.texture.getColorAt(100, 76.8)).line).toBe(true);
    expect(classifyGround(line.texture.getColorAt(100, 79)).line).toBe(false);
  });

  it('supports Inkscape namespaces, groups, transforms and transparency deterministically', () => {
    const metadata = { ...empty, width: 10, height: 10 };
    const source = `<svg xmlns="http://www.w3.org/2000/svg"
      xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"
      width="10cm" height="10cm" viewBox="0 0 10 10">
      <g inkscape:label="Markers" transform="translate(2 2)">
        <rect width="2" height="2" fill="red" opacity=".5"/>
        <ellipse cx="5" cy="5" rx="1" ry="1" fill="blue"/>
        <polygon points="0,5 2,5 1,7" fill="green"/>
      </g>
    </svg>`;
    const png = rasterizeGround(source, metadata);
    expect(png.equals(rasterizeGround(source, metadata))).toBe(true);
    const texture = decodeGroundTexture(png, 10, 10);
    expect(texture.getColorAt(3, 3)).toEqual([255, 127, 127]);
    expect(texture.getColorAt(7, 7)).toEqual([0, 0, 255]);
    expect(texture.getColorAt(3, 7.5)).toEqual([0, 128, 0]);
    expect(texture.getColorAt(0, 0)).toEqual([255, 255, 255]);
    expect(texture.getColorAt(-1, 0)).toEqual([255, 255, 255]);
    expect(texture.getColorAt(10, 10)).toEqual([255, 255, 255]);
  });

  it('samples rotated sensor positions from the same world raster', () => {
    const simulation = new Simulation({ ...line, spawn: { x: 45, y: 69, heading: Math.PI / 2 } });
    const readings = simulation.snapshot().sensors;
    expect(readings.map(reading => reading.position.x)).toEqual([46.5, 45.5, 44.5, 43.5]);
    expect(readings.every(reading => reading.line)).toBe(true);
    expect(simulation.getGroundSensors().every(reading => !('position' in reading))).toBe(true);
    expect(simulation.snapshot().sensors).toEqual(readings);
  });
});
