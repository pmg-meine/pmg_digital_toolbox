import { CELL_SIZE, WORLD_COLUMNS, WORLD_ROWS, type Actor, type WorldSnapshot } from "./world";

/** Draws original, geometric placeholder artwork in the world's logical coordinates.
 * Set the canvas CSS width independently to make it responsive.
 */
export function renderWorld(context: CanvasRenderingContext2D, snapshot: WorldSnapshot): void {
  const width = WORLD_COLUMNS * CELL_SIZE;
  const height = WORLD_ROWS * CELL_SIZE;
  context.save();
  context.clearRect(0, 0, width, height);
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

  // Draw each category in a stable order so overlapping actors remain visible.
  for (const kind of ["marker", "hill", "rock"] as const) {
    snapshot.actors.filter((actor) => actor.kind === kind).forEach((actor) => drawActor(context, actor));
  }
  drawRover(context, snapshot.rover);

  if (snapshot.message) {
    context.fillStyle = "#37261e";
    context.font = "18px sans-serif";
    context.textBaseline = "middle";
    context.fillText(snapshot.message, 10, CELL_SIZE / 2, width - 20);
  }
  context.restore();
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

function drawRover(context: CanvasRenderingContext2D, rover: WorldSnapshot["rover"]): void {
  context.save();
  context.translate((rover.x + 0.5) * CELL_SIZE, (rover.y + 0.5) * CELL_SIZE);
  context.rotate(rover.rotation * Math.PI / 180);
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
