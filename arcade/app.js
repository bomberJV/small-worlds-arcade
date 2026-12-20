import { games } from './games.js';
import { pulseMaze } from './garden.js';
import { collection } from './collection.js';
import { canvasSize, safeLoad, safeSave } from '../shared/core.js';
import { DIFFICULTIES, SECTORS, FLOORS, STAGES, createFlight, createMaze, createStack, stepFlight, stepMaze, stepStack, settleStack, dropStack, validateRecords, updateRecord, recordKey } from './engine.js';
import { renderGame, renderCover, densityCap } from './render.js';
import { bindHoldButtons } from './controls.js';

const $ = selector => document.querySelector(selector), canvas = $('#game'), surface = canvasSize(canvas, densityCap), reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const copy = {
  flight: { title: 'Ring Runner', eyebrow: 'CARTRIDGE 01 / THREE SECTORS', opening: 'Aim for the center', intro: 'Fly three sectors: low orbit, a debris field where the rings drift and rocks cross the lane, and a nebula where the rings breathe. Aim for the center to build a combo and earn each sector’s medal. Three shields; a missed ring or a rock costs one.', controls: 'Steer with arrows or WASD; hold Space to boost. On touch, drag the game view to aim and hold Boost. The radar points toward the next ring.', hint: 'ARROWS / WASD TO STEER · HOLD SPACE TO BOOST · ESC TO PAUSE', canvas: 'Ring Runner game view. Use arrows or WASD to steer and hold Space to boost, or drag on touch. Escape pauses the game.', rules: 'Each pass earns 100 points and a center pass 150. Consecutive passes add up to 100 more per ring. Boost flies faster and scores half as much again per ring; it drains while held, and dead-center passes refill it. A missed ring or a rock costs a shield, and three end the run. A shield cell waits off the line in the debris field and the nebula. Each sector awards gold (every ring, most of them dead center), silver (every ring) or bronze (half). The run ends with a grade from S to C. The course is fixed at each pace, so best scores are comparable. Easygoing has six wider rings per sector, slower flight, fewer rocks and gentler movement.' },
  maze: { title: 'The Green Room', eyebrow: 'CARTRIDGE 02 / THREE FLOORS', opening: 'There is a way out.', intro: 'Collect three crystals on each floor. Follow the moth, dodge clockwork beetles and solve the Sun, Moon and Star seals to open a shortcut before you face the warden.', controls: 'Up / W goes forward; Down / S backs up. Left / A and Right / D turn. Hold Space or Shift (or Run on a phone) to run until you are winded. You can also drag the view to look around. Press E or tap Pulse to stun enemies and reveal a route.', hint: 'ARROWS / WASD TO WALK AND TURN · HOLD SPACE OR SHIFT TO RUN · E TO PULSE · ESC TO PAUSE', canvas: 'The Green Room maze. Use arrows or WASD to walk and turn, hold Space or Shift to run, drag to look around, and press E to pulse. Escape pauses the game.', rules: 'Step on the three glowing disks in the order shown at the bottom. A correct sequence puts the beetles to sleep, opens a wall and grants one shield against the warden. Pulse breaks a sting and shows the way to the nearest crystal or open door. Each floor has three crystals, and its door opens only when all three are found. The map fills in as you explore; Reveal map shows the whole floor. Running is about half again as fast as walking and spends breath (the RUN bar); run out and you are winded until a third of it comes back. On the third floor the warden wanders until it sees you, then follows you until you have been out of its sight for a few seconds. If it reaches you, you lose one of three sparks and return to the stairs, keeping the crystals you found; the third catch ends the run. There is no time limit. The fastest escape is saved for this exact maze and pace, and New maze generates a different layout. Easygoing has smaller floors, a wider lantern, a slower warden and the full map from the start.' },
  stack: { title: 'Sky Stack', eyebrow: 'CARTRIDGE 03 / THREE STAGES', opening: 'How high can you get?', intro: 'Build up through three stages: a calm morning, an afternoon of gusts that speed the slab up and slow it down, and a night when the whole tower sways. Anything hanging over the edge is cut off. Three perfect drops in a row grow the slab back a little.', controls: 'Press Space, tap the tower, or use Drop block. The active lane alternates each level. Place the slab over the dotted footprint; its shadow on the top shows what you would keep. In the last stage, drop where the leaning top will be.', hint: 'SPACE / TAP THE TOWER TO DROP · ESC TO PAUSE', canvas: 'Sky Stack tower game. Press Space or tap the tower to drop a block. Escape pauses.', rules: 'Every level earns 100 points; a perfect drop earns 150 plus a streak bonus, and near-perfect drops snap into place. Every overhang is removed from the next slab, and three perfect drops in a row grow it back a little. Miss the tower and the run ends. Complete 18 levels (12 on Easygoing, with slower movement, gentler gusts and less sway). The grade weighs perfect drops and the footprint left at the top.' },
};
const factories = { flight: createFlight, maze: createMaze, stack: createStack }, steppers = { flight: stepFlight, maze: stepMaze, stack: stepStack };
for (const [name, game] of Object.entries(games)) {
  factories[name] = game.create; steppers[name] = game.step; copy[name] = game;
}
let mode = 'flight', difficulty = 'standard', seed = 73, state = factories.flight(difficulty, seed), records = validateRecords(safeLoad('brandon-arcade-records-v2', {}));
let previousTime = 0, accumulated = 0, lastUiTime = 0, frameId = 0, visible = true, lastPhase = state.phase, finished = false, feedbackUntil = 0, endedAt = 0;
const keys = new Set();
let aim = null, lookPointer = null, soundEnabled = false, audioContext = null;
const controls = bindHoldButtons(window, () => state.phase === 'playing', () => { aim = null; });
const island = collection(() => pause(), playSound);
let gesture = null, crateUntil = 0;
const timeLabel = seconds => { const mins = Math.floor(seconds / 60); return `${mins}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`; };
function status(text) { $('#game-status').textContent = text; }
function clearInput() { games[mode]?.cancel?.(state); gesture = null; keys.clear(); controls.clear(); aim = null; lookPointer = null; }
function syncBest() {
  const value = records[recordKey(state)];
  $('#best-label').textContent = mode === 'maze' ? `FASTEST ESCAPE / MAZE ${state.seed} / ALL FLOORS` : 'PERSONAL BEST / THIS PACE';
  $('#best').textContent = Number.isFinite(value) ? mode === 'maze' ? `${timeLabel(value)}.${Math.round(value * 10) % 10}` : value.toLocaleString() : 'No record yet.';
}
function configure() {
  island.update(mode);
  const text = copy[mode]; $('#game-title').textContent = text.title; $('#game-description').textContent = text.intro; $('#game-controls').textContent = text.controls;
  // A game without rules, a hint or a canvas label hides that line rather than showing it empty or reading "undefined".
  $('#game-rules').replaceChildren(); if (text.rules) { const p = document.createElement('p'); p.textContent = text.rules; $('#game-rules').append(p); } $('#game-rules').closest('details').hidden = !text.rules;
  $('#input-hint').textContent = text.hint || ''; $('#input-hint').hidden = !text.hint; canvas.setAttribute('aria-label', text.canvas || `${text.title} game view. Escape pauses the game.`);
  $('#cartridge-label').textContent = `${text.title.toUpperCase()} / ${mode === 'maze' ? 'MAZE ' + seed : DIFFICULTIES[difficulty].label.toUpperCase()}`;
  $('#renderer-label').textContent = { flight: 'PERSPECTIVE 3D / RING RUNNER', maze: 'LIT 3D / THE GREEN ROOM', stack: 'LIT 3D / SKY STACK' }[mode];
  $('#new-maze').hidden = $('#map-toggle').hidden = mode !== 'maze';
  $('#action').hidden = !['maze','stack'].includes(mode);
  $('#action').textContent = mode === 'maze' ? 'Pulse' : 'Drop block ↓';
  $('#touch-controls').hidden = mode === 'stack';
  $('#game-hud').hidden = $('#renderer-label').hidden = Boolean(games[mode]);
  const names = { ArrowLeft:'←', ArrowRight:'→', ArrowUp:text.up || '↑', ArrowDown:text.down || '↓', Boost:text.boost || (mode === 'maze' ? 'Run' : 'Boost') };
  for (const button of document.querySelectorAll('[data-key]')) {
    const key = button.dataset.key, title = names[key];
    button.hidden = !(text.buttons || 'LUDRB').includes(key.replace('Arrow','')[0]);
    button.classList.toggle('word',title.length > 1); button.textContent = title;
    button.setAttribute('aria-label', title.length > 1 ? title : key.replace('Arrow',''));
  }
  document.querySelectorAll('[data-game]').forEach(b => b.setAttribute('aria-pressed', b.dataset.game === mode));
  $('#map-toggle').setAttribute('aria-pressed', Boolean(state.reveal)); $('#map-toggle').textContent = state.reveal ? 'Hide full map' : 'Reveal map';
  syncBest(); syncUi(); syncOverlay();
}
function reset(message = 'Ready when you are.') {
  clearInput(); state = factories[mode](difficulty, seed); finished = false; accumulated = 0; previousTime = 0; lastPhase = 'ready'; feedbackUntil = 0; endedAt = 0;
  $('#crate-toast').hidden = true; crateUntil = 0;
  $('#game-feedback').className = ''; status(message); configure(); requestFrame();
}
function start() {
  visible = true;
  reset(); state.phase = 'playing'; lastPhase = 'playing'; status(games[mode] ? 'Reach a checkpoint to earn a crate.' : mode === 'maze' ? `Floor 1 · ${FLOORS[0].name}. Find the three crystals, then the door.` : mode === 'flight' ? 'The first two rings are straight ahead. Aim for the center.' : 'Watch the moving slab. Drop it over the footprint.');
  syncOverlay(); canvas.focus({ preventScroll: true }); $('#game-stage').scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'center' }); requestFrame();
}
function pause(reason = 'Paused. Pick up where you left off.') {
  if (state.phase !== 'playing') return;
  state.phase = 'paused'; clearInput(); accumulated = 0; status(reason); syncOverlay(); requestFrame();
}
function togglePause() {
  if (state.phase === 'playing') pause();
  else if (state.phase === 'paused') { visible = true; state.phase = 'playing'; previousTime = 0; accumulated = 0; status('Back in the game.'); syncOverlay(); canvas.focus({ preventScroll: true }); requestFrame(); }
}
function syncOverlay() {
  const phase = state.phase, text = copy[mode], overlay = $('#game-overlay');
  overlay.hidden = phase === 'playing'; $('#pause-game').disabled = !['playing', 'paused'].includes(phase); $('#pause-game').textContent = phase === 'paused' ? 'Resume' : 'Pause';
  $('#start-game').textContent = phase === 'ready' ? 'Play' : ['won', 'lost'].includes(phase) ? 'Play again' : 'Restart'; $('#action').disabled = phase !== 'playing';
  if (phase === 'playing') return;
  $('#overlay-eyebrow').textContent = phase === 'ready' ? text.eyebrow : phase === 'paused' ? 'INTERMISSION' : phase === 'won' ? 'RUN COMPLETE' : 'ONE MORE TRY?';
  $('#overlay-title').textContent = phase === 'ready' ? text.opening : phase === 'paused' ? 'Paused.' : phase === 'won' ? { flight: 'Nice. You made it.', maze: 'Out into the air.', stack: 'Nice tower.' }[mode] : mode === 'flight' ? 'Lost the line.' : mode === 'maze' ? 'The warden has you.' : 'Missed it. One more try?';
  $('#overlay-copy').textContent = phase === 'ready' ? mode === 'maze' ? 'Walk over the seals in the order shown. Pulse stuns beetles and leads to the next crystal. Three crystals open the door.' : mode === 'flight' ? `Three sectors, ${state.rings.length} rings, three shields. Hold Space to boost.` : `${DIFFICULTIES[difficulty].stackGoal} drops to the skyline. How steady is your timing?` : phase === 'paused' ? 'Your run is paused. Press Resume or Escape to keep going.' : mode === 'maze' ? (phase === 'won' ? `Escaped maze ${seed} in ${timeLabel(state.elapsed)} · floors at ${state.splits.map(timeLabel).join(', ')} · ${state.sparks} of 3 sparks left. Try it again or carve a new path.` : `Caught on floor 3 after ${timeLabel(state.elapsed)}, with ${state.crystals} of 9 crystals. Keep moving, and run when it sees you.`) : mode === 'flight' ? `${state.grade ? 'Grade ' + state.grade + ' · ' : ''}${state.score.toLocaleString()} points · ${state.perfect} center passes · best streak ${state.longestCombo}${state.medals.length ? ' · medals ' + state.medals.map(m => m === 'none' ? '–' : m).join(', ') : ''}` : `${phase === 'won' ? 'Grade ' + state.grade + ' · ' : ''}${state.drops} ${state.drops === 1 ? 'level' : 'levels'} · ${state.perfect} perfect · best streak ${state.longestCombo}${state.mended ? ` · grew back ${state.mended}×` : ''} · ${state.score.toLocaleString()} points`;
  if (games[mode] && phase !== 'paused') {
    $('#overlay-title').textContent = phase === 'ready' ? text.opening : phase === 'won' ? text.win : text.loss;
    $('#overlay-copy').textContent = phase === 'ready' ? text.controls : text.stats(state).map(([key,val]) => key+' '+val).join(' · ');
  }
  $('#overlay-prompt').textContent = phase === 'ready' ? 'PRESS PLAY BELOW TO BEGIN' : phase === 'paused' ? 'PRESS RESUME OR ESCAPE TO CONTINUE' : 'PRESS PLAY AGAIN FOR ANOTHER RUN';
}
function syncUi() {
  if (games[mode]) {
    games[mode].stats(state).forEach(([key,value],i) => {
      const id = '#stat-' + ['one','two','three'][i];
      $(id+'-label').textContent = key; $(id).textContent = value;
    });
    return;
  }
  if (mode === 'maze') {
    $('#action').textContent = state.cooldown > 0 ? 'Pulse '+Math.ceil(state.cooldown)+'s' : 'Pulse';
    $('#action').disabled = state.phase !== 'playing' || state.cooldown > 0;
  }
  const s = state, labels = mode === 'flight' ? ['Rings', 'Combo', 'Score'] : mode === 'maze' ? ['Crystals', 'Time', 'Floor'] : ['Levels', 'Perfect', 'Score'];
  const values = mode === 'flight' ? [`${s.passed}/${s.rings.length}`, String(s.combo), s.score.toLocaleString()] : mode === 'maze' ? [`${s.crystals}/9`, timeLabel(s.elapsed), `${s.floor + 1}/${FLOORS.length}`] : [`${s.drops}/${DIFFICULTIES[difficulty].stackGoal}`, String(s.perfect), s.score.toLocaleString()];
  ['one', 'two', 'three'].forEach((key, i) => { $('#stat-' + key + '-label').textContent = labels[i]; $('#stat-' + key).textContent = values[i]; });
  $('#game-hud').textContent = mode === 'flight' ? `SHIELDS ${'●'.repeat(s.shields)}${'○'.repeat(3 - s.shields)}\nSECTOR ${s.sector + 1} · ${SECTORS[s.sector].name.toUpperCase()} · RING ${Math.min(s.passed + 1, s.rings.length)}/${s.rings.length}${s.medals.length ? '\n' + s.medals.map(m => m === 'none' ? '–' : m.toUpperCase()).join(' · ') : ''}` : mode === 'maze' ? `FLOOR ${s.floor + 1} OF ${FLOORS.length} · ${FLOORS[s.floor].name.toUpperCase()}\nCRYSTALS ${s.collected}/3 · ${timeLabel(s.elapsed)} · ${s.collected === 3 ? 'DOOR OPEN' : 'FIND ALL THREE'}` : `LEVEL ${s.drops}/${DIFFICULTIES[difficulty].stackGoal} · STAGE ${s.stage + 1} · ${STAGES[s.stage].name.toUpperCase()}\n${s.combo ? s.combo + ' PERFECT IN A ROW' + (s.combo < 3 ? ` · ${3 - s.combo} MORE TO GROW` : ' · GROWING BACK') : 'FIND YOUR TIMING'}`;
}
function feedback(event, now) {
  if (!event.text) { playSound(event.type); return; }
  status(event.text);
  // Ring Runner names a sector on the canvas as it begins; the status line carries it for screen readers.
  if (event.type === 'sector-start' || event.type === 'stage-start') { playSound('hit'); return; }
  // The Green Room titles each floor on the canvas as it begins.
  if (event.type === 'floor') { playSound('win'); return; }
  const element = $('#game-feedback'), bad = ['miss', 'impact', 'caught', 'seen'].includes(event.type);
  element.textContent = event.text; element.className = `show${bad ? ' miss' : ''}`; feedbackUntil = now + (event.type === 'sector' ? 2400 : 1600);
  playSound(event.type.startsWith('chime') ? event.type : bad ? 'miss' : event.type === 'perfect' || event.type === 'pickup' || event.type === 'gem' || event.type === 'grow' ? 'perfect' : event.type === 'sector' ? 'win' : 'hit');
}
function complete() {
  if (finished) return; finished = true; clearInput();
  const improved = updateRecord(records, state); while (Object.keys(records).length > 100) delete records[Object.keys(records)[0]];
  const saved = safeSave('brandon-arcade-records-v2', records); $('#best-note').textContent = saved ? 'Saved only in this browser.' : 'Storage unavailable; this record lasts for this visit.';
  syncBest(); status((state.phase === 'won' ? 'Run complete.' : 'Run over.') + (improved ? ' A new personal best.' : ' One more try?')); if (state.phase === 'won') playSound('win'); syncOverlay(); syncUi();
}
function input() {
  const held = controls.read();
  const pressed = key => keys.has(key) || held.has(key);
  return { x: (pressed('ArrowRight') ? 1 : 0) - (pressed('ArrowLeft') ? 1 : 0), y: (pressed('ArrowUp') ? 1 : 0) - (pressed('ArrowDown') ? 1 : 0), target: aim, boost: pressed('Boost'), sprint: pressed('Boost') || keys.has('Shift') };
}
function act() {
  if (mode === 'maze') pulseMaze(state);
  else if (mode === 'stack') dropStack(state);
  requestFrame();
}
function frame(now) {
  frameId = 0; if (document.hidden || !visible) { previousTime = 0; return; }
  const elapsed = previousTime ? Math.min((now - previousTime) / 1000, .1) : 0; previousTime = now;
  if (state.phase === 'playing') {
    accumulated += elapsed; const command = input();
    while (accumulated >= 1 / 90 && state.phase === 'playing') { steppers[mode](state, command, 1 / 90); accumulated -= 1 / 90; }
    if (island.check(state)) {
      $('#crate-toast').textContent = 'Crate earned · My island';
      $('#crate-toast').hidden = false; crateUntil = now + 2200;
    }
  } else { accumulated = 0; if (mode === 'stack' && elapsed) settleStack(state, elapsed); }
  for (const event of state.events.splice(0)) feedback(event, now);
  if (['won', 'lost'].includes(state.phase) && !finished) complete();
  if (lastPhase !== state.phase) { lastPhase = state.phase; syncOverlay(); }
  renderGame(surface.ctx, surface.w, surface.h, state, { now, reduced: reduceMotion.matches });
  if (now - lastUiTime > 100) { syncUi(); lastUiTime = now; }
  if (feedbackUntil && now > feedbackUntil) { $('#game-feedback').className = ''; feedbackUntil = 0; }
  if (crateUntil && now >= crateUntil) { $('#crate-toast').hidden = true; crateUntil = 0; }
  // Each game keeps moving before a run (the camera circles) and for a few seconds after it.
  if (['won', 'lost'].includes(state.phase) && !endedAt) endedAt = now;
  const scene = !reduceMotion.matches && (state.phase === 'ready' || (endedAt && now - endedAt < 3500));
  // Offcuts still falling after a Sky Stack run finish their fall, with or without reduced motion.
  if (state.phase === 'playing' || feedbackUntil || crateUntil || scene || (mode === 'stack' && state.pieces.length)) requestFrame();
}
function requestFrame() { if (!frameId && visible && !document.hidden) frameId = requestAnimationFrame(frame); }
// A resize clears the canvas. Use the final on-screen geometry when a scroll
// or a viewport change batches several intersection notifications together.
function refreshView() {
  const r = canvas.getBoundingClientRect();
  visible = r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0;
  if (!visible) pause('Paused while the game is out of view.');
  else requestFrame();
}
new ResizeObserver(refreshView).observe(canvas);
new IntersectionObserver(refreshView,{ threshold:[0,.03] }).observe(canvas);
addEventListener('pageshow', refreshView);
$('#island').addEventListener('close', refreshView);
const mapKey = key => ({ a: 'ArrowLeft', d: 'ArrowRight', w: 'ArrowUp', s: 'ArrowDown' })[key.toLowerCase()] || key;
// While a run is on, steering keys reach the game wherever focus is. A click on a game
// button used to hand the arrow keys back to the page, which scrolled it up and down.
const formField = target => target.closest?.('input, select, textarea, [contenteditable]');
const interactive = target => target.closest?.('button, a, summary, input, select, textarea, [contenteditable]');
function gameKey(event, key) {
  if (event.target === canvas) return true;
  if (state.phase !== 'playing' || event.ctrlKey || event.metaKey || event.altKey) return false;
  if (key.startsWith('Arrow')) return !formField(event.target);
  if (key.toLowerCase() === 'e' && mode === 'maze') return !formField(event.target);
  if (key === 'Shift') return !formField(event.target);
  return key === ' ' && !interactive(event.target);
}
document.addEventListener('keydown', event => {
  const key = mapKey(event.key);
  if (!gameKey(event, key)) return;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Escape', 'p', 'P'].includes(key)) event.preventDefault();
  if (key.toLowerCase() === 'e' && mode === 'maze' && !event.repeat) act();
  if (key === ' ') { if (mode !== 'stack') keys.add('Boost'); else if (!event.repeat) act(); }
  else if (key === 'Shift') keys.add('Shift');
  else if (key.startsWith('Arrow')) { aim = null; keys.add(key); }
});
document.addEventListener('keyup', event => { const key = mapKey(event.key); keys.delete(key); if (key === ' ') keys.delete('Boost'); });
$('#game-area').addEventListener('keydown', event => {
  if (event.key === 'Escape' || (event.key.toLowerCase() === 'p' && event.target.tagName !== 'SELECT')) {
    event.preventDefault(); if (!event.repeat) togglePause();
  }
});
canvas.addEventListener('blur', () => keys.clear());
canvas.addEventListener('pointerdown', event => {
  canvas.focus({ preventScroll: true }); if (state.phase !== 'playing') return;
  if (gesture !== null && event.pointerType === 'touch' && event.isPrimary) clearInput();
  if (gesture !== null) return;
  try { canvas.setPointerCapture(event.pointerId); } catch { return; }
  gesture = event.pointerId;
  if (games[mode]) { games[mode].pointer?.(state,'down',point(event)); return; }
  if (mode === 'stack') act();
  else if (mode === 'flight') setAim(event);
  else lookPointer = { id: event.pointerId, x: event.clientX };
});
function point(event) {
  const r = canvas.getBoundingClientRect();
  return { x:event.clientX-r.left, y:event.clientY-r.top, w:r.width, h:r.height };
}
function setAim(event) { const rect = canvas.getBoundingClientRect(); aim = { x: (event.clientX - rect.left) / rect.width * 11.6 - 5.8, y: 3.6 - (event.clientY - rect.top) / rect.height * 7.2 }; }
canvas.addEventListener('pointermove', event => {
  if (state.phase !== 'playing' || !canvas.hasPointerCapture(event.pointerId)) return;
  if (event.pointerId !== gesture) return;
  if (games[mode]) { games[mode].pointer?.(state,'move',point(event)); return; }
  if (mode === 'flight') setAim(event);
  else if (mode === 'maze' && lookPointer?.id === event.pointerId) { state.a += (event.clientX - lookPointer.x) * .007; lookPointer.x = event.clientX; }
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, e => {
  if (e.pointerId !== gesture) return;
  if (event === 'pointerup' && state.phase === 'playing') games[mode]?.pointer?.(state,'up',point(e));
  else games[mode]?.cancel?.(state);
  gesture = null; aim = null; lookPointer = null;
});
for (const type of ['blur', 'pagehide']) addEventListener(type, () => pause('Paused while you were away.'));
addEventListener('orientationchange', clearInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause('Paused while you were away.'); else { previousTime = 0; requestFrame(); } });
$('#start-game').addEventListener('click', start); $('#pause-game').addEventListener('click', togglePause); $('#action').addEventListener('click', act);
$('#difficulty').addEventListener('change', event => { difficulty = event.target.value; reset('Pace changed. Start a fresh run when you’re ready.'); });
$('#new-maze').addEventListener('click', () => { seed = seed >= 999999 ? 1 : seed + 1; reset(`Maze ${seed} is ready. Three crystals, one exit.`); });
$('#map-toggle').addEventListener('click', () => { state.reveal = !state.reveal; $('#map-toggle').setAttribute('aria-pressed', state.reveal); $('#map-toggle').textContent = state.reveal ? 'Hide full map' : 'Reveal map'; if (state.phase === 'playing') canvas.focus({ preventScroll: true }); requestFrame(); });
function choose(name) {
  if (!Object.hasOwn(factories,name)) return;
  clearInput(); mode = name; visible = true; reset();
  $('#game-area').scrollIntoView({block:'start',behavior:'instant'});
}
for (const button of document.querySelectorAll('[data-game]')) {
  const name = button.dataset.game;
  button.addEventListener('click', () => {
    choose(name);
    try { history.replaceState(null,'','#'+name); } catch { /* Embedded preview. */ }
  });
  const cover = button.querySelector('canvas'), sample = factories[name]('standard',73);
  sample.phase = 'playing'; sample.elapsed = 1;
  if (name === 'maze') sample.a = .27;
  renderCover(cover.getContext('2d'),cover.width,cover.height,sample,{now:1600,reduced:true});
}
addEventListener('hashchange', () => choose(location.hash.slice(1)));
$('#sound-toggle').addEventListener('click', async () => {
  if (soundEnabled) { soundEnabled = false; $('#sound-toggle').textContent = 'Sound off'; $('#sound-toggle').setAttribute('aria-pressed', false); return; }
  const button = $('#sound-toggle'); button.disabled = true;
  try {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    await Promise.race([audioContext.resume(), new Promise((_, reject) => setTimeout(() => reject(new Error('Audio unavailable')), 2500))]);
    soundEnabled = true; button.textContent = 'Sound on'; button.setAttribute('aria-pressed', true); playSound('hit');
  } catch { status('Sound is unavailable here. The games still work silently.'); }
  finally { button.disabled = false; }
});
function playSound(kind) {
  if (!soundEnabled || !audioContext || audioContext.state !== 'running') return;
  const effects = { punch:[94],clack:[630],fire:[165],hop:[365],flip:[556],chime0:[523],chime1:[659],chime2:[784] };
  const notes = effects[kind] || (kind === 'win' ? [392, 523.25, 659.25] : kind === 'perfect' ? [523.25, 783.99] : kind === 'miss' ? [145] : [392]);
  notes.forEach((frequency, i) => { const at = audioContext.currentTime + i * .075, oscillator = audioContext.createOscillator(), gain = audioContext.createGain(); oscillator.type = ['fire','punch'].includes(kind) ? 'triangle' : 'sine'; oscillator.frequency.setValueAtTime(frequency,at); if (effects[kind]) oscillator.frequency.exponentialRampToValueAtTime(frequency*(kind==='hop'?1.8:.47),at+.095); gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(.035, at + .008); gain.gain.exponentialRampToValueAtTime(.0001, at + .18); oscillator.connect(gain); gain.connect(audioContext.destination); oscillator.start(at); oscillator.stop(at + .2); oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); }; });
}
configure(); requestFrame();
if (location.hash) requestAnimationFrame(() => choose(location.hash.slice(1)));
// Full screen: the game column fills the screen. The Fullscreen API is used where the browser
// has it; elsewhere (iPhone Safari) the column becomes a fixed overlay.
const gameColumn = $('.game-column'), expandButton = $('#expand-game');
function setExpanded(on) {
  gameColumn.classList.toggle('expanded', on); document.documentElement.classList.toggle('game-expanded', on);
  expandButton.setAttribute('aria-pressed', on); expandButton.textContent = on ? 'Exit full screen' : 'Full screen';
  canvas.focus({ preventScroll: true }); requestFrame();
}
expandButton.addEventListener('click', async () => {
  if (!gameColumn.classList.contains('expanded')) {
    setExpanded(true);
    try { if (gameColumn.requestFullscreen && !document.fullscreenElement) await gameColumn.requestFullscreen({ navigationUI: 'hide' }); } catch { /* The overlay alone still fills the window. */ }
  } else {
    if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch { /* Already out. */ } }
    setExpanded(false);
  }
});
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && gameColumn.classList.contains('expanded')) setExpanded(false); });
