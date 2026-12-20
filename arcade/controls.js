// Each finger owns one hold. Keyboard and assistive clicks get a short, independent hold.
export function bindHoldButtons(view, playing, onSteer) {
  const holds = new Map();

  function release(id) {
    const hold = holds.get(id);
    if (!hold) return;
    holds.delete(id);
    for (const other of holds.values()) if (other.button === hold.button) return;
    hold.button.classList.remove('pressed');
  }

  function press(id, button, type) {
    release(id);
    holds.set(id, { button, type });
    button.classList.add('pressed');
  }

  for (const button of view.document.querySelectorAll('[data-key]')) {
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      if (!playing()) return;
      try { button.setPointerCapture(event.pointerId); }
      catch { return; } // The pointer already ended.
      onSteer();
      press(event.pointerId, button, event.pointerType);
    });
    button.addEventListener('click', event => {
      if (event.detail !== 0 || !playing()) return;
      const id = Symbol();
      press(id, button, 'click');
      setTimeout(() => release(id), 180);
    });
  }

  // A release can land outside the button. Retire only the pointer that ended.
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    view.addEventListener(type, event => release(event.pointerId), true);
  }

  // Touch identifiers and pointer IDs can differ. A touch keeps its original
  // target, so an interrupted turn can stop while another finger keeps walking.
  function reconcileTouches(touches) {
    for (const [id, { button, type }] of holds) {
      if (type === 'touch' && !touches.some(t => button.contains(t.target))) release(id);
    }
  }
  for (const type of ['touchend', 'touchcancel']) {
    view.addEventListener(type, event => {
      if (holds.size) reconcileTouches(Array.from(event.touches));
    }, { capture: true, passive: true });
  }
  // A new first finger also recovers from an interruption with no end events.
  view.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && event.isPrimary) reconcileTouches([]);
  }, true);

  return {
    clear() {
      for (const { button } of holds.values()) button.classList.remove('pressed');
      holds.clear();
    },
    read() {
      const down = new Set();
      for (const [id, { button, type }] of holds) {
        // Even if all release events were missed, a hold ends with capture.
        if (type !== 'click' && !button.hasPointerCapture(id)) release(id);
        else down.add(button.dataset.key);
      }
      return down;
    }
  };
}
