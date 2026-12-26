// The drawing pad for textures. Works with a mouse, a finger, a pen or the arrow keys.
import { clamp, dist, length, resample } from './lib/field.js';
import { PENS, TEXTURE, TILE, pairs, strokePath } from './lib/texture.js';

const $ = (id) => document.getElementById(id);
const CLOSE = 26, AROUND = [-1, 0, 1].flatMap((j) => [-1, 0, 1].map((i) => [i * TILE, j * TILE]));
const points = (strokes) => strokes.reduce((sum, s) => sum + s.at.length / 2, 0);

// Turns a freehand path into a stored stroke: a tap is a dot, a loop that meets its start is a shape.
export function toStroke(path, pen, room = TEXTURE.points) {
  const move = [0, 1].map((q) => -Math.floor(clamp(path[0][q], -TILE, 2 * TILE - 1) / TILE) * TILE); // starts on the tile, wherever it was drawn
  const pts = path.map((p) => p.map((v, q) => v + move[q])), total = length(pts), most = Math.min(TEXTURE.points, room);
  const kind = total < 12 ? 'dot' : closes(path) ? 'shape' : 'line';
  if (most < { dot: 1, line: 4, shape: 8 }[kind]) return null;
  const gap = Math.max(9, total / (most - 3)), kept = kind === 'dot' ? [pts[0]] : resample(kind === 'shape' && dist(pts[0], pts.at(-1)) < 5 ? pts.slice(0, -1) : pts, gap, kind === 'shape');
  const at = kept.map((p) => p.map((v) => clamp(Math.round(v), ...TEXTURE.reach)));
  at[0] = at[0].map((v) => clamp(v, 0, TILE));
  return { kind, pen, at: at.flat() };
}
const closes = (path) => path.length > 3 && length(path) > 75 && dist(path[0], path.at(-1)) < CLOSE;

let use = () => {}, preview = () => '', strokes = [], pen = 2, live = null, cursor = null, look = { paper: '#fff', dark: '#000', colors: ['#888'] };

function draw() {
  const drawing = live && toStroke(live, pen), all = drawing ? [...strokes, drawing] : strokes;
  let html = `<rect x="-50" y="-50" width="300" height="300" fill="${look.paper}"/>`;
  all.forEach((s, i) => {
    const d = strokePath(s), skin = s.kind === 'line' ? 'none' : look.colors[i % look.colors.length];
    for (const [x, y] of AROUND) html += `<path d="${d}" transform="translate(${x} ${y})" fill="${skin}" stroke-width="${s.kind === 'line' ? PENS[s.pen - 1] : 3}"/>`;
  });
  html += `<path d="M-50-50H250V250H-50ZM0 0V200H200V0Z" fill="${look.paper}" fill-opacity=".62" stroke="none"/><rect width="200" height="200" fill="none" stroke="#17203a" stroke-width="1" stroke-dasharray="4 4"/>`;
  if (live && live.length > 3) html += `<circle cx="${live[0][0]}" cy="${live[0][1]}" r="${CLOSE / 2}" fill="${closes(live) ? 'var(--blue)' : 'none'}" fill-opacity=".25" stroke="var(--blue)" stroke-width="1.5"/>`;
  if (cursor) html += `<path d="M${cursor[0] - 9} ${cursor[1]}h18M${cursor[0]} ${cursor[1] - 9}v18" stroke="var(--red)" stroke-width="2"/>`;
  $('pad-art').innerHTML = html;
}
let queued = 0;
function changed(message = '') {
  draw();
  $('maker-undo').disabled = $('maker-clear').disabled = $('maker-use').disabled = !strokes.length;
  $('maker-note').textContent = message;
  cancelAnimationFrame(queued);
  queued = requestAnimationFrame(() => { $('maker-preview').src = preview(strokes); });
}

function finish() {
  const stroke = strokes.length < TEXTURE.strokes ? toStroke(live, pen, TEXTURE.total - points(strokes)) : null;
  live = null;
  if (stroke) strokes = [...strokes, stroke];
  changed(stroke ? '' : 'This texture is full. Undo something to make room.');
}

export function bindMaker() {
  const pad = $('pad'), dialog = $('maker');
  let pointer = null;
  const point = (e) => { const b = pad.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 300 - 50, ((e.clientY - b.top) / b.height) * 300 - 50]; };
  pad.addEventListener('pointerdown', (e) => {
    if (e.button || pointer !== null) return;
    pointer = e.pointerId;
    pad.setPointerCapture(pointer);
    cursor = null;
    live = [point(e)];
    draw();
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer || !live) return;
    const steps = e.getCoalescedEvents?.() ?? []; // some browsers have none to give
    for (const step of steps.length ? steps : [e]) { const p = point(step); if (dist(p, live.at(-1)) >= 3) live.push(p); }
    draw();
  });
  pad.addEventListener('pointerup', (e) => { if (e.pointerId === pointer) { pointer = null; if (live) finish(); } });
  pad.addEventListener('pointercancel', (e) => { if (e.pointerId === pointer) { pointer = live = null; draw(); } });
  pad.addEventListener('keydown', (e) => {
    const by = e.shiftKey ? 30 : 10, move = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[e.key];
    if (!move && e.key !== 'Enter') return;
    e.preventDefault();
    cursor ??= [TILE / 2, TILE / 2];
    if (move) { cursor = cursor.map((v, q) => clamp(v + move[q], -50, 250)); live?.push(cursor); } else if (live) return finish(); else live = [cursor];
    draw();
  });
  pad.addEventListener('blur', () => { if (cursor) { cursor = live = null; draw(); } });

  const pens = [...$('maker-pens').children];
  pens.forEach((b, i) => b.addEventListener('click', () => { pen = i + 1; pens.forEach((o) => o.setAttribute('aria-pressed', o === b)); }));
  $('maker-undo').addEventListener('click', () => { strokes = strokes.slice(0, -1); changed(); });
  $('maker-clear').addEventListener('click', () => { strokes = []; changed(); });
  $('maker-cancel').addEventListener('click', () => dialog.close());
  $('maker-use').addEventListener('click', () => { use(strokes); dialog.close(); });
}

// Opens the pad on `start`. `keep` hears every way out, so an unfinished sketch is never lost.
export function openMaker({ start, box, show, onUse, keep }) {
  [strokes, look, preview, use, live, cursor] = [start, box, show, onUse, null, null];
  $('maker').addEventListener('close', () => { live = null; keep(strokes); }, { once: true });
  $('maker').showModal();
  changed();
}
