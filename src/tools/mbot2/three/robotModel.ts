import * as THREE from 'three';
import { robotModel, type Snapshot } from '../simulation';
import { worldHeading, worldPosition } from './coordinates';

const { length, width, wheelDiameter, trackWidth, sensorForward, sensorSpacing, ultrasonicForward } = robotModel;
const wheelRadius = wheelDiameter / 2;
const wheelWidth = width - trackWidth;
const chassisHeight = 2;
const groundClearance = 1.6;

export function createRobotModel() {
  const root = new THREE.Group();
  function material(color: number) {
    return new THREE.MeshStandardMaterial({ color, roughness: .75 });
  }
  const blue = material(0x3985b5);
  const dark = material(0x252c38);
  const metal = material(0xcbd5df);
  const yellow = material(0xf6c526);
  const screen = new THREE.MeshBasicMaterial({ color: 0xb9e8f4 });

  function box(parent: THREE.Group, size: [number, number, number], position: [number, number, number], surface: THREE.Material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), surface);
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  }

  box(root, [length, chassisHeight, trackWidth - wheelWidth],
    [0, groundClearance + chassisHeight / 2, 0], blue);

  const wheels = [-1, 1].map(side => {
    const wheel = new THREE.Group();
    wheel.position.set(0, wheelRadius, side * trackWidth / 2);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 32), dark);
    tire.rotation.x = Math.PI / 2;
    wheel.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * .65, wheelRadius * .65, wheelWidth + .1, 24), metal);
    hub.rotation.x = Math.PI / 2;
    wheel.add(hub);
    // Offset hub stripe makes encoder-driven rotation visible.
    box(wheel, [wheelRadius * .9, .35, wheelWidth + .2], [wheelRadius * .45, 0, 0], yellow);
    root.add(wheel);
    box(root, [4, 2.5, 2.5], [0, wheelRadius, side * (trackWidth / 2 - 2)], metal);
    return wheel;
  });

  const deck = groundClearance + chassisHeight;
  box(root, [length * .36, 2, width * .54], [-length * .21, deck + 1, 0], dark);
  box(root, [length * .25, .12, width * .42], [-length * .21, deck + 2.06, 0], screen);
  box(root, [1.6, 2.6, width * .64], [ultrasonicForward - .8, deck + 1.3, 0], dark);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(width * .095, width * .095, .35, 24), metal);
    eye.rotation.z = Math.PI / 2;
    eye.position.set(ultrasonicForward, deck + 1.3, side * width * .18);
    root.add(eye);
  }
  box(root, [2, .8, sensorSpacing * 4], [sensorForward, .8, 0], dark);
  for (const offset of [-1.5, -.5, .5, 1.5]) {
    box(root, [.5, .25, .5], [sensorForward, .275, offset * sensorSpacing], metal);
  }
  const arrow = new THREE.Shape();
  arrow.moveTo(length * .25, 0);
  arrow.lineTo(0, -width * .16);
  arrow.lineTo(0, width * .16);
  arrow.closePath();
  const marker = new THREE.Mesh(new THREE.ShapeGeometry(arrow), yellow);
  marker.rotation.x = -Math.PI / 2;
  marker.position.y = deck + .05;
  root.add(marker);

  return {
    root,
    ultrasonicElevation: deck + 1.3,
    update(snapshot: Snapshot) {
      root.position.set(...worldPosition(snapshot));
      root.rotation.y = worldHeading(snapshot.heading);
      wheels[0].rotation.z = -THREE.MathUtils.degToRad(snapshot.leftEncoder);
      wheels[1].rotation.z = -THREE.MathUtils.degToRad(snapshot.rightEncoder);
    },
  };
}
