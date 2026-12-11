// Draws one diagram node (a box, a database cylinder, a phone…) around the
// origin. The stage moves the whole group into place with a CSS transform,
// so shapes never need to know where they are.
//
// Every solid is made of three faces: top (lightest), left and right
// (darker). The colours come from CSS classes (.c-green .t, .l, .r) so the
// light and dark themes can restyle them without touching this file.

import { points, project, TILE_W, TILE_H, LIFT } from './iso.js';
import { svgEl } from './svg.js';

const DEFAULT_SIZE = {
  box: [1.6, 1.6, 0.6],
  plate: [2.4, 2.4, 0.14],
  cyl: [1.5, 1.5, 0.9],
  person: [0.8, 0.8, 0.9],
  phone: [1.1, 0.26, 1.9],
};

export function sizeOf(def) {
  const [w, d, h] = DEFAULT_SIZE[def.kind || 'box'] || DEFAULT_SIZE.box;
  return { w: def.w ?? w, d: def.d ?? d, h: def.h ?? h };
}

// A rectangular block from z=0 up to z=h, centred on the origin.
function block(g, w, d, h) {
  const x0 = -w / 2, x1 = w / 2, y0 = -d / 2, y1 = d / 2;
  svgEl('polygon', { class: 'l', points: points([[x0, y1, 0], [x1, y1, 0], [x1, y1, h], [x0, y1, h]]) }, g);
  svgEl('polygon', { class: 'r', points: points([[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, y0, h]]) }, g);
  svgEl('polygon', { class: 't', points: points([[x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]]) }, g);
}

// A circle on the floor projects to an ellipse; a cylinder is two ellipses
// joined by straight sides.
function cylinder(g, radius, h, topOnly = false) {
  const rx = (radius * TILE_W) / Math.SQRT2;
  const ry = (radius * TILE_H) / Math.SQRT2;
  const top = -h * LIFT;
  if (!topOnly) {
    svgEl('path', {
      class: 'l',
      d: `M${-rx},${top} L${-rx},0 A${rx},${ry} 0 0 0 ${rx},0 L${rx},${top} Z`,
    }, g);
  }
  svgEl('ellipse', { class: 't', cx: 0, cy: top, rx, ry }, g);
}

export function drawShape(g, def) {
  const kind = def.kind || 'box';
  const { w, d, h } = sizeOf(def);

  if (kind === 'cyl') {
    cylinder(g, w / 2, h);
    // a couple of "disk platter" lines make it read as storage
    const rx = ((w / 2) * TILE_W) / Math.SQRT2, ry = ((w / 2) * TILE_H) / Math.SQRT2;
    for (const f of [0.35, 0.68]) {
      svgEl('path', { class: 'ring', d: `M${-rx},${-h * LIFT * f} A${rx},${ry} 0 0 0 ${rx},${-h * LIFT * f}` }, g);
    }
  } else if (kind === 'person') {
    cylinder(g, w / 2, h * 0.62);
    const [, headY] = project(0, 0, h * 0.62 + 0.42);
    svgEl('circle', { class: 't', cx: 0, cy: headY, r: 8 }, g);
  } else if (kind === 'phone') {
    block(g, w, d, h);
    // the screen is a slightly smaller quad on the left (front) face
    const x0 = -w / 2 + 0.1, x1 = w / 2 - 0.1, y = d / 2 + 0.001;
    svgEl('polygon', { class: 'screen', points: points([[x0, y, 0.18], [x1, y, 0.18], [x1, y, h - 0.15], [x0, y, h - 0.15]]) }, g);
  } else {
    block(g, w, d, h);
  }
}

// Where the label pill sits: just above the highest corner of the shape.
export function labelAnchor(def) {
  const { w, d, h } = sizeOf(def);
  const kind = def.kind || 'box';
  if (kind === 'person') return project(0, 0, h + 0.85)[1] - 6;
  if (kind === 'cyl') return -h * LIFT - ((w / 2) * TILE_H) / Math.SQRT2 - 16;
  return project(-w / 2, -d / 2, h)[1] - 16;
}

// For labelSide: 'right' — [left edge x, centre y] just past the right corner.
export function sideLabelAnchor(def) {
  const { w, d, h } = sizeOf(def);
  const [x, y] = project(w / 2, -d / 2, h / 2);
  return [x + 14, y];
}

// Where the small caption under the shape sits.
export function captionAnchor(def) {
  const { w, d } = sizeOf(def);
  const kind = def.kind || 'box';
  if (kind === 'cyl' || kind === 'person') return ((w / 2) * TILE_H) / Math.SQRT2 + 18;
  return project(w / 2, d / 2, 0)[1] + 18;
}
