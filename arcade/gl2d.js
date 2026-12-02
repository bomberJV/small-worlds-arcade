// A Canvas 2D look-alike on WebGL 2, for the three 3D scenes (hub #536, parent #523).
//
// The scenes draw with the subset of CanvasRenderingContext2D below. This object takes the same calls
// and turns them into triangles on the graphics card, in the same order, so the picture is the one the
// 2D drawing makes. Paths are filled and stroked on the card; gradients (linear, and two-circle radial
// with up to four stops) are worked out per pixel; 'lighter' adds; one circular clip is kept. Text and
// the HUD stay on the real 2D context: present() copies the card's picture into it, replays the text
// the scene asked for and hands the real context back for the overlay.
//
//   const g = new Gl2d(gl);               // gl: a WebGL 2 context on an offscreen canvas
//   g.begin(real, w, h, {scale});         // real: the visible canvas's 2D context; w, h in CSS pixels
//   ...the scene draws on g as on a 2D context...
//   const out = g.present();              // flushes, copies to `real`, returns `real`
//
// Not supported (the scenes do not use them): transforms, patterns, shadows, filters, strokeRect.
// Where the card's picture differs from Canvas 2D: edges are multisampled rather than analytic, one
// stroke() of overlapping pieces blends each piece (a path is not first merged), and line joins are
// round. Every one of them is below a pixel.

import { Lit } from './lit3d.js';

const FLOATS = 8;                       // x, y, z (distance from the lens; 0 unused), r, g, b, a, paint
const TABLE_W = 10, TABLE_H = 4096;     // paint table: one row per distinct paint state

const VS = `#version 300 es
in vec3 aPos; in vec4 aColor; in float aPaint;
uniform vec2 uSize; uniform vec2 uRange;   // near and far, for the depth buffer
out vec4 vColor; flat out float vPaint;
void main(){
  vColor = aColor; vPaint = aPaint;
  // Depth from the distance to the lens, linear in 1/z so it is right across a flat face; 0 where there is none.
  float z = aPos.z > 0.0 ? uRange.y / (uRange.y - uRange.x) - uRange.y * uRange.x / ((uRange.y - uRange.x) * aPos.z) : 0.5;
  gl_Position = vec4(aPos.x / uSize.x * 2.0 - 1.0, 1.0 - aPos.y / uSize.y * 2.0, clamp(z, 0.0, 1.0) * 2.0 - 1.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uTable; uniform sampler2D uTex; uniform vec2 uSize;
in vec4 vColor; flat in float vPaint; out vec4 o;
vec4 ramp(int row, float t, int n){
  vec4 off = texelFetch(uTable, ivec2(3, row), 0);
  vec4 c0 = texelFetch(uTable, ivec2(4, row), 0);
  if (t <= off.x) return c0;
  for (int k = 1; k < 4; k++) {
    if (k >= n) break;
    vec4 c1 = texelFetch(uTable, ivec2(4 + k, row), 0);
    float o1 = off[k];
    if (t <= o1) return mix(c0, c1, (t - off[k - 1]) / max(o1 - off[k - 1], 1e-6));
    c0 = c1;
  }
  return c0;
}
void main(){
  int id = int(vPaint + 0.5);
  vec4 h = texelFetch(uTable, ivec2(0, id), 0);       // kind, additive, alpha, stops
  vec4 clip = texelFetch(uTable, ivec2(8, id), 0);    // circle centre, radius, on
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  if (clip.w > 0.5 && distance(p, clip.xy) > clip.z) discard;
  int kind = int(h.x + 0.5);
  if (kind == 3) { vec4 t = texture(uTex, vColor.xy) * h.z; o = vec4(t.rgb, h.y > 0.5 ? 0.0 : t.a); return; }
  vec4 c;
  if (kind == 0) c = vColor;
  else {
    vec4 g0 = texelFetch(uTable, ivec2(1, id), 0), g1 = texelFetch(uTable, ivec2(2, id), 0);
    float t;
    if (kind == 1) { vec2 a = g0.xy, d = g0.zw - g0.xy; t = dot(p - a, d) / max(dot(d, d), 1e-6); }
    else {
      // Two circles: the centre and radius move together with t; take the largest t with a radius >= 0.
      vec2 c0 = g0.xy, cd = vec2(g0.w, g1.x) - c0; float r0 = g0.z, dr = g1.y - r0;
      vec2 d = p - c0; float a = dot(cd, cd) - dr * dr, b = dot(d, cd) + r0 * dr, cc = dot(d, d) - r0 * r0;
      if (abs(a) < 1e-6) t = cc / max(2.0 * b, 1e-6);
      else {
        float disc = sqrt(max(b * b - a * cc, 0.0)), s1 = (b + disc) / a, s2 = (b - disc) / a;
        float hi = max(s1, s2), lo = min(s1, s2);
        t = r0 + hi * dr >= 0.0 ? hi : lo;
      }
    }
    c = ramp(id, clamp(t, 0.0, 1.0), int(h.w + 0.5));
  }
  float a = c.a * h.z;
  o = vec4(c.rgb * a, h.y > 0.5 ? 0.0 : a);
}`;

// ---- Colours -------------------------------------------------------------------------------
const colours = new Map();
let pen = null;
const RGBA = /^rgba?\(\s*([-\d.e+]+)\s*,\s*([-\d.e+]+)\s*,\s*([-\d.e+]+)\s*(?:,\s*([-\d.e+]+)\s*)?\)$/i;
// A CSS colour as [r, g, b, a], each 0 to 1 (not premultiplied).
export function parseColour(text) {
  let c = colours.get(text);
  if (c) return c;
  let m;
  if (text[0] === '#') {
    let h = text.slice(1);
    if (h.length === 3 || h.length === 4) h = [...h].map(x => x + x).join('');
    c = [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255, h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  } else if ((m = RGBA.exec(text))) {
    c = [Math.min(1, Math.max(0, m[1] / 255)), Math.min(1, Math.max(0, m[2] / 255)), Math.min(1, Math.max(0, m[3] / 255)), m[4] === undefined ? 1 : Math.min(1, Math.max(0, +m[4]))];
  } else {
    // Anything else (a colour name, hsl()): let a 2D context say what it is.
    pen ??= document.createElement('canvas').getContext('2d');
    pen.fillStyle = '#000'; pen.fillStyle = text;
    c = parseColour(String(pen.fillStyle));
  }
  if (colours.size > 4000) colours.clear();
  colours.set(text, c);
  return c;
}

class Gradient {
  constructor(kind, geometry) { this.kind = kind; this.geometry = geometry; this.stops = []; this.epoch = -1; this.key = ''; this.id = 0; }
  addColorStop(offset, colour) {
    this.stops.push([Math.min(1, Math.max(0, offset)), parseColour(colour)]);
    this.stops.sort((a, b) => a[0] - b[0]);
  }
}

const TAU = Math.PI * 2;
// How many sides a circle of this radius (device pixels) needs to look round.
const sides = r => Math.max(8, Math.min(160, Math.ceil(Math.PI / Math.acos(1 - .08 / Math.max(r, .2)))));

export class Gl2d {
  constructor(gl) {
    this.gl = gl;
    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const p = this.program = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    this.u = { size: gl.getUniformLocation(p, 'uSize'), range: gl.getUniformLocation(p, 'uRange'), table: gl.getUniformLocation(p, 'uTable'), tex: gl.getUniformLocation(p, 'uTex') };
    this.vao = gl.createVertexArray(); this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const at = (name, n, offset) => { const l = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, FLOATS * 4, offset * 4); };
    at('aPos', 3, 0); at('aColor', 4, 3); at('aPaint', 1, 7);
    this.tableTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tableTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, TABLE_W, TABLE_H);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.imageTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.verts = new Float32Array(FLOATS * 6000); this.n = 0;
    this.table = new Float32Array(TABLE_W * 4 * TABLE_H); this.rows = 0;
    this.epoch = 0; this.flatIds = new Map();
    this.pts = []; this.starts = []; this.closed = [];
    this.stack = []; this.texts = [];
    this.stats = { frames: 0, draws: 0, vertices: 0, paints: 0 };
    this._reset();
    this.lost = false;
  }

  _reset() {
    this.fillStyle = '#000000'; this.strokeStyle = '#000000'; this.lineWidth = 1; this.lineCap = 'butt'; this.lineJoin = 'miter';
    this.globalAlpha = 1; this.globalCompositeOperation = 'source-over'; this.font = '10px sans-serif'; this.textAlign = 'left'; this.textBaseline = 'alphabetic';
    this.dash = []; this.clipCircle = null; this.stack.length = 0;
    this.z = 0;   // distance from the lens for what is drawn without its own (a glow, a rect); 0 = none
  }

  // Starts a frame. `real` is the visible canvas's 2D context; w and h are its size in CSS pixels. The card draws at
  // `scale` of the visible canvas's own pixels (1, or .5 on a weak card's half-resolution step).
  begin(real, w, h, { scale = 1 } = {}) {
    const gl = this.gl, canvas = gl.canvas, rc = real.canvas;
    this.real = real; this.w = w; this.h = h;
    const pw = Math.max(1, Math.round(rc.width * scale)), ph = Math.max(1, Math.round(rc.height * scale));
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    this.kx = pw / w; this.ky = ph / h; this.ks = Math.sqrt(this.kx * this.ky);
    gl.viewport(0, 0, pw, ph);
    gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.mode = 'off'; gl.disable(gl.DEPTH_TEST); this.near = .1; this.far = 300;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.n = 0; this.rows = 0; this.epoch++; this.flatIds.clear(); this.texts.length = 0; this.imageBound = null;
    this._reset(); this.path = false; this.beginPath();
    this.stats.frames++;
  }
  get canvas() { return this.real.canvas; }
  // The Green Room's per-pixel lit floor (?full=light), made when first asked for.
  // null where its shaders will not build (the scene then draws the face by face way).
  get lit() {
    if (this._lit === undefined) { try { this._lit = new Lit(this); } catch (error) { this._lit = null; console.warn('Arcade card: per-pixel light off:', error); } }
    return this._lit;
  }

  // ---- State ---------------------------------------------------------------------------------
  save() { this.stack.push({ f: this.fillStyle, s: this.strokeStyle, lw: this.lineWidth, lc: this.lineCap, lj: this.lineJoin, ga: this.globalAlpha, gc: this.globalCompositeOperation, font: this.font, ta: this.textAlign, tb: this.textBaseline, dash: this.dash, clip: this.clipCircle, z: this.z }); }
  restore() {
    const s = this.stack.pop(); if (!s) return;
    this.fillStyle = s.f; this.strokeStyle = s.s; this.lineWidth = s.lw; this.lineCap = s.lc; this.lineJoin = s.lj; this.globalAlpha = s.ga; this.globalCompositeOperation = s.gc;
    this.font = s.font; this.textAlign = s.ta; this.textBaseline = s.tb; this.dash = s.dash; this.clipCircle = s.clip; this.z = s.z;
  }
  setLineDash(list) { this.dash = list.length && list.every(v => v >= 0) && list.some(v => v > 0) ? (list.length % 2 ? [...list, ...list] : [...list]) : []; }
  createLinearGradient(x0, y0, x1, y1) { return new Gradient(1, [x0, y0, x1, y1]); }
  createRadialGradient(x0, y0, r0, x1, y1, r1) { return new Gradient(2, [x0, y0, r0, x1, y1, r1]); }
  // Depth (the card's real depth buffer; the 2D drawing has nothing like it): 'off' draws in the order of the calls;
  // 'write' tests against the depth buffer and writes to it; 'test' tests only (glows, trails). Paths take a third
  // number, the distance from the lens, in moveTo and lineTo (a 2D context ignores it); `z` is the one for the rest.
  depth(mode, near = this.near, far = this.far) {
    if (mode === this.mode && near === this.near && far === this.far) return;
    this.flush(); const gl = this.gl;
    this.mode = mode; this.near = near; this.far = far;
    if (mode === 'off') gl.disable(gl.DEPTH_TEST); else { gl.enable(gl.DEPTH_TEST); gl.depthMask(mode === 'write'); }
  }

  // ---- Paths ---------------------------------------------------------------------------------
  beginPath() { this.pts.length = 0; this.starts.length = 0; this.closed.length = 0; }
  moveTo(x, y, z = this.z) { this.starts.push(this.pts.length); this.closed.push(false); this.pts.push(x, y, z); }
  lineTo(x, y, z = this.z) { if (!this.starts.length) { this.moveTo(x, y, z); return; } this.pts.push(x, y, z); }
  closePath() { if (this.starts.length) this.closed[this.closed.length - 1] = true; }
  arc(x, y, r, a0, a1, ccw = false) { this.ellipse(x, y, r, r, 0, a0, a1, ccw); }
  ellipse(x, y, rx, ry, rot, a0, a1, ccw = false) {
    let sweep = a1 - a0;
    if (!ccw && sweep >= TAU) sweep = TAU; else if (ccw && sweep <= -TAU) sweep = -TAU;
    else if (!ccw && sweep < 0) sweep = (sweep % TAU + TAU) % TAU; else if (ccw && sweep > 0) sweep = -((-sweep % TAU + TAU) % TAU);
    const n = Math.max(2, Math.ceil(sides(Math.max(rx, ry) * this.ks) * Math.abs(sweep) / TAU)), cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i <= n; i++) {
      const t = a0 + sweep * i / n, px = Math.cos(t) * rx, py = Math.sin(t) * ry, X = x + px * cr - py * sr, Y = y + px * sr + py * cr;
      if (i === 0 && !this.starts.length) this.moveTo(X, Y); else this.lineTo(X, Y);
    }
  }
  clip() {
    // Only a circle (an arc of a whole turn) is kept: that is all the scenes clip to.
    if (this.starts.length === 1 && this.pts.length >= 12) {
      const p = this.pts; let cx = 0, cy = 0; const n = p.length / 3;
      for (let i = 0; i < p.length; i += 3) { cx += p[i]; cy += p[i + 1]; }
      cx /= n; cy /= n; let r = 0; for (let i = 0; i < p.length; i += 3) r = Math.max(r, Math.hypot(p[i] - cx, p[i + 1] - cy));
      this.clipCircle = [cx * this.kx, cy * this.ky, r * this.ks];
    }
  }

  // ---- Painting ------------------------------------------------------------------------------
  // The paint table row for a style under the current alpha, blend and clip.
  _paint(style) {
    const add = this.globalCompositeOperation === 'lighter' ? 1 : 0, clip = this.clipCircle, a = this.globalAlpha;
    const key = add + '|' + a + '|' + (clip ? clip.join(',') : '');
    if (typeof style === 'string') {
      let id = this.flatIds.get(key);
      if (id === undefined) { id = this._row(0, add, a, null, clip); this.flatIds.set(key, id); }
      return id;
    }
    if (style.epoch === this.epoch && style.key === key) return style.id;
    style.id = this._row(style.kind, add, a, style, clip); style.epoch = this.epoch; style.key = key;
    return style.id;
  }
  _row(kind, add, alpha, gradient, clip) {
    if (this.rows >= TABLE_H - 1) { this.flush(); this.flatIds.clear(); }
    const id = this.rows++, t = this.table, o = id * TABLE_W * 4, kx = this.kx, ky = this.ky;
    t.fill(0, o, o + TABLE_W * 4);
    t[o] = kind; t[o + 1] = add; t[o + 2] = alpha;
    if (gradient) {
      const g = gradient.geometry, stops = gradient.stops.slice(0, 4);
      t[o + 3] = stops.length || 1;
      if (kind === 1) { t[o + 4] = g[0] * kx; t[o + 5] = g[1] * ky; t[o + 6] = g[2] * kx; t[o + 7] = g[3] * ky; }
      else { t[o + 4] = g[0] * kx; t[o + 5] = g[1] * ky; t[o + 6] = g[2] * this.ks; t[o + 7] = g[3] * kx; t[o + 8] = g[4] * ky; t[o + 9] = g[5] * this.ks; }
      for (let i = 0; i < 4; i++) {
        const s = stops[Math.min(i, stops.length - 1)], c = s ? s[1] : [0, 0, 0, 0];
        t[o + 12 + i] = s ? s[0] : 1;
        t.set(c, o + 16 + i * 4);
      }
      if (!stops.length) t.set([0, 0, 0, 0], o + 16);
    }
    if (clip) { t[o + 32] = clip[0]; t[o + 33] = clip[1]; t[o + 34] = clip[2]; t[o + 35] = 1; }
    return id;
  }
  _grow(extra) {
    if (this.n + extra * FLOATS <= this.verts.length) return;
    const bigger = new Float32Array(Math.max(this.verts.length * 2, this.n + extra * FLOATS)); bigger.set(this.verts.subarray(0, this.n)); this.verts = bigger;
  }
  // Triangles carry the distance from the lens (z) at each corner; 0 where the call gave none.
  _tri(x0, y0, z0, x1, y1, z1, x2, y2, z2) {
    this._grow(3); const v = this.verts, c = this.c, id = this.id; let n = this.n;
    v[n] = x0; v[n + 1] = y0; v[n + 2] = z0; v[n + 3] = c[0]; v[n + 4] = c[1]; v[n + 5] = c[2]; v[n + 6] = c[3]; v[n + 7] = id; n += FLOATS;
    v[n] = x1; v[n + 1] = y1; v[n + 2] = z1; v[n + 3] = c[0]; v[n + 4] = c[1]; v[n + 5] = c[2]; v[n + 6] = c[3]; v[n + 7] = id; n += FLOATS;
    v[n] = x2; v[n + 1] = y2; v[n + 2] = z2; v[n + 3] = c[0]; v[n + 4] = c[1]; v[n + 5] = c[2]; v[n + 6] = c[3]; v[n + 7] = id; this.n = n + FLOATS;
  }
  _quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) { this._tri(ax, ay, az, bx, by, bz, cx, cy, cz); this._tri(ax, ay, az, cx, cy, cz, dx, dy, dz); }
  _style(style) { this.id = this._paint(style); this.c = typeof style === 'string' ? parseColour(style) : ZERO; }

  // A filled convex or concave polygon: device x, y and the distance from the lens, flat, three numbers a point.
  _fillPoly(p) {
    const n = p.length / 3; if (n < 3) return;
    let convex = true, sign = 0;
    for (let i = 0; i < n && convex; i++) {
      const j = (i + 1) % n, k = (i + 2) % n;
      const z = (p[j * 3] - p[i * 3]) * (p[k * 3 + 1] - p[j * 3 + 1]) - (p[j * 3 + 1] - p[i * 3 + 1]) * (p[k * 3] - p[j * 3]);
      if (Math.abs(z) < 1e-9) continue;
      if (!sign) sign = Math.sign(z); else if (Math.sign(z) !== sign) convex = false;
    }
    const tri = (i, j, k) => this._tri(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], p[j * 3], p[j * 3 + 1], p[j * 3 + 2], p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
    if (convex) { for (let i = 1; i < n - 1; i++) tri(0, i, i + 1); return; }
    // Ear clipping for the rest (a handful of points at most).
    let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += p[i * 3] * p[j * 3 + 1] - p[j * 3] * p[i * 3 + 1]; }
    const idx = Array.from({ length: n }, (_, i) => i), dir = area >= 0 ? 1 : -1;
    let guard = n * n;
    while (idx.length > 3 && guard--) {
      let cut = false;
      for (let k = 0; k < idx.length; k++) {
        const i0 = idx[(k + idx.length - 1) % idx.length], i1 = idx[k], i2 = idx[(k + 1) % idx.length];
        const ax = p[i0 * 3], ay = p[i0 * 3 + 1], bx = p[i1 * 3], by = p[i1 * 3 + 1], cx = p[i2 * 3], cy = p[i2 * 3 + 1];
        if (((bx - ax) * (cy - by) - (by - ay) * (cx - bx)) * dir <= 0) continue;
        let inside = false;
        for (const j of idx) {
          if (j === i0 || j === i1 || j === i2) continue;
          const px = p[j * 3], py = p[j * 3 + 1];
          const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by), d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy), d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
          if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) { inside = true; break; }
        }
        if (inside) continue;
        tri(i0, i1, i2); idx.splice(k, 1); cut = true; break;
      }
      if (!cut) break;
    }
    if (idx.length === 3) tri(idx[0], idx[1], idx[2]);
  }
  _device(from, to) { const out = [], p = this.pts; for (let i = from; i < to; i += 3) out.push(p[i] * this.kx, p[i + 1] * this.ky, p[i + 2]); return out; }
  fill() {
    this._style(this.fillStyle);
    for (let s = 0; s < this.starts.length; s++) this._fillPoly(this._device(this.starts[s], s + 1 < this.starts.length ? this.starts[s + 1] : this.pts.length));
  }
  fillRect(x, y, w, h) {
    this._style(this.fillStyle); const kx = this.kx, ky = this.ky, z = this.z;
    this._quad(x * kx, y * ky, z, (x + w) * kx, y * ky, z, (x + w) * kx, (y + h) * ky, z, x * kx, (y + h) * ky, z);
  }
  // A round cap or join: a disc.
  _disc(x, y, z, r) {
    const n = sides(r);
    for (let i = 0; i < n; i++) this._tri(x, y, z, x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r, z, x + Math.cos((i + 1) / n * TAU) * r, y + Math.sin((i + 1) / n * TAU) * r, z);
  }
  stroke() {
    this._style(this.strokeStyle);
    const half = Math.max(this.lineWidth * this.ks, 0) / 2, round = this.lineCap === 'round', roundJoin = (this.lineJoin === 'round' || this.lineJoin === 'miter') && half >= 1.1;
    if (half <= 0) return;
    for (let s = 0; s < this.starts.length; s++) {
      const a = this.starts[s], b = s + 1 < this.starts.length ? this.starts[s + 1] : this.pts.length;
      const p = this._device(a, b);
      if (this.closed[s] && p.length >= 6) p.push(p[0], p[1], p[2]);
      if (p.length < 6) {
        if (p.length === 3 && round && this.closed[s] === false) this._disc(p[0], p[1], p[2], half);
        continue;
      }
      if (this.dash.length) { for (const piece of this._dashed(p)) this._polyline(piece, half, round, roundJoin); }
      else this._polyline(p, half, round, roundJoin);
    }
  }
  _polyline(p, half, round, roundJoin) {
    const n = p.length / 3;
    for (let i = 0; i < n - 1; i++) {
      const ax = p[i * 3], ay = p[i * 3 + 1], az = p[i * 3 + 2], bx = p[i * 3 + 3], by = p[i * 3 + 4], bz = p[i * 3 + 5], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy);
      if (l < 1e-6) continue;
      const nx = -dy / l * half, ny = dx / l * half;
      this._quad(ax + nx, ay + ny, az, bx + nx, by + ny, bz, bx - nx, by - ny, bz, ax - nx, ay - ny, az);
    }
    if (round) { this._disc(p[0], p[1], p[2], half); this._disc(p[(n - 1) * 3], p[(n - 1) * 3 + 1], p[(n - 1) * 3 + 2], half); }
    if (roundJoin) for (let i = 1; i < n - 1; i++) this._disc(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], half);
    else if (n > 2) {
      // A square-edged join: fill the wedge between two segments with a triangle.
      for (let i = 1; i < n - 1; i++) {
        const ax = p[i * 3 - 3], ay = p[i * 3 - 2], bx = p[i * 3], by = p[i * 3 + 1], bz = p[i * 3 + 2], cx = p[i * 3 + 3], cy = p[i * 3 + 4];
        const l1 = Math.hypot(bx - ax, by - ay), l2 = Math.hypot(cx - bx, cy - by); if (l1 < 1e-6 || l2 < 1e-6) continue;
        const n1x = -(by - ay) / l1 * half, n1y = (bx - ax) / l1 * half, n2x = -(cy - by) / l2 * half, n2y = (cx - bx) / l2 * half;
        const turn = (bx - ax) * (cy - by) - (by - ay) * (cx - bx), sg = turn > 0 ? -1 : 1;
        this._tri(bx, by, bz, bx + sg * n1x, by + sg * n1y, bz, bx + sg * n2x, by + sg * n2y, bz);
      }
    }
  }
  // A polyline cut into dashes (device pixels, three numbers a point).
  _dashed(p) {
    const dash = this.dash.map(v => v * this.ks), out = []; let at = 0, on = true, left = dash[0], cur = [p[0], p[1], p[2]];
    for (let i = 0; i < p.length - 3; i += 3) {
      const ax = p[i], ay = p[i + 1], az = p[i + 2], bx = p[i + 3], by = p[i + 4], bz = p[i + 5], l = Math.hypot(bx - ax, by - ay);
      let done = 0;
      while (l - done > left) {
        done += left; const t = done / l, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
        if (on) { cur.push(x, y, z); out.push(cur); cur = []; } else cur = [x, y, z];
        on = !on; at = (at + 1) % dash.length; left = dash[at] || 1e-3;
      }
      left -= l - done; if (on) cur.push(bx, by, bz);
    }
    if (on && cur.length >= 6) out.push(cur);
    return out;
  }

  // ---- Images and text -------------------------------------------------------------------------
  // The scenes draw one picture: a small canvas stretched over the screen.
  drawImage(img, x, y, w = img.width, h = img.height) {
    this.flush(); const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.activeTexture(gl.TEXTURE0);
    this._style('#000'); this.id = this._row(3, this.globalCompositeOperation === 'lighter' ? 1 : 0, this.globalAlpha, null, this.clipCircle); this.c = ZERO;
    const kx = this.kx, ky = this.ky, v = this.verts; this._grow(6);
    const put = (px, py, u, t) => { const o = this.n; v[o] = px * kx; v[o + 1] = py * ky; v[o + 2] = this.z; v[o + 3] = u; v[o + 4] = t; v[o + 5] = 0; v[o + 6] = 1; v[o + 7] = this.id; this.n += FLOATS; };
    put(x, y, 0, 0); put(x + w, y, 1, 0); put(x + w, y + h, 1, 1); put(x, y, 0, 0); put(x + w, y + h, 1, 1); put(x, y + h, 0, 1);
    this.flush();
  }
  fillText(text, x, y) {
    this.texts.push({ text, x, y, fill: typeof this.fillStyle === 'string' ? this.fillStyle : '#fff', font: this.font, align: this.textAlign, base: this.textBaseline, alpha: this.globalAlpha, op: this.globalCompositeOperation });
  }

  // ---- Output --------------------------------------------------------------------------------
  flush() {
    if (!this.n && !this.rows) return;
    const gl = this.gl;
    if (this.n) {
      gl.useProgram(this.program); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.verts.subarray(0, this.n), gl.STREAM_DRAW);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tableTex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TABLE_W, this.rows, gl.RGBA, gl.FLOAT, this.table, 0);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.imageTex); gl.activeTexture(gl.TEXTURE0);
      gl.uniform2f(this.u.size, gl.canvas.width, gl.canvas.height); gl.uniform2f(this.u.range, this.near, this.far); gl.uniform1i(this.u.table, 0); gl.uniform1i(this.u.tex, 1);
      gl.drawArrays(gl.TRIANGLES, 0, this.n / FLOATS);
      this.stats.draws++; this.stats.vertices += this.n / FLOATS; this.stats.paints += this.rows;
    }
    this.n = 0; this.rows = 0; this.epoch++; this.flatIds.clear();
  }
  // Copies the card's picture into the real 2D context, writes the text the scene asked for and returns that context.
  present() {
    this.flush();
    const real = this.real, rc = real.canvas, gl = this.gl;
    real.save(); real.setTransform(1, 0, 0, 1, 0, 0); real.globalAlpha = 1; real.globalCompositeOperation = 'copy';
    real.drawImage(gl.canvas, 0, 0, gl.canvas.width, gl.canvas.height, 0, 0, rc.width, rc.height);
    real.restore();
    for (const t of this.texts) {
      real.save(); real.font = t.font; real.textAlign = t.align; real.textBaseline = t.base; real.fillStyle = t.fill; real.globalAlpha = t.alpha; real.globalCompositeOperation = t.op;
      real.fillText(t.text, t.x, t.y); real.restore();
    }
    this.texts.length = 0;
    return real;
  }
}
const ZERO = [0, 0, 0, 0];
