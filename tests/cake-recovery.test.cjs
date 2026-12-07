const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function bootPage() {
  let rejectTexture, fallbackCount = 0, renderCount = 0;
  const elements = new Map();
  for (const id of ['cake-loading', 'cake-loading-text', 'cake-retry', 'stage']) {
    elements.set(id, { hidden: id === 'cake-retry', textContent: '', innerHTML: '', listeners: {},
      classList: { add() {}, remove() {} },
      addEventListener(name, fn) { this.listeners[name] = fn; } });
  }
  const window = {
    __cakeSideImage: { naturalWidth: 0 },
    __cakeSideReady: new Promise((resolve, reject) => { rejectTexture = reject; }),
    WebGLRenderingContext: function () {}
  };
  window.__loadCakeSide = () => {
    window.__cakeSideImage = { naturalWidth: 2048 };
    window.__cakeSideReady = Promise.resolve();
  };
  const document = { getElementById: id => elements.get(id),
    createElement: () => ({ getContext: () => ({}) }), dispatchEvent() {} };
  const source = fs.readFileSync(require.resolve('../js/galaxy-cake.js'), 'utf8').split('/* =================================================================== */')[0];
  vm.runInNewContext(source + '\n})();', {
    window, document, location: { search: '' }, THREE: {},
    start3D() { renderCount++; }, start2D() { fallbackCount++; },
    CustomEvent: class {}, setTimeout() {}, clearTimeout() {}
  });
  return { window, elements, rejectTexture, fallbackCount: () => fallbackCount, renderCount: () => renderCount };
}

test('a texture failure exposes recovery instead of silently changing the cake design', async () => {
  const page = bootPage();
  page.rejectTexture(new Error('offline'));
  await Promise.resolve(); await Promise.resolve();
  assert.equal(page.fallbackCount(), 0, 'a failed download is not a reason to replace the starry cake');
  assert.equal(page.elements.get('cake-retry').hidden, false);
  assert.match(page.elements.get('cake-loading-text').textContent, /未能加载/);
  page.elements.get('cake-retry').listeners.click();
  await Promise.resolve();
  assert.equal(page.renderCount(), 1);
  assert.equal(page.fallbackCount(), 0);
});
