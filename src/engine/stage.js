// The stage: turns a lesson's data into an animated SVG diagram.
//
//   const stage = createStage(svgElement, lesson);
//   stage.setStep(2);   // show step 3
//   stage.replay();     // restart the moving packets
//   stage.setPaused(true);
//   stage.destroy();
//
// How it works:
//   1. Every node in lesson.scene gets an SVG <g> once, up front.
//   2. setStep() works out what the scene looks like at that step
//      (which nodes are visible, where they are, what they say) and marks
//      the focused nodes.
//   3. A requestAnimationFrame loop glides nodes toward their targets and
//      moves the "packets" (the coloured dots) along their paths.

import { project, screenToGrid, TILE_H } from './iso.js';
import { drawShape, labelAnchor, sideLabelAnchor, captionAnchor, sizeOf } from './shapes.js';
import { svgEl } from './svg.js';

const SEGMENT_SECONDS = 0.95; // time for a packet to travel one hop
const PAUSE_SECONDS = 0.8; // gap before a looping packet starts again
const PACKET_HEIGHT = 0.35; // packets float a little above the floor

// ---------------------------------------------------------------------------
// 1. Work out the scene at a given step.
//
// Steps are cumulative: `show`, `hide` and `set` from step 0..index all apply,
// so a node shown in step 2 stays shown in step 5 unless something hides it.
// `focus` and `flows` only apply to the step that lists them.

function gridPosition(def) {
  if (def.pos) return def.pos;
  if (def.at) return screenToGrid(def.at[0], def.at[1]);
  return [0, 0];
}

export function resolveScene(lesson, index) {
  const nodes = {};
  for (const [id, def] of Object.entries(lesson.scene.nodes)) {
    nodes[id] = { ...def, visible: !def.hidden };
  }
  const check = (id, where) => {
    if (!nodes[id]) throw new Error(`Lesson "${lesson.id}" step ${where}: unknown node "${id}"`);
  };
  for (let i = 0; i <= index && i < lesson.steps.length; i++) {
    const step = lesson.steps[i];
    for (const id of step.show || []) { check(id, i + 1); nodes[id].visible = true; }
    for (const id of step.hide || []) { check(id, i + 1); nodes[id].visible = false; }
    for (const [id, patch] of Object.entries(step.set || {})) {
      check(id, i + 1);
      const node = nodes[id];
      // a new `at` replaces an old `pos` and the other way round
      if (patch.at) delete node.pos;
      if (patch.pos) delete node.at;
      Object.assign(node, patch);
    }
  }
  return nodes;
}

// ---------------------------------------------------------------------------
// 2. The stage itself.

export function createStage(svg, lesson, { reducedMotion = false } = {}) {
  svg.textContent = '';
  const floorLayer = svgEl('g', { class: 'floor' }, svg);
  const linkLayer = svgEl('g', { class: 'links' }, svg);
  const nodeLayer = svgEl('g', { class: 'nodes' }, svg);
  const packetLayer = svgEl('g', { class: 'packets' }, svg);

  drawFloor(floorLayer);
  svg.setAttribute('viewBox', fitViewBox(lesson));

  // One view per node. `cur` is where it is drawn now, `target` where it is going.
  const views = {};
  for (const id of Object.keys(lesson.scene.nodes)) {
    const g = svgEl('g', { class: 'node is-hidden', 'data-id': id }, nodeLayer);
    const lift = svgEl('g', { class: 'lift' }, g);
    views[id] = { id, g, lift, cur: null, target: [0, 0, 0], drawnKey: '', visible: false };
  }

  const links = (lesson.scene.links || []).map(([a, b]) => ({
    a, b, path: svgEl('path', { class: 'link is-hidden' }, linkLayer),
  }));

  let packets = [];
  let clock = 0; // seconds since the step started (stops while paused)
  let paused = false;
  let last = performance.now();
  let frameId = 0;

  function redrawNode(view, def) {
    const key = JSON.stringify([def.kind, def.w, def.d, def.h, def.color, def.label, def.sub, def.labelSide]);
    if (key === view.drawnKey) return;
    view.drawnKey = key;
    view.lift.textContent = '';
    view.g.setAttribute('class', view.g.getAttribute('class').replace(/\bc-\S+/g, '').trim() + ` c-${def.color || 'slate'}`);
    drawShape(view.lift, def);

    if (def.label) {
      // labels sit centred above the shape, or beside it with labelSide: 'right'
      // (handy when shapes are stacked and a label would hide under the next one)
      const side = def.labelSide === 'right' ? sideLabelAnchor(def) : null;
      const y = side ? side[1] : labelAnchor(def);
      const pill = svgEl('g', { class: 'label' }, view.lift);
      const rect = svgEl('rect', { y: y - 12, height: 24, rx: 12 }, pill);
      const text = svgEl('text', { y: y + 4.5, 'text-anchor': 'middle' }, pill);
      text.textContent = def.label;
      let width = def.label.length * 7.3 + 24;
      try { width = text.getComputedTextLength() + 24 || width; } catch { /* not rendered yet */ }
      const left = side ? side[0] : -width / 2;
      rect.setAttribute('x', left);
      rect.setAttribute('width', width);
      text.setAttribute('x', left + width / 2);
    }
    if (def.sub) {
      const text = svgEl('text', { class: 'caption', x: 0, y: captionAnchor(def), 'text-anchor': 'middle' }, view.lift);
      text.textContent = def.sub;
    }
  }

  function setStep(index) {
    const step = lesson.steps[index];
    const scene = resolveScene(lesson, index);
    const focus = new Set(step.focus || []);

    for (const [id, def] of Object.entries(scene)) {
      const view = views[id];
      const [x, y] = gridPosition(def);
      view.target = [x, y, def.z || 0];
      if (!view.cur) view.cur = [...view.target];
      view.visible = def.visible;
      redrawNode(view, def);
      view.g.classList.toggle('is-hidden', !def.visible);
      view.g.classList.toggle('is-focus', focus.has(id));
      view.g.classList.toggle('is-dim', focus.size > 0 && !focus.has(id) && def.visible);
    }

    // Painter's algorithm: draw things further back first.
    Object.values(views)
      .sort((p, q) => p.target[0] + p.target[1] - (q.target[0] + q.target[1]) || p.target[2] - q.target[2])
      .forEach((view) => nodeLayer.appendChild(view.g));

    for (const link of links) {
      link.path.classList.toggle('is-hidden', !(views[link.a].visible && views[link.b].visible));
    }

    buildPackets(step.flows || []);
    clock = 0;
  }

  function buildPackets(flows) {
    packetLayer.textContent = '';
    packets = flows.map((flow) => {
      let path = flow.path || [flow.from, flow.to];
      for (const id of path) if (!views[id]) throw new Error(`Lesson "${lesson.id}": flow uses unknown node "${id}"`);
      const turnAt = path.length - 1;
      if (flow.back) path = path.concat(path.slice(0, -1).reverse());
      const g = svgEl('g', { class: 'packet' }, packetLayer);
      svgEl('circle', { class: 'glow', r: 11 }, g);
      svgEl('circle', { class: 'dot', r: 6 }, g);
      if (flow.label) {
        const t = svgEl('text', { y: -14, 'text-anchor': 'middle' }, g);
        t.textContent = flow.label;
      }
      return { flow, path, turnAt, g };
    });
  }

  function placePacket(p) {
    const hops = p.path.length - 1;
    const travel = hops * SEGMENT_SECONDS;
    let t = clock - (p.flow.delay || 0);
    if (reducedMotion) t = SEGMENT_SECONDS * 0.5;
    else if (!p.flow.once) t %= travel + PAUSE_SECONDS;
    if (t < 0 || t > travel || hops < 1) {
      p.g.style.opacity = 0;
      return;
    }
    const hop = Math.min(hops - 1, Math.floor(t / SEGMENT_SECONDS));
    const f = ease((t - hop * SEGMENT_SECONDS) / SEGMENT_SECONDS);
    const a = views[p.path[hop]].cur, b = views[p.path[hop + 1]].cur;
    const x = a[0] + (b[0] - a[0]) * f;
    const y = a[1] + (b[1] - a[1]) * f;
    const z = a[2] + (b[2] - a[2]) * f + PACKET_HEIGHT + Math.sin(Math.PI * f) * 0.35;
    const [px, py] = project(x, y, z);
    const returning = p.flow.back && hop >= p.turnAt;
    const kind = returning ? p.flow.backColor || 'res' : p.flow.color || 'req';
    p.g.setAttribute('class', `packet p-${kind}`);
    p.g.style.opacity = 1;
    p.g.setAttribute('transform', `translate(${px.toFixed(1)},${py.toFixed(1)})`);
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!paused) clock += dt;

    // glide nodes toward their targets (simple exponential smoothing)
    const k = reducedMotion ? 1 : Math.min(1, dt * 7);
    for (const view of Object.values(views)) {
      for (let i = 0; i < 3; i++) view.cur[i] += (view.target[i] - view.cur[i]) * k;
      const [px, py] = project(...view.cur);
      view.g.setAttribute('transform', `translate(${px.toFixed(1)},${py.toFixed(1)})`);
    }

    for (const link of links) {
      const [ax, ay] = project(views[link.a].cur[0], views[link.a].cur[1], 0);
      const [bx, by] = project(views[link.b].cur[0], views[link.b].cur[1], 0);
      link.path.setAttribute('d', `M${ax.toFixed(1)},${ay.toFixed(1)} L${bx.toFixed(1)},${by.toFixed(1)}`);
    }

    packets.forEach(placePacket);
    frameId = requestAnimationFrame(frame);
  }

  frameId = requestAnimationFrame(frame);

  return {
    setStep,
    replay() { clock = 0; paused = false; },
    setPaused(value) { paused = value; },
    get paused() { return paused; },
    destroy() { cancelAnimationFrame(frameId); svg.textContent = ''; },
  };
}

// ---------------------------------------------------------------------------
// Helpers

function ease(t) {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2; // ease-in-out
}

function drawFloor(g) {
  const N = 26;
  let d = '';
  for (let i = -N; i <= N; i++) {
    const [ax, ay] = project(i, -N), [bx, by] = project(i, N);
    const [cx, cy] = project(-N, i), [ex, ey] = project(N, i);
    d += `M${ax},${ay}L${bx},${by}M${cx},${cy}L${ex},${ey}`;
  }
  svgEl('path', { d }, g);
}

// Frame the camera around every position any node takes in any step, so the
// view never jumps between steps.
function fitViewBox(lesson) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < lesson.steps.length; i++) {
    for (const def of Object.values(resolveScene(lesson, i))) {
      if (!def.visible) continue;
      const [x, y] = gridPosition(def);
      const [px, py] = project(x, y, def.z || 0);
      const { w, d } = sizeOf(def);
      const half = ((w + d) * TILE_H) / 2 + 10;
      const sideLabel = def.label && def.labelSide === 'right';
      const labelHalf = def.label && !sideLabel ? def.label.length * 4 + 16 : 0;
      const captionHalf = def.sub ? def.sub.length * 3.4 : 0;
      const right = sideLabel ? sideLabelAnchor(def)[0] + def.label.length * 7.5 + 28 : 0;
      minX = Math.min(minX, px - Math.max(half, labelHalf, captionHalf));
      maxX = Math.max(maxX, px + Math.max(half, labelHalf, captionHalf, right));
      minY = Math.min(minY, py + (sideLabel ? sideLabelAnchor(def)[1] : labelAnchor(def)) - 18);
      maxY = Math.max(maxY, py + captionAnchor(def) + 10);
    }
  }
  // A minimum size keeps small scenes from being blown up, so every lesson
  // is drawn at roughly the same scale.
  const pad = 30;
  const MIN_W = 600, MIN_H = 360;
  let w = maxX - minX + pad * 2, h = maxY - minY + pad * 2;
  let x = minX - pad, y = minY - pad;
  if (w < MIN_W) { x -= (MIN_W - w) / 2; w = MIN_W; }
  if (h < MIN_H) { y -= (MIN_H - h) / 2; h = MIN_H; }
  return `${x} ${y} ${w} ${h}`;
}
