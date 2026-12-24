import { describe, expect, it } from 'vitest';
import { controllers, environments, Simulation, transform } from './simulation';
const run = (sim: Simulation, seconds: number, controller?: (s: Simulation) => void) => { for(let i=0;i<seconds*60;i++){controller?.(sim);sim.step(1/60);} };
describe('mBot2 simulation',()=>{
 it('drives straight and measures encoder rotation',()=>{const s=new Simulation(environments[0]);s.setMotorSpeeds(60,60);run(s,1);const v=s.snapshot();expect(v.x).toBeCloseTo(30+Math.PI*6.5);expect(v.y).toBeCloseTo(75);expect(v.leftEncoder).toBeCloseTo(360);});
 it('rotates in place and resets the gyro',()=>{const s=new Simulation(environments[0]);s.setMotorSpeeds(40,-40);run(s,1);expect(s.snapshot().x).toBeCloseTo(30);expect(s.getGyroAngleDeg()).toBeGreaterThan(0);s.resetGyro();expect(s.getGyroAngleDeg()).toBe(0);});
 it('curves, clamps motors and resets',()=>{const s=new Simulation(environments[0]);s.setMotorSpeeds(500,50);run(s,1);expect(s.snapshot().left).toBe(200);expect(s.snapshot().y).toBeGreaterThan(75);s.reset();expect(s.snapshot().x).toBe(30);expect(s.getTimeSeconds()).toBe(0);});
 it('detects walls and stops',()=>{const s=new Simulation(environments[1]);s.setMotorSpeeds(100,100);run(s,10);expect(s.snapshot().collision).toBe(true);expect(s.snapshot().x).toBeLessThan(130);expect(s.snapshot().left).toBe(0);});
 it('senses distance and four separate ground positions',()=>{const s=new Simulation(environments[1]);expect(s.getDistanceCm()).toBeCloseTo(91.25);const line=new Simulation(environments[2]);const readings=line.snapshot().sensors;expect(readings).toHaveLength(4);expect(readings[0].position.y).not.toBe(readings[3].position.y);expect(readings.some(r=>r.line)).toBe(true);});
 it('transforms coordinates',()=>{expect(transform({x:1,y:2},Math.PI/2,2,1).x).toBeCloseTo(0);expect(transform({x:1,y:2},Math.PI/2,2,1).y).toBeCloseTo(4);});
 it('is deterministic and independent between instances',()=>{const a=new Simulation(environments[0]),b=new Simulation(environments[0]);a.setMotorSpeeds(20,30);b.setMotorSpeeds(20,30);run(a,2);run(b,2);expect(a.snapshot()).toEqual(b.snapshot());a.reset();expect(a.snapshot()).not.toEqual(b.snapshot());});
 it('stops before the obstacle using its sensor',()=>{const s=new Simulation(environments[1]);run(s,15,controllers.obstacle);expect(s.snapshot().collision).toBe(false);expect(s.getDistanceCm()).toBeLessThan(15);expect(s.snapshot().left).toBe(0);});
 it('follows the beginning of the line',()=>{const s=new Simulation(environments[2]);run(s,5,controllers.line);expect(s.snapshot().x).toBeGreaterThan(60);expect(Math.abs(s.snapshot().y-75)).toBeLessThan(3);});
});

describe('ground and missions', () => {
 it('samples coloured patches separately from collision geometry', () => {
  const environment = { ...environments[0], patches: [{ x: 35, y: 73, width: 3, height: 2, color: 'red' as const }] };
  const sim = new Simulation(environment);
  expect(sim.getGroundSensors().map(sensor => sensor.color)).toEqual(['rot', 'rot', 'weiß', 'weiß']);
  expect(sim.getGroundSensors()[0].rgb).toEqual([255, 0, 0]);
 });
 it('evaluates a declarative stop goal and collision rule', () => {
  const environment = { ...environments[0], zones: { target: { x: 29, y: 74, width: 2, height: 2 } }, goals: [{ type: 'stop' as const, zone: 'target' }, { type: 'noCollision' as const }] };
  const sim = new Simulation(environment);
  expect(sim.snapshot().mission).toBe('Mission erfüllt');
  sim.setMotorSpeeds(10, 10);
  expect(sim.snapshot().mission).toBe('Noch nicht erreicht');
 });
 it('follows the curved course to its target', () => {
  const sim = new Simulation(environments[2]);
  let reached = false;
  for (let i = 0; i < 18 * 60; i++) {
   controllers.line(sim);
   sim.step(1 / 60);
   if (sim.snapshot().mission === 'Mission erfüllt') { reached = true; break; }
  }
  expect(reached).toBe(true);
  expect(sim.snapshot().collision).toBe(false);
 });
});
