import type { RobotAPI } from '../simulation';

type ExposeOperation = (name: string, operation: (...args: unknown[]) => unknown) => void;

export function finiteNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Eine endliche Zahl wird erwartet.');
  return value;
}

/** Maps interpreter primitives to the public robot API for a single execution. */
export function bindRobotOperations(expose: ExposeOperation, api: () => RobotAPI) {
  let leftSpeed = 0;
  let rightSpeed = 0;
  function motor(value: unknown): 'left' | 'right' {
    if (value !== 'left' && value !== 'right') throw new Error('Unbekannter Motor.');
    return value;
  }
  function sensor(value: unknown) {
    if (typeof value !== 'string' || !/^[0-3]$/.test(value)) throw new Error('Unbekannter Bodensensor.');
    return api().getGroundSensors()[Number(value)];
  }
  function setMotors(left: unknown, right: unknown) {
    const nextLeft = finiteNumber(left);
    const nextRight = finiteNumber(right);
    api().setMotorSpeeds(nextLeft, nextRight);
    leftSpeed = nextLeft;
    rightSpeed = nextRight;
  }
  expose('numericAdd', (a, b) => finiteNumber(a) + finiteNumber(b));
  expose('setMotors', setMotors);
  expose('setMotor', (side, speed) => {
    if (motor(side) === 'left') setMotors(speed, rightSpeed);
    else setMotors(leftSpeed, speed);
  });
  expose('forward', speed => {
    const rpm = Math.abs(finiteNumber(speed));
    setMotors(rpm, rpm);
  });
  expose('backward', speed => {
    const rpm = -Math.abs(finiteNumber(speed));
    setMotors(rpm, rpm);
  });
  expose('stopMotors', () => setMotors(0, 0));
  expose('distance', () => api().getDistanceCm());
  expose('groundColor', index => sensor(index).color);
  expose('groundBrightness', index => sensor(index).brightness);
  expose('groundLine', index => sensor(index).line);
  expose('encoder', side => api().getEncoderAngleDeg(motor(side)));
  expose('gyro', () => api().getGyroAngleDeg());
  expose('resetEncoder', side => api().resetEncoder(motor(side)));
  expose('resetGyro', () => api().resetGyro());
  expose('simulationTime', () => api().getTimeSeconds());
}
