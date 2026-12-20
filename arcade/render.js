import { games } from './games.js';
import { flightScene } from './flight3d.js';
import { roomScene } from './room3d.js';
import { stackScene } from './stack3d.js';
import { frame, done, fail } from './gpu.js';
export { densityCap, info } from './gpu.js';
// `options`: { now, reduced } for the 3D scenes' cameras and lights.
// On the graphics card the scenes draw through Gl2d, which takes the same 2D calls; the 2D drawing below is the
// fallback (no WebGL 2, WebGL in software, ?arcade=2d, ?gpu=off) and keeps its compromises.
function draw(ctx, width, height, state, options) {
  ctx.save(); ctx.lineWidth = 1; ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  if (games[state.mode]) games[state.mode].draw(ctx,width,height,state,options);
  else if (state.mode === 'flight') flightScene(ctx, width, height, state, options);
  else if (state.mode === 'maze') roomScene(ctx, width, height, state, options);
  else stackScene(ctx, width, height, state, options);
  ctx.restore();
}
export { draw as renderCover };
export function renderGame(ctx, width, height, state, options = {}) {
  if (!width || !height) return;
  if (games[state.mode]) return draw(ctx,width,height,state,options);
  const g = frame(ctx, width, height);
  if (g) {
    try { draw(g, width, height, state, options); done(); return; }
    catch (error) { fail(error); }
  }
  draw(ctx, width, height, state, options);
}
