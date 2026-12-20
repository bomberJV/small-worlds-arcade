import { games } from '../arcade/games.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The cartridge copy in app.js fills the side panel, the hint under the controls, "How to play"
// and the canvas label. A cartridge missing a field once left the hint and rules blank and read
// the canvas to screen readers as "undefined" (The Green Room, after its three floors arrived).
const source = readFileSync(new URL('../arcade/app.js', import.meta.url), 'utf8');
const block = source.match(/const copy = (\{[\s\S]*?\r?\n\});/);
const copy = Function(`return (${block[1]});`)();

test('every cartridge has its title, intro, controls, hint, canvas label and rules', () => {
  Object.assign(copy,games);
  assert.deepEqual(Object.keys(copy), ['flight','maze','stack','pass','lunar','harbor','prism','pool','vault','fight']);
  for (const [game, text] of Object.entries(copy)) {
    for (const field of ['title', 'eyebrow', 'opening', 'intro', 'controls', 'hint', 'canvas', 'rules']) {
      assert.equal(typeof text[field], 'string', `${game}.${field}`);
      assert.ok(text[field].trim().length > 0, `${game}.${field} is empty`);
    }
    assert.match(text.hint, /ESC TO PAUSE/, `${game}.hint names the pause key`);
    assert.match(text.canvas, /Escape pauses/, `${game}.canvas names the pause key`);
    assert.ok(text.canvas.startsWith(text.title), `${game}.canvas starts with the game's name`);
  }
});
test('The Green Room names its controls: walk, turn, run, look and pause', () => {
  const { hint, canvas, rules } = copy.maze;
  assert.match(hint, /WASD/); assert.match(hint, /SPACE OR SHIFT TO RUN/);
  assert.match(canvas, /Space or Shift to run/); assert.match(canvas, /drag to look/);
  for (const word of ['three crystals', 'Reveal map', 'winded', 'warden', 'sparks', 'Easygoing']) assert.ok(rules.includes(word), word);
});
