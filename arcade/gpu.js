// The graphics card for the three 3D scenes (hub #536, parent #523). The scenes draw through Gl2d (gl2d.js), which
// turns their 2D calls into WebGL 2 triangles; this file decides whether it is used, makes the context through the
// site's shared module (`studioCard`, public/gpu/card.js; the standalone game loads a copy from ../shared/card.js)
// and takes the weak-card steps.
//
// Switches (kept for the visit; ?gpu=off and ?gpu=on come from the shared module):
//   ?arcade=2d | gpu   this surface alone: the 2D drawing, or the card even where WebGL would run in software
//   ?full=names        stage 2: the compromises removed for the card, one by one, for judging. Names, comma-separated:
//                      nebula, fade, depth (Ring Runner), light, halls, detail, trail (The Green Room),
//                      order, shadow (Sky Stack), dpr (all three); all = every one; off = none.
//   ?arcade=2d, ?gpu=off and a card in software keep the 2D drawing, which keeps its compromises.
import { Gl2d } from './gl2d.js';

// `studioCard` is a top-level const of a classic script: a global binding, not a property of globalThis.
const card = typeof studioCard !== 'undefined' ? studioCard : null;
const NAMES = ['nebula', 'fade', 'depth', 'light', 'halls', 'detail', 'trail', 'order', 'shadow', 'dpr'];

// ?full=a,b,c remembered for the visit.
function readFull() {
  let text = null;
  try {
    const q = /[?&]full=([a-z,]*)/.exec(location.search);
    if (q) sessionStorage.setItem('arcade-full', q[1]);
    text = sessionStorage.getItem('arcade-full');
  } catch { /* no storage: the address alone */ }
  if (!text || text === 'off') return new Set();
  return new Set(text === 'all' ? NAMES : text.split(',').filter(n => NAMES.includes(n)));
}
const asked = readFull();

let canvas = null, gl = null, g2 = null, failed = false, smooth = true, clock = null, scale = 1, why = 'not drawn yet';
const pacing = card?.pacer({ steps: ['smooth', 'half', 'plain'], onStep(level) {
  // Smoothing (multisampling) is fixed when the context is made, so a step to or from level 0 makes a new one.
  if (smooth !== (level === 0)) { smooth = level === 0; gl = null; g2 = null; canvas = null; }
  scale = level >= 2 ? .5 : 1;
} });
card?.surface('arcade', () => ({ on: !!card.wanted('arcade') && !failed && !!gl, why: !card.wanted('arcade') ? 'switched off' : failed ? why : 'not drawn yet',
  level: pacing.level, step: pacing.step, typical: pacing.info.typical, ms: clock?.ms, density: g2 ? g2.kx : 0 }));

function setup() {
  if (!card || failed || !card.wanted('arcade')) return null;
  if (g2 && !gl.isContextLost()) return g2;
  try {
    canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
    gl = card.context(canvas, { name: 'arcade', smooth, options: { depth: true, premultipliedAlpha: true }, lost() { why = 'context lost'; g2 = null; }, restored() { g2 = null; gl = null; canvas = null; } });
    if (!gl) { failed = true; why = 'no card'; return null; }
    clock = card.perf ? card.timer(gl) : null;
    g2 = new Gl2d(gl);
    return g2;
  } catch (error) {
    failed = true; why = 'error'; gl = null; g2 = null; console.warn('Arcade card off:', error);
    return null;
  }
}

// Is the card in use (or about to be)?
export const cardOn = () => !!setup();

// The cap on pixels per CSS pixel for the visible canvas: 2 on the 2D drawing, the device's own with ?full=dpr on the card.
export function densityCap(width, height) {
  if (asked.has('dpr') && card && pacing.level < 3 && setup()) return card.density(width, height);
  return 2;
}

// A context for the scene to draw on: the card's, or null for the real 2D one. `real` is the visible canvas's 2D context.
export function frame(real, w, h) {
  pacing?.take();
  const g = setup(); if (!g) return null;
  g.begin(real, w, h, { scale });
  g.full = pacing.level >= 3 ? NONE : asked;
  clock?.begin();
  return g;
}
const NONE = new Set();
export function done(rebuilt = false) { clock?.end(); pacing?.frame(rebuilt); }
export function fail(error) { failed = true; why = 'error'; g2 = null; gl = null; console.warn('Arcade card off:', error); }
export const fullSwitches = () => [...asked];
// For tests and ?perf: the card's state.
export const info = () => ({ on: !!g2 && !failed, level: pacing?.level ?? 0, full: [...asked], scale, stats: g2?.stats });
export const pin = level => pacing?.pin(level);
