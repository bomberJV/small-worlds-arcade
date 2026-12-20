import test from 'node:test';
import assert from 'node:assert/strict';
import { bindHoldButtons } from '../arcade/controls.js';

function send(target, type, fields) {
  target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), fields));
}

function setup() {
  const view = new EventTarget(), captured = new Map();
  const buttons = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'Boost'].map(key => {
    const classes = new Set();
    return Object.assign(new EventTarget(), {
      dataset: { key },
      classList: { add: c => classes.add(c), remove: c => classes.delete(c) },
      pressed: () => classes.has('pressed'),
      contains(node) { return node === this; },
      setPointerCapture(id) { captured.set(id, this); },
      hasPointerCapture(id) { return captured.get(id) === this; }
    });
  });
  view.document = { querySelectorAll: () => buttons };
  const controls = bindHoldButtons(view, () => true, () => {});
  function down(button, pointerId, isPrimary = false, pointerType = 'touch') {
    const event = { pointerId, isPrimary, pointerType };
    send(view, 'pointerdown', event);
    send(button, 'pointerdown', event);
  }
  const [right, left, up, run] = buttons;
  return { view, captured, controls, down, right, left, up, run };
}

test('a release outside the arrow stops turning even if the button misses it', () => {
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    const { view, controls, down, right } = setup();
    down(right, 4, true);
    assert.ok(controls.read().has('ArrowRight'));
    send(view, end, { pointerId: 4 });
    assert.equal(controls.read().size, 0, end);
    assert.equal(right.pressed(), false);
  }
});

test('a missing release cannot keep turning once pointer capture ends', () => {
  const { controls, down, left, captured } = setup();
  down(left, 9, true);
  for (let i = 0; i < 900; i++) assert.ok(controls.read().has('ArrowLeft'));
  captured.delete(9);
  assert.equal(controls.read().size, 0);
  assert.equal(left.pressed(), false);
});

test('lifting a turning finger keeps walking and running with the other fingers', () => {
  for (const end of ['touchend', 'touchcancel']) {
    const { view, controls, down, left, up, run } = setup();
    down(up, 3, true); down(left, 4); down(run, 5);
    assert.equal(controls.read().size, 3);
    send(view, end, { touches: [{ target: up, identifier: 11 }, { target: run, identifier: 12 }] });
    assert.deepEqual(controls.read(), new Set(['ArrowUp', 'Boost']));
    assert.equal(left.pressed(), false);
    send(view, 'touchend', { touches: [] });
    assert.equal(controls.read().size, 0);
  }
});

test('the next primary touch clears an interrupted turn without canceling a mouse hold', () => {
  const { controls, down, up, right, left } = setup();
  down(up, 1, true, 'mouse'); down(right, 2, true); down(left, 3, true);
  assert.deepEqual(controls.read(), new Set(['ArrowUp', 'ArrowLeft']));
  assert.equal(right.pressed(), false);
});

test('one of two fingers can release the same arrow, and pause clears the other', () => {
  const { view, controls, down, right } = setup();
  down(right, 8, true); down(right, 9);
  send(view, 'pointerup', { pointerId: 8 });
  assert.ok(right.pressed() && controls.read().has('ArrowRight'));
  controls.clear();
  assert.equal(controls.read().size, 0);
  assert.equal(right.pressed(), false);
});

test('an accessibility click expires independently of a real hold on the same arrow', async () => {
  const { controls, down, right, left } = setup();
  send(right, 'click', { detail: 0 });
  send(left, 'click', { detail: 0 });
  assert.equal(controls.read().size, 2);
  down(right, 8, true);
  await new Promise(resolve => setTimeout(resolve, 200));
  assert.deepEqual(controls.read(), new Set(['ArrowRight']));
  assert.equal(right.pressed(), true);
  assert.equal(left.pressed(), false);
});
