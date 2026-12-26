/** Independent, idealised mBot2 simulation. Coordinates are cm, +x right, +y down;
 * heading is radians clockwise from +x. Wheel speeds are forward-positive RPM. */
export const robotModel = { length: 17.5, width: 13, wheelDiameter: 6.5, trackWidth: 11.5, maxRpm: 200, sensorForward: 6, sensorSpacing: 1, ultrasonicForward: 8.75, ultrasonicCone: Math.PI / 12, ultrasonicRange: 300 };
import type { Environment, Point, Rect } from './environment';
import { classifyGround } from './groundTexture';
export type GroundReading = { position: Point; rgb: readonly [number, number, number]; brightness: number; color: string; line: boolean };
export type Snapshot = { x: number; y: number; heading: number; left: number; right: number; leftEncoder: number; rightEncoder: number; gyro: number; time: number; collision: boolean; distance: number; sensors: GroundReading[]; rays: Point[]; mission: string };
export interface RobotAPI { setMotorSpeeds(left: number, right: number): void; stop(): void; getDistanceCm(): number; getGroundSensors(): readonly Omit<GroundReading, 'position'>[]; getEncoderAngleDeg(motor: 'left' | 'right'): number; resetEncoder(motor: 'left' | 'right'): void; getGyroAngleDeg(): number; resetGyro(): void; getTimeSeconds(): number }
export function transform(origin: Point, heading: number, forward: number, right: number): Point { return {x: origin.x + Math.cos(heading)*forward - Math.sin(heading)*right, y: origin.y + Math.sin(heading)*forward + Math.cos(heading)*right}; }
function inRect(p: Point, r: Rect) { return p.x>=r.x && p.x<=r.x+r.width && p.y>=r.y && p.y<=r.y+r.height; }
function intersects(x:number,y:number,h:number,r:Rect) { // Separating axes for the oriented footprint and axis-aligned rectangle.
 const c=Math.cos(h), s=Math.sin(h), dx=r.x+r.width/2-x, dy=r.y+r.height/2-y, a=robotModel.length/2, b=robotModel.width/2, rx=r.width/2, ry=r.height/2;
 return Math.abs(dx)<=rx+a*Math.abs(c)+b*Math.abs(s) && Math.abs(dy)<=ry+a*Math.abs(s)+b*Math.abs(c) && Math.abs(dx*c+dy*s)<=a+rx*Math.abs(c)+ry*Math.abs(s) && Math.abs(-dx*s+dy*c)<=b+rx*Math.abs(s)+ry*Math.abs(c);
}
function rayRect(p:Point, angle:number, r:Rect) { let lo=0, hi=Infinity; for (const [origin, direction, min, max] of [[p.x,Math.cos(angle),r.x,r.x+r.width],[p.y,Math.sin(angle),r.y,r.y+r.height]]) { if (Math.abs(direction)<1e-10) { if(origin<min || origin>max) return Infinity; } else { const a=(min-origin)/direction,b=(max-origin)/direction; lo=Math.max(lo,Math.min(a,b)); hi=Math.min(hi,Math.max(a,b)); } } return hi>=lo ? lo : Infinity; }
export class Simulation implements RobotAPI {
 private x=0; private y=0; private heading=0; private left=0; private right=0; private leftEncoder=0; private rightEncoder=0; private gyro=0; private time=0; private collision=false; private reachedZones = new Set<string>();
 constructor(public readonly environment: Environment) { this.reset(); }
 reset() { ({x:this.x,y:this.y,heading:this.heading}=this.environment.spawn); this.left=this.right=this.leftEncoder=this.rightEncoder=this.gyro=this.time=0; this.collision=false; this.reachedZones.clear(); this.recordReachedZones(); }
 setMotorSpeeds(left:number,right:number) { const clamp=(n:number)=>Math.max(-robotModel.maxRpm,Math.min(robotModel.maxRpm,Number.isFinite(n)?n:0)); this.left=clamp(left); this.right=clamp(right); }
 stop() { this.setMotorSpeeds(0,0); }
 getTimeSeconds() { return this.time; }
 getEncoderAngleDeg(motor:'left'|'right') { return motor==='left'?this.leftEncoder:this.rightEncoder; }
 resetEncoder(motor:'left'|'right') { if(motor==='left') this.leftEncoder=0; else this.rightEncoder=0; }
 getGyroAngleDeg() { return this.gyro*180/Math.PI; }
 resetGyro() { this.gyro=0; }
 private walls():Rect[] { const e=this.environment; return [...e.obstacles,{x:-10,y:-10,width:e.width+20,height:10},{x:-10,y:e.height,width:e.width+20,height:10},{x:-10,y:0,width:10,height:e.height},{x:e.width,y:0,width:10,height:e.height}]; }
 private collides(x:number,y:number,h:number) { return this.walls().some(r=>intersects(x,y,h,r)); }
 step(dt:number) { if (!(dt>0)) return; const vl=this.left*Math.PI*robotModel.wheelDiameter/60, vr=this.right*Math.PI*robotModel.wheelDiameter/60, v=(vl+vr)/2, omega=(vl-vr)/robotModel.trackWidth; const dx=v*Math.cos(this.heading+omega*dt/2)*dt,dy=v*Math.sin(this.heading+omega*dt/2)*dt,dh=omega*dt; let fraction=1;
 if(this.collides(this.x+dx,this.y+dy,this.heading+dh)) { let lo=0,hi=1; for(let i=0;i<12;i++){const m=(lo+hi)/2;if(this.collides(this.x+dx*m,this.y+dy*m,this.heading+dh*m)) hi=m; else lo=m;} fraction=lo; this.collision=true; }
 this.x+=dx*fraction;this.y+=dy*fraction;this.heading+=dh*fraction;this.gyro+=dh*fraction;this.leftEncoder+=this.left*6*dt*fraction;this.rightEncoder+=this.right*6*dt*fraction;this.time+=dt;if(fraction<1)this.stop(); this.recordReachedZones(); }
 private scan() { const start=transform({x:this.x,y:this.y},this.heading,robotModel.ultrasonicForward,0); const distances=Array.from({length:9},(_,i)=>{const a=this.heading+robotModel.ultrasonicCone*(i/8-0.5); const d=Math.min(robotModel.ultrasonicRange,...this.walls().map(r=>rayRect(start,a,r)));return {d,point:transform(start,a,d,0)};}); return {distance:Math.min(...distances.map(r=>r.d)),rays:distances.map(r=>r.point)}; }
 getDistanceCm() { return this.scan().distance; }
 private sampleGroundSensors(): GroundReading[] {
  return [-1.5, -0.5, 0.5, 1.5].map(offset => {
   const position = transform({x: this.x, y: this.y}, this.heading, robotModel.sensorForward, offset * robotModel.sensorSpacing);
   return { position, ...classifyGround(this.environment.texture.getColorAt(position.x, position.y)) };
  });
 }
 getGroundSensors(): readonly Omit<GroundReading, 'position'>[] {
  return this.sampleGroundSensors().map(({rgb, brightness, color, line}) => ({rgb, brightness, color, line}));
 }
 private recordReachedZones() {
  for (const [id, zone] of Object.entries(this.environment.zones ?? {})) {
   if (inRect({x: this.x, y: this.y}, zone)) this.reachedZones.add(id);
  }
 }
 snapshot(): Snapshot {
  const scan = this.scan();
  const goals = this.environment.goals ?? [];
  const failed = goals.some(goal => goal.type === 'noCollision' && this.collision);
  const timedOut = this.environment.timeLimit !== undefined && this.time > this.environment.timeLimit;
  const complete = goals.length > 0 && goals.every(goal => {
   if (goal.type === 'noCollision') return !this.collision;
   const zone = this.environment.zones?.[goal.zone];
   if (!zone) return false;
   if (goal.type === 'reach') return this.reachedZones.has(goal.zone);
   return inRect({x: this.x, y: this.y}, zone) && this.left === 0 && this.right === 0;
  });
  const mission = failed ? 'Kollision' : timedOut && !complete ? 'Zeit abgelaufen' : complete ? 'Mission erfüllt' : 'Noch nicht erreicht';
  return {x:this.x,y:this.y,heading:this.heading,left:this.left,right:this.right,leftEncoder:this.leftEncoder,rightEncoder:this.rightEncoder,gyro:this.getGyroAngleDeg(),time:this.time,collision:this.collision,distance:scan.distance,sensors:this.sampleGroundSensors(),rays:scan.rays,mission};
 }
}
export type Controller = (api:RobotAPI)=>void;
export const controllers: Record<string,Controller> = {
 demo: api=>{const t=api.getTimeSeconds(); if(t<3)api.setMotorSpeeds(60,60);else if(t<4.5)api.setMotorSpeeds(50,-50);else if(t<7)api.setMotorSpeeds(60,60);else api.stop();},
 obstacle: api=>{if(api.getDistanceCm()<15)api.stop();else api.setMotorSpeeds(50,50);},
 line: api=>{const sensors=api.getGroundSensors(); const weights=[-3,-1,1,3]; const active=sensors.map((s,i)=>s.line?weights[i]:0); const count=sensors.filter(s=>s.line).length; const error=count?active.reduce((a,b)=>a+b,0)/count:0;api.setMotorSpeeds(35+error*10,35-error*10);},
};
