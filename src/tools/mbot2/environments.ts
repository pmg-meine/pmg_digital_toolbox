import assets from 'virtual:mbot2-environments';
import type { Environment } from './environment';
import { decodeGroundTexture } from './groundTexture';

export interface RenderableEnvironment extends Environment {
  svgUrl: string;
  rasterUrl: string;
}

export const environments: RenderableEnvironment[] = assets.map(({ metadata, svgUrl, pngBase64 }) => ({
  ...metadata,
  svgUrl,
  rasterUrl: 'data:image/png;base64,' + pngBase64,
  texture: decodeGroundTexture(Uint8Array.from(atob(pngBase64), char => char.charCodeAt(0)), metadata.width, metadata.height),
}));
