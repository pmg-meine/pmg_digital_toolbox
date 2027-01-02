import type { Obstacle, Point, Rect } from '../environment';

// One Three.js unit is one centimetre; positive world Y becomes positive Z.
export const worldPosition = (point: Point, elevation = 0): [number, number, number] =>
  [point.x, elevation, point.y];

export const worldHeading = (heading: number) => -heading;

export const defaultObstacleHeight = 15;

export function rectanglePlacement(rectangle: Rect, elevation = 0) {
  return worldPosition({
    x: rectangle.x + rectangle.width / 2,
    y: rectangle.y + rectangle.height / 2,
  }, elevation);
}

export function obstaclePlacement(obstacle: Obstacle) {
  const height = obstacle.heightCm ?? defaultObstacleHeight;
  return {
    position: rectanglePlacement(obstacle, height / 2),
    size: [obstacle.width, height, obstacle.height] as const,
  };
}
