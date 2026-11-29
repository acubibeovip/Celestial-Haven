import { TILE_SIZE, type Position } from '../../domain/world/movement';

export function publishFeet(canvas: HTMLCanvasElement, { x, y }: Position): void {
  const tileX = Math.floor(x / TILE_SIZE);
  const tileY = Math.floor(y / TILE_SIZE);
  canvas.dataset.feetX = String(Math.round(x));
  canvas.dataset.feetY = String(Math.round(y));
  canvas.dataset.feetTile = `${tileX},${tileY}`;
}

export function clearFeet(canvas: HTMLCanvasElement): void {
  delete canvas.dataset.mapId;
  delete canvas.dataset.feetX;
  delete canvas.dataset.feetY;
  delete canvas.dataset.feetTile;
}
