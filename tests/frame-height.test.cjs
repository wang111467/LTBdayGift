const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function host(viewport) {
  const frame = { style: {} };
  const document = { documentElement: { clientHeight: 900 }, getElementById: id => id === 'iframepage' ? frame : null };
  const window = { innerHeight: 850, visualViewport: viewport && { height: viewport, addEventListener() {} } };
  const context = { window, document, $: () => ({ on() {} }) };
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/jquery-1.8.4.min.js'), 'utf8'), context);
  return { frame, window };
}

test('entry iframe fits the visible phone viewport rather than the area behind browser bars', () => {
  const { frame, window } = host(760);
  window.onresize();
  assert.equal(frame.style.height, '760px');
});

test('entry iframe resizes again when available screen height changes', () => {
  const { frame, window } = host(760);
  window.onresize();
  window.visualViewport.height = 620;
  window.onresize();
  assert.equal(frame.style.height, '620px');
});

test('older browsers without visualViewport use innerHeight', () => {
  const { frame, window } = host(null);
  window.onresize();
  assert.equal(frame.style.height, '850px');
});
