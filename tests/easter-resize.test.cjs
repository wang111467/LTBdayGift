const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('rotating the Easter Egg rebuilds its canvases and centers the birthday text', () => {
  const html = fs.readFileSync(require.resolve('../html/EasterEgg.html'), 'utf8');
  const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('class Shard'));
  const canvases = Array.from({ length: 3 }, () => ({ width: 300, height: 150, getContext() { return new Proxy({}, { get(target, key) {
    if (key === 'measureText') return () => ({ width: 100 });
    if (key === 'getImageData') return () => { const data = new Uint8ClampedArray(108 * 300 * 4); data[3] = 255; return { width: 108, data }; };
    return target[key] || (() => {});
  }}); } }));
  const window = Object.assign(new EventTarget(), { innerWidth: 390, innerHeight: 844 });
  const timers = new Map(); let timer = 0;
  const context = vm.createContext({ window, document: { querySelectorAll: () => canvases, dispatchEvent() {} }, location: { search: '' }, console: { log() {} }, Event,
    requestAnimationFrame() {}, setTimeout(fn) { timers.set(++timer, fn); return timer; }, clearTimeout(id) { timers.delete(id); }
  });
  vm.runInContext(script, context);
  assert.equal(canvases[1].width, 390);
  window.innerWidth = 844; window.innerHeight = 390;
  window.dispatchEvent(new Event('resize'));
  for (const fn of timers.values()) fn();
  assert.equal(canvases[1].width, 844);
  assert.equal(canvases[1].height, 390);
  assert.equal(canvases[2].width, 844);
  const point = vm.runInContext('getTarget()', context);
  assert.ok(Math.abs(point.x - 422) <= 2);
  assert.ok(Math.abs(point.y - 195) <= 2);
});
