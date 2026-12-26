export type Point = { x: number; y: number };
export type Rect = Point & { width: number; height: number };
export type Obstacle = Rect & { heightCm?: number };
export type RGB = readonly [number, number, number];
export type MissionGoal = { type: 'reach' | 'stop'; zone: string } | { type: 'noCollision' };

export interface EnvironmentMetadata {
  version: 2;
  id: string;
  title: string;
  width: number;
  height: number;
  groundTexture: 'ground.svg';
  spawn: Point & { heading: number };
  obstacles: Obstacle[];
  zones?: Record<string, Rect>;
  goals?: MissionGoal[];
  timeLimit?: number;
  pixelsPerCm?: number;
}

export interface GroundTexture {
  width: number;
  height: number;
  getColorAt(xCm: number, yCm: number): RGB;
}

export interface Environment extends EnvironmentMetadata {
  texture: GroundTexture;
}

export function validateEnvironment(value: unknown): EnvironmentMetadata {
  function requireCondition(condition: unknown, message: string): asserts condition {
    if (!condition) throw new Error(message);
  }
  function isObject(input: unknown): input is Record<string, unknown> {
    return typeof input === 'object' && input !== null && !Array.isArray(input);
  }
  function finite(input: unknown): input is number {
    return typeof input === 'number' && Number.isFinite(input);
  }
  function positive(input: unknown): input is number {
    return finite(input) && input > 0;
  }
  requireCondition(isObject(value), 'Environment must be an object');
  requireCondition(value.version === 2, 'Expected environment version 2');
  requireCondition(typeof value.id === 'string' && /^[a-z0-9-]+$/.test(value.id), 'Invalid environment id');
  requireCondition(typeof value.title === 'string' && value.title.trim(), 'Missing title');
  requireCondition(positive(value.width) && positive(value.height), 'Invalid environment dimensions');
  const { width, height } = value;
  requireCondition(value.groundTexture === 'ground.svg', 'Expected groundTexture: ground.svg');
  function inside(point: Record<string, unknown>): boolean {
    return finite(point.x) && finite(point.y) && point.x >= 0 && point.x <= width && point.y >= 0 && point.y <= height;
  }
  function validRect(input: unknown): boolean {
    return isObject(input) && inside(input) && positive(input.width) && positive(input.height) &&
      Number(input.x) + input.width <= width && Number(input.y) + input.height <= height;
  }
  requireCondition(isObject(value.spawn) && inside(value.spawn) && finite(value.spawn.heading), 'Invalid spawn pose');
  requireCondition(Array.isArray(value.obstacles) && value.obstacles.every(validRect), 'Invalid obstacle rectangle');
  requireCondition(value.obstacles.every(obstacle => isObject(obstacle) &&
    (obstacle.heightCm === undefined || positive(obstacle.heightCm))), 'Invalid obstacle heightCm');
  requireCondition(value.zones === undefined || (isObject(value.zones) && Object.values(value.zones).every(validRect)), 'Invalid mission zone');
  const zones = value.zones ?? {};
  requireCondition(value.goals === undefined || (Array.isArray(value.goals) && value.goals.every(goal =>
    isObject(goal) && (goal.type === 'noCollision' ||
      ((goal.type === 'reach' || goal.type === 'stop') && typeof goal.zone === 'string' && Object.hasOwn(zones, goal.zone)))
  )), 'Invalid mission goal or unknown zone');
  requireCondition(value.timeLimit === undefined || positive(value.timeLimit), 'Invalid time limit');
  requireCondition(value.pixelsPerCm === undefined || positive(value.pixelsPerCm), 'Invalid pixelsPerCm');
  const pixelsPerCm = value.pixelsPerCm ?? 8;
  const pixelWidth = Math.round(width * pixelsPerCm);
  const pixelHeight = Math.round(height * pixelsPerCm);
  requireCondition(pixelWidth > 0 && pixelHeight > 0 && pixelWidth * pixelHeight <= 16_000_000, 'Ground raster must contain between 1 and 16 million pixels');
  return value as unknown as EnvironmentMetadata;
}
