import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseColour } from '../arcade/gl2d.js';

// The colour strings the three scenes write: rgba() with rounded channels and any alpha, and hex with or without alpha.
test('parseColour reads the scenes\' rgba() and hex colours', () => {
  const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
  assert.ok(near(parseColour('rgba(255,128,0,0.5)'), [1, 128 / 255, 0, .5]));
  assert.ok(near(parseColour('rgba(10,20,30,1.2e-7)'), [10 / 255, 20 / 255, 30 / 255, 1.2e-7]));
  assert.ok(near(parseColour('rgb(0, 51, 255)'), [0, .2, 1, 1]));
  assert.ok(near(parseColour('#6fd2d066'), [0x6f / 255, 0xd2 / 255, 0xd0 / 255, 0x66 / 255]));
  assert.ok(near(parseColour('#abc'), [0xaa / 255, 0xbb / 255, 0xcc / 255, 1]));
  assert.ok(near(parseColour('#05101400'), [5 / 255, 16 / 255, 20 / 255, 0]));
  // Channels past the range are held to it, as a canvas does.
  assert.ok(near(parseColour('rgba(300,-5,0,2)'), [1, 0, 0, 1]));
});

test('every 2D call the scenes make on the world is one Gl2d has', () => {
  const calls = new Set();
  for (const file of ['flight3d', 'room3d', 'stack3d']) {
    const source = readFileSync(new URL(`../arcade/${file}.js`, import.meta.url), 'utf8');
    // World drawing is everything before the overlay function; the overlay draws on the real context.
    const world = source.slice(0, source.indexOf('\nfunction overlay('));
    for (const m of world.matchAll(/\bctx\.([a-zA-Z]+)\s*\(/g)) calls.add(m[1]);
  }
  const gl2d = readFileSync(new URL('../arcade/gl2d.js', import.meta.url), 'utf8');
  for (const name of calls) assert.match(gl2d, new RegExp(`\\b${name}\\s*\\(`), `Gl2d lacks ${name}()`);
});

// Stage 2 (?full=names): each name gpu.js accepts is read by a scene or by the canvas sizing, and is written up in the README.
test('every ?full switch is used and documented', () => {
  const read = file => readFileSync(new URL(`../arcade/${file}`, import.meta.url), 'utf8');
  const names = /const NAMES = \[([^\]]*)\]/.exec(read('gpu.js'))[1].match(/'([a-z]+)'/g).map(n => n.slice(1, -1));
  assert.equal(names.length, 10);
  const scenes = read('flight3d.js') + read('room3d.js') + read('stack3d.js'), readme = read('README.md');
  for (const name of names) {
    if (name === 'dpr') assert.match(read('gpu.js'), /asked\.has\('dpr'\)/);
    else assert.match(scenes, new RegExp(`wants\\(ctx, '${name}'\\)`), `no scene reads ${name}`);
    assert.match(readme, new RegExp('`' + name + '`'), `README lacks ${name}`);
  }
});
