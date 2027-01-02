import type { ScreenFrame, ScreenUpdate } from './display/Display';
import type { ExecutionLocation } from '../program';
import { simulationStep } from '../runtime';
import { robotModel, type RobotAPI } from '../simulation';

export interface PanelState {
  display: string;
  screen?: ScreenFrame;
  leds: number[];
}

export interface Frame {
  executionLocations: readonly ExecutionLocation[];
  motors: [number, number];
  resets: number[];
  panel: Pick<PanelState, 'leds'>;
  // A missing screen is a delta. It leaves the last published image intact.
  screen?: ScreenUpdate;
  output: string[];
  discardedLines?: number;
  status: 'running' | 'finished' | 'error';
  message: string;
  errorType?: string;
  waiting?: boolean;
}

export const emptyPanel: PanelState = { display: '', leds: [0, 0, 0, 0, 0] };
export function updatePanel(previous: PanelState, frame: Frame): PanelState {
  const { leds } = frame.panel;
  const update = frame.screen;
  if (!update && leds.every((color, i) => previous.leds[i] === color)) return previous;
  const pixels = update?.pixels ?? previous.screen?.pixels;
  const screen = update && pixels ? { ...update, pixels } : previous.screen;
  const display = screen?.on ? screen.captions.map(item => item.text).join('\n') : '';
  return { leds, screen, display };
}

export const sourceLimit = 100_000;
const colors = ['unbekannt', 'schwarz', 'weiß', 'rot', 'grün', 'blau'];

// Fixed pin layout shared with firmware/*.py. EM2 is mirrored, and the
// CyberPi z-axis is positive counterclockwise, opposite to the map heading.
export function readPins(api: RobotAPI, buttons = 0): number[] {
  const sensors = api.getGroundSensors();
  return [
    0, 0, // 0–1 are held by the worker between exchanges
    api.getEncoderAngleDeg('left'), -api.getEncoderAngleDeg('right'),
    -api.getGyroAngleDeg(), api.getTimeSeconds(), api.getDistanceCm(),
    robotModel.wheelDiameter, robotModel.trackWidth, simulationStep,
    ...sensors.map(({ rgb: [r, g, b] }) => (r << 16) | (g << 8) | b), // 10–13
    ...sensors.map(sensor => Number(sensor.line)),
    ...sensors.map(sensor => Math.max(0, colors.indexOf(sensor.color))),
    ...sensors.map(sensor => sensor.brightness),
    0, buttons, robotModel.maxRpm, // 26 is the independently resettable yaw
  ];
}

export function applyFrame(api: RobotAPI, frame: Frame) {
  if (frame.resets.includes(2)) api.resetEncoder('left');
  if (frame.resets.includes(3)) api.resetEncoder('right');
  if (frame.resets.includes(4)) api.resetGyro();
  if (frame.status === 'running') api.setMotorSpeeds(frame.motors[0], -frame.motors[1]);
  else api.stop();
}
