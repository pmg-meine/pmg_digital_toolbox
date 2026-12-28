import {
  CELL_SIZE,
  WORLD_COLUMNS,
  WORLD_ROWS,
  type Actor,
  type WorldSnapshot,
} from "./world";

import type { Textures } from "./textures";

export function renderWorld(
  context: CanvasRenderingContext2D,
  snapshot: WorldSnapshot,
  textures?: Textures,
): void {
  const width = WORLD_COLUMNS * CELL_SIZE;
  const height = WORLD_ROWS * CELL_SIZE;
  context.save();
  context.clearRect(0, 0, width, height);
  if (textures) {
    for (let x = 0; x < width; x += CELL_SIZE) {
      for (let y = 0; y < height; y += CELL_SIZE)
        context.drawImage(textures.boden, x, y);
    }
  } else drawGround(context, width, height);

  // Planet.setPaintOrder lists front to back. Canvas paints back to front.
  for (const kind of ["hill", "rock", "marker"] as const) {
    for (const actor of snapshot.actors) {
      if (actor.kind !== kind) continue;
      if (!textures) {
        drawActor(context, actor);
        continue;
      }
      const image =
        actor.kind === "hill"
          ? textures.huegel
          : actor.kind === "marker"
            ? textures.marke
            : actor.color === "blau"
              ? textures.gesteinBlau
              : textures.gesteinRot;
      context.drawImage(image, actor.x * CELL_SIZE, actor.y * CELL_SIZE);
    }
  }
  drawRover(context, snapshot.rover, textures);
  // A 500 × 50 display centered on (7, 0).
  const left = 7.5 * CELL_SIZE - 250;
  if (textures) context.drawImage(textures.nachricht, left, 0);
  if (snapshot.message) {
    context.fillStyle = "#000";
    context.font = "25px sans-serif";
    context.textBaseline = "middle";
    context.fillText(snapshot.message, left + 10, 25, 480);
  }
  context.restore();
}

function drawGround(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  context.fillStyle = "#e8c9a1";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#d8b48c";
  context.fillRect(0, 0, width, CELL_SIZE);
  context.strokeStyle = "#bd9876";
  context.lineWidth = 1;
  context.beginPath();
  for (let x = 0; x <= width; x += CELL_SIZE) {
    context.moveTo(x, 0);
    context.lineTo(x, height);
  }
  for (let y = 0; y <= height; y += CELL_SIZE) {
    context.moveTo(0, y);
    context.lineTo(width, y);
  }
  context.stroke();
}

function drawActor(context: CanvasRenderingContext2D, actor: Actor): void {
  const x = actor.x * CELL_SIZE;
  const y = actor.y * CELL_SIZE;
  context.save();
  context.translate(x, y);
  if (actor.kind === "marker") {
    context.strokeStyle = "#a52020";
    context.lineWidth = 4;
    context.strokeRect(5, 5, 40, 40);
  } else if (actor.kind === "hill") {
    context.fillStyle = "#79563e";
    context.beginPath();
    context.moveTo(4, 44);
    context.lineTo(25, 7);
    context.lineTo(46, 44);
    context.closePath();
    context.fill();
  } else {
    context.fillStyle = actor.color === "blau" ? "#316d91" : "#a24438";
    context.beginPath();
    context.arc(25, 25, 12, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawRover(
  context: CanvasRenderingContext2D,
  rover: WorldSnapshot["rover"],
  textures?: Textures,
): void {
  context.save();
  context.translate((rover.x + 0.5) * CELL_SIZE, (rover.y + 0.5) * CELL_SIZE);
  context.rotate((rover.rotation * Math.PI) / 180);
  if (textures) {
    context.drawImage(textures.rover, -CELL_SIZE / 2, -CELL_SIZE / 2);
    context.restore();
    return;
  }
  context.fillStyle = "#273a45";
  context.fillRect(-18, -15, 30, 30);
  context.fillStyle = "#fff";
  context.beginPath();
  context.moveTo(18, 0);
  context.lineTo(5, -10);
  context.lineTo(5, 10);
  context.closePath();
  context.fill();
  context.restore();
}
