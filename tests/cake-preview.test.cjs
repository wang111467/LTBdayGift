const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { createBirthdayFlow } = require('../js/cake-flow.js');

function openCake() {
  const elements = new Map();
  const listeners = new Map();
  const timers = new Map();
  let timerId = 0;
  let now = 0;
  const document = {
    activeElement: null,
    getElementById(id) {
      if (id === 'intro') return null;
      if (!elements.has(id)) elements.set(id, {
        hidden: ['wish-step', 'choice-preview'].includes(id),
        disabled: id === 'blow-candle',
        dataset: {},
        classList: { add() {}, remove() {} },
        removeAttribute() {},
        contains() { return false; },
        focus() { document.activeElement = this; },
        addEventListener(event, callback) { this[event] = callback; }
      });
      return elements.get(id);
    },
    addEventListener(event, callback) { listeners.set(event, callback); },
    dispatchEvent(event) { listeners.get(event.type)?.(event); }
  };
  const window = { createBirthdayFlow, __birthdayScenePainted: true, __bday: { blow() {} } };
  window.top = { screen: {} };
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/galaxy-experience.js'), 'utf8'), {
    window, document, CustomEvent: class { constructor(type) { this.type = type; } },
    setTimeout(callback, delay) { timers.set(++timerId, { callback, at: now + delay }); return timerId; },
    clearTimeout(id) { timers.delete(id); }
  });
  return {
    element: id => document.getElementById(id),
    ready() { document.dispatchEvent({ type: 'birthday:ready' }); },
    advance(ms) {
      now += ms;
      for (const [id, timer] of timers) {
        if (timer.at <= now) { timers.delete(id); timer.callback(); }
      }
    }
  };
}

test('wish controls appear only after the like photo disappears', () => {
  const cake = openCake();
  cake.element('like-choice').click();
  assert.equal(cake.element('choice-preview').hidden, false);
  assert.equal(cake.element('wish-step').hidden, true);
  assert.equal(cake.element('blow-candle').disabled, true);
  cake.ready();
  assert.equal(cake.element('blow-candle').disabled, true);
  cake.advance(3199);
  assert.equal(cake.element('choice-preview').hidden, false);
  assert.equal(cake.element('wish-step').hidden, true);
  cake.advance(1);
  assert.equal(cake.element('choice-preview').hidden, true);
  assert.equal(cake.element('wish-step').hidden, false);
  assert.equal(cake.element('blow-candle').disabled, false);
});

test('dismissing a dislike photo keeps the wish controls hidden', () => {
  const cake = openCake();
  cake.element('dislike-choice').click();
  cake.advance(3200);
  assert.equal(cake.element('choice-preview').hidden, true);
  assert.equal(cake.element('wish-step').hidden, true);
  assert.equal(cake.element('choice-actions').hidden, false);
});
