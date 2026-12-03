// The Green Room's walls, floors and ceilings lit per pixel on the graphics card (hub #536, ?full=light).
//
// The 2D drawing works the light out at two points of each face (a quarter-cell tile, or a quarter of a wall) and
// draws it as a gradient between them; a lamp's shadow is a line of sight from the lamp to those two points; the
// warden's lamp is judged once per hall; the lantern casts no shadow (so it lights the far side of a thin wall); fog is
// worked out at the same two points.
// Here the same surfaces go to the card as triangles with a depth buffer, and every pixel works out
//   ambient + sky, times the key light's slant       (as shadeAt in room3d.js does)
//   + each lamp, crystal and the exit within range    pow(1 - d / range, 1.6) * (.35 + .65 * lambert), where it can see the pixel
//   + the lantern, in its cone                        pow(1 - d / range, 2) * (.3 + .7 * lambert) * spot, where it can see the pixel
//     (new: the 2D drawing lets it through walls)
//   + the warden's lamp                               pow(1 - d / range, 1.5) * (.35 + .65 * lambert) * 1.1, where it can see the pixel
// and then gamma and fog by the pixel's own distance. "Can see" is the same straight-line test as inSight in
// engine.js, made per pixel by walking the grid in the shader, so shadows are exact at any size.
// Crystals, the door, lamps, the warden and the lines of the wall materials are still drawn by room3d.js through
// Gl2d, with the same depth mapping, so they are hidden by the walls in front of them.

const FLOATS = 11;   // position (3), normal (3), albedo (3), the hall's column and row (2)

const VS = `#version 300 es
in vec3 aPos; in vec3 aNormal; in vec3 aAlbedo; in vec2 aCell;
uniform vec3 uEye, uR, uU, uF; uniform vec3 uLens;   // focal, centre x, centre y (CSS pixels)
uniform vec2 uCss; uniform vec2 uRange;              // width and height in CSS pixels; near and far
out vec3 vPos; flat out vec3 vNormal; flat out vec3 vAlbedo; flat out vec2 vCell;
void main(){
  vec3 d = aPos - uEye; float zv = dot(d, uF), xv = dot(d, uR), yv = dot(d, uU);
  float n = uRange.x, f = uRange.y;
  float cx = (uLens.y / uCss.x * 2.0 - 1.0) * zv + xv * uLens.x * 2.0 / uCss.x;
  float cy = (1.0 - uLens.z / uCss.y * 2.0) * zv + yv * uLens.x * 2.0 / uCss.y;
  float cz = 2.0 * (f / (f - n) * zv - f * n / (f - n)) - zv;   // the same depth as Gl2d gives a point at distance zv
  gl_Position = vec4(cx, cy, cz, zv);
  vPos = aPos; vNormal = aNormal; vAlbedo = aAlbedo; vCell = aCell;
}`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uLights;   // two texels a light: (x, y, z, range), (r, g, b of its intensity now, 0)
uniform sampler2D uGrid;     // one texel a cell, 1 where there is wall
uniform int uCount;
uniform vec3 uEye; uniform vec3 uAmbient; uniform vec3 uFog; uniform vec4 uLook;       // gamma, fog density, 0, 0
uniform vec4 uLantern; uniform vec3 uLanternColour; uniform vec3 uLanternAim;          // x y z range; colour * strength; direction x, z, strength used
uniform vec4 uWarden;                                                                  // x y z range (0 = no lamp)
uniform vec3 uWardenColour; uniform vec3 uKey; uniform float uBack;                     // key light; 1 = hide faces turned away
in vec3 vPos; flat in vec3 vNormal; flat in vec3 vAlbedo; flat in vec2 vCell; out vec4 o;
bool wall(ivec2 c){ return texelFetch(uGrid, c, 0).r > 0.5; }
// Whether a straight line between two points of the floor plan stays inside the halls (castRay in engine.js).
bool sight(vec2 a, vec2 b){
  vec2 d = b - a; float len = length(d); if (len < 1e-3) return true;
  vec2 dir = d / len, delta = 1.0 / max(abs(dir), vec2(1e-6));
  ivec2 c = ivec2(floor(a)), end = ivec2(floor(b)), st = ivec2(dir.x < 0.0 ? -1 : 1, dir.y < 0.0 ? -1 : 1);
  vec2 t = vec2(dir.x < 0.0 ? a.x - float(c.x) : float(c.x) + 1.0 - a.x, dir.y < 0.0 ? a.y - float(c.y) : float(c.y) + 1.0 - a.y) * delta;
  for (int i = 0; i < 40; i++) {
    if (c == end) return true;
    if (t.x < t.y) { c.x += st.x; t.x += delta.x; } else { c.y += st.y; t.y += delta.y; }
    if (wall(c)) return false;
  }
  return true;
}
void main(){
  vec3 n = normalize(vNormal);
  if (uBack > 0.5 && dot(n, uEye - vPos) <= 0.0) discard;
  vec2 probe = clamp(vPos.xz + n.xz * 0.03, vCell + 0.002, vCell + 0.998);   // a little off the surface, inside its hall
  vec3 light = uAmbient * (0.7 + 0.6 * max(0.0, dot(n, uKey)));
  for (int i = 0; i < uCount; i++) {
    vec4 a = texelFetch(uLights, ivec2(2 * i, 0), 0);
    vec3 to = a.xyz - vPos; float d = length(to);
    if (d > a.w) continue;
    float lambert = dot(n, to / d); if (lambert <= 0.0) continue;
    if (!sight(a.xz, probe)) continue;
    light += texelFetch(uLights, ivec2(2 * i + 1, 0), 0).rgb * (pow(1.0 - d / a.w, 1.6) * (0.35 + 0.65 * lambert));
  }
  vec3 toL = uLantern.xyz - vPos; float dl = length(toL);
  if (dl < uLantern.w && sight(uLantern.xz, probe)) {
    float lambert = max(0.0, dot(n, toL / dl)), ahead = -(toL.x * uLanternAim.x + toL.z * uLanternAim.y) / dl;
    float spot = 0.3 + 0.7 * pow(clamp((ahead - 0.35) / 0.65, 0.0, 1.0), 1.5);
    light += uLanternColour * (pow(1.0 - dl / uLantern.w, 2.0) * (0.3 + 0.7 * lambert) * spot);
  }
  if (uWarden.w > 0.0) {
    vec3 toW = uWarden.xyz - vPos; float dw = length(toW);
    if (dw < uWarden.w && sight(uWarden.xz, probe))
      light += uWardenColour * (pow(1.0 - dw / uWarden.w, 1.5) * (0.35 + 0.65 * max(0.0, dot(n, toW / dw))) * 1.1);
  }
  float fog = exp(-length(vPos - uEye) * uLook.y);
  vec3 lit = pow(clamp(vAlbedo * light, 0.0, 1.0), vec3(uLook.x));
  o = vec4(mix(uFog, lit, fog), 1.0);
}`;

export class Lit {
  constructor(g2) {
    this.g2 = g2; const gl = this.gl = g2.gl;
    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const p = this.program = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    this.u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const info = gl.getActiveUniform(p, i); this.u[info.name] = gl.getUniformLocation(p, info.name); }
    this.meshes = new WeakMap();
    this.lightsTex = gl.createTexture(); this.gridTex = gl.createTexture(); this.lightsWide = 0; this.grids = new WeakMap();
  }

  // The floor's surfaces as triangles, made once: floors and walls, then ceilings, then the tops of the walls.
  _mesh(geo) {
    let m = this.meshes.get(geo); if (m) return m;
    const gl = this.gl, groups = [[], [], []];
    const put = (list, face) => {
      const p = face.pts, a = face.albedo, n = face.n, cell = face.owner.split(',').map(Number);
      for (const i of [0, 1, 2, 0, 2, 3]) list.push(p[i][0], p[i][1], p[i][2], n[0], n[1], n[2], a[0] / 255, a[1] / 255, a[2] / 255, cell[0], cell[1]);
    };
    for (const f of geo.faces) put(f.kind === 'ceil' ? groups[1] : groups[0], f);
    for (const f of geo.tops) put(groups[2], f);
    const data = new Float32Array([...groups[0], ...groups[1], ...groups[2]]);
    const vao = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const at = (name, size, offset) => { const l = gl.getAttribLocation(this.program, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, FLOATS * 4, offset * 4); };
    at('aPos', 3, 0); at('aNormal', 3, 3); at('aAlbedo', 3, 6); at('aCell', 2, 9);
    const counts = groups.map(g => g.length / FLOATS);
    m = { vao, buffer, counts, starts: [0, counts[0], counts[0] + counts[1]] };
    this.meshes.set(geo, m);
    return m;
  }
  _grid(grid) {
    let g = this.grids.get(grid); if (g) return g;
    const gl = this.gl, W = grid[0].length, H = grid.length, data = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) data[y * W + x] = grid[y][x] === '0' ? 0 : 255;
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, H, 0, gl.RED, gl.UNSIGNED_BYTE, data); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    g = { tex }; this.grids.set(grid, g);
    return g;
  }

  // Draws the floor. `f`: { geo, grid, cam: {eye, r, u, f, focal, cx, cy}, w, h, near, far, ambient: [r, g, b] (with the sky),
  // gamma, fog: [r, g, b] 0 to 255, density, lights: [{p, range, rgb}], lantern: {p, range, rgb, dir: [x, z]},
  // warden: {p, range} | null, key, ceilings, tops }.
  draw(f) {
    const g2 = this.g2, gl = this.gl;
    g2.depth('write', f.near, f.far);   // flushes what came before, and leaves the depth test on for the rest
    const mesh = this._mesh(f.geo), grid = this._grid(f.grid), u = this.u, cam = f.cam;
    gl.useProgram(this.program); gl.bindVertexArray(mesh.vao);
    // Lights: two texels each, in one row.
    const n = f.lights.length, data = new Float32Array(Math.max(1, n) * 8);
    f.lights.forEach((l, i) => data.set([l.p[0], l.p[1], l.p[2], l.range, l.rgb[0], l.rgb[1], l.rgb[2], 0], i * 8));
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.lightsTex);
    if (this.lightsWide < n * 2) { gl.deleteTexture(this.lightsTex); this.lightsTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.lightsTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, Math.max(64, n * 2 + 16), 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); this.lightsWide = Math.max(64, n * 2 + 16); }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (n) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n * 2, 1, gl.RGBA, gl.FLOAT, data);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, grid.tex);
    gl.uniform1i(u.uLights, 2); gl.uniform1i(u.uGrid, 3); gl.uniform1i(u.uCount, n);
    gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uR, cam.r); gl.uniform3fv(u.uU, cam.u); gl.uniform3fv(u.uF, cam.f);
    gl.uniform3f(u.uLens, cam.focal, cam.cx, cam.cy); gl.uniform2f(u.uCss, f.w, f.h); gl.uniform2f(u.uRange, f.near, f.far);
    gl.uniform3fv(u.uAmbient, f.ambient); gl.uniform3f(u.uFog, f.fog[0] / 255, f.fog[1] / 255, f.fog[2] / 255); gl.uniform4f(u.uLook, f.gamma, f.density, 0, 0);
    gl.uniform4f(u.uLantern, f.lantern.p[0], f.lantern.p[1], f.lantern.p[2], f.lantern.range); gl.uniform3fv(u.uLanternColour, f.lantern.rgb); gl.uniform3f(u.uLanternAim, f.lantern.dir[0], f.lantern.dir[1], 0);
    gl.uniform4f(u.uWarden, f.warden ? f.warden.p[0] : 0, f.warden ? f.warden.p[1] : 0, f.warden ? f.warden.p[2] : 0, f.warden ? f.warden.range : 0);
    gl.uniform3fv(u.uWardenColour, f.wardenColour); gl.uniform3fv(u.uKey, f.key); gl.uniform1f(u.uBack, 1);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    // Floors and walls always; ceilings from inside the halls; wall tops from above.
    gl.drawArrays(gl.TRIANGLES, mesh.starts[0], mesh.counts[0]);
    if (f.ceilings) gl.drawArrays(gl.TRIANGLES, mesh.starts[1], mesh.counts[1]);
    if (f.tops) gl.drawArrays(gl.TRIANGLES, mesh.starts[2], mesh.counts[2]);
    gl.activeTexture(gl.TEXTURE0);
    g2.stats.draws++;
  }
}
