const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the opening selected by the real default HTML, with only DOM/canvas/time simulated.
function openDefault() {
  const html = fs.readFileSync(require.resolve('../html/index1.html'), 'utf8');
  const source = html.match(/<script[^>]*src="([^\"]*(?:galaxy-intro|star-intro)[^\"]*\.js[^\"]*)"/)[1].split('?')[0];
  const frames = [], timers = [], elements = new Map(), events = [];
  let starts = 0;
  const context2d = new Proxy({}, { get(target, key) {
    if (key === 'measureText') return text => ({ width: text.length * 8 });
    if (key === 'createLinearGradient') return () => ({ addColorStop() {} });
    if (key === 'letterSpacing') return undefined;
    return target[key] || (() => {});
  }});
  class Element {
    constructor() { this.children = []; this.style = { setProperty() {} }; this.classes = new Set(); this.listeners = {}; this.classList = { add: name => this.classes.add(name), contains: name => this.classes.has(name), remove: (...names) => names.forEach(n => this.classes.delete(n)) }; }
    querySelector() { return new Element(); }
    getContext() { return context2d; }
    hasAttribute() { return false; }
    addEventListener(name, callback) { this.listeners[name] = callback; }
    appendChild(child) { this.children.push(child); }
    removeChild(child) { child.parentNode = null; }
  }
  for (const match of html.matchAll(/\bid="([^"]+)"/g)) elements.set(match[1], new Element());
  const body = new Element(); elements.get('intro').parentNode = body;
  const document = { body, documentElement: new Element(), getElementById: id => elements.get(id) || null, createElement: () => new Element(), dispatchEvent: event => events.push(event.type) };
  const window = { innerWidth: 390, innerHeight: 844, devicePixelRatio: 1, addEventListener() {}, removeEventListener() {}, __introAudio: { start() { starts++; }, toCake() {} } };
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../html', source), 'utf8'), {
    window, document, location: { search: '', hash: '' }, performance: { now: () => 13000 },
    requestAnimationFrame: callback => frames.push(callback), setTimeout: callback => timers.push(callback),
    CustomEvent: class { constructor(type) { this.type = type; } }
  });
  return { elements, window, events, starts: () => starts, frame(now) { frames.shift()(now); }, finishTimers() { timers.splice(0).forEach(fn => fn()); } };
}

test('the default entry assembles cards before automatically continuing to the cake', () => {
  const page = openDefault();
  assert.ok(page.elements.has('iStage'), 'the default opening needs its star-card stage');
  assert.equal(page.starts(), 0);
  page.frame(500);
  page.elements.get('iTap').listeners.click({ stopPropagation() {} });
  assert.equal(page.starts(), 1);
  page.frame(1000);
  page.frame(5300);
  assert.ok(page.elements.get('iStage').children.length > 10, 'the normal entry must actually assemble cards');
  assert.equal(page.window.__intro.active, true);
  page.frame(15000);
  page.finishTimers();
  assert.equal(page.window.__intro.active, false);
  assert.equal(page.elements.get('intro').parentNode, null);
  assert.ok(page.events.includes('birthday:intro-finished'));
});

test('star cards finish their entrance before shrinking away for the full-screen wishes', () => {
  const page = openDefault();
  page.window.__intro.begin();
  page.frame(1000);
  page.frame(5300);
  page.frame(8000);
  const cards = page.elements.get('iStage').children;
  assert.equal(cards.length, 90);
  assert.ok(cards.every(card => card.classes.has('gone')));
  assert.ok(cards.every(card => !card.classes.has('in')), 'entrance fill-mode must not override the exit transform/opacity');
});

test('the final birthday card has time to enter and be read before the automatic cake transition', () => {
  const page = openDefault();
  page.window.__intro.begin();
  page.frame(1000);
  page.frame(11800);
  assert.ok(page.elements.get('iCenter').classes.has('on'));
  assert.equal(page.elements.get('intro').classes.has('leave'), false);
  assert.equal(page.window.__intro.active, true);
  page.frame(13300);
  assert.equal(page.window.__intro.active, true, 'keep the birthday card readable for at least two seconds');
  page.frame(15000);
  assert.equal(page.window.__intro.active, false);
  page.finishTimers();
  assert.ok(page.events.includes('birthday:intro-finished'));
});

test('the opening cannot be skipped before the surprise gesture starts its music', () => {
  const page = openDefault();
  page.window.__intro.exit();
  page.finishTimers();
  assert.equal(page.window.__intro.active, true);
  assert.notEqual(page.elements.get('intro').parentNode, null);
  assert.equal(page.starts(), 0);
});
