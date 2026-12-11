// Isometric projection — the whole "3D" look is just this bit of math.
//
// The world is a flat grid (x, y) with a height (z). We draw it with the
// classic 2:1 "pixel art" isometric projection:
//
//   screenX = (x - y) * TILE_W / 2
//   screenY = (x + y) * TILE_H / 2 - z * LIFT
//
// Moving +x goes right-and-down on screen, +y goes left-and-down, +z goes up.

export const TILE_W = 46; // width of one grid tile on screen (px)
export const TILE_H = 23; // height of one grid tile on screen (px)
export const LIFT = 22; // pixels per unit of height

export function project(x, y, z = 0) {
  return [((x - y) * TILE_W) / 2, ((x + y) * TILE_H) / 2 - z * LIFT];
}

// Lessons place things with `at: [col, row]` in *screen* terms, which is much
// easier to think in: col 1 = one tile to the right, row 1 = half a tile down.
// This converts that back to grid coordinates.
export function screenToGrid(col, row) {
  return [row + col, row - col];
}

// Turns a list of [x, y, z] points into an SVG "points" attribute.
export function points(list) {
  return list.map(([x, y, z]) => project(x, y, z).map((n) => n.toFixed(1)).join(',')).join(' ');
}
