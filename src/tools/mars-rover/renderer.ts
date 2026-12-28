import type { Piece } from "./layout";
import type { Textures } from "./textures";
import { CELL_SIZE, WORLD_COLUMNS, WORLD_ROWS } from "./world";

export const width = WORLD_COLUMNS * CELL_SIZE;
export const height = WORLD_ROWS * CELL_SIZE;
export const displayLeft = 7.5 * CELL_SIZE - 250;

// Only the optional, locally imported Greenfoot PNGs need a bitmap surface.
export function paintTextures(
  context: CanvasRenderingContext2D,
  pieces: Piece[],
  textures: Textures,
) {
  context.clearRect(0, 0, width, height);
  for (let x = 0; x < width; x += CELL_SIZE) {
    for (let y = 0; y < height; y += CELL_SIZE)
      context.drawImage(textures.boden, x, y);
  }
  for (const piece of pieces) {
    if (piece.kind === "rover") {
      context.save();
      context.translate(
        (piece.x + 0.5) * CELL_SIZE,
        (piece.y + 0.5) * CELL_SIZE,
      );
      context.rotate((piece.rotation * Math.PI) / 180);
      context.drawImage(textures.rover, -CELL_SIZE / 2, -CELL_SIZE / 2);
      context.restore();
      continue;
    }
    const image =
      piece.kind === "hill"
        ? textures.huegel
        : piece.kind === "marker"
          ? textures.marke
          : piece.color === "blau"
            ? textures.gesteinBlau
            : textures.gesteinRot;
    context.drawImage(image, piece.x * CELL_SIZE, piece.y * CELL_SIZE);
  }
  context.drawImage(textures.nachricht, displayLeft, 0);
}
