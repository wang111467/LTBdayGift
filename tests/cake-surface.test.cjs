const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const THREE = require('../js/vendor/three.min.js');

function uploadSurface(isWebGL2, maxTextureSize) {
  const image = { naturalWidth: 3072, naturalHeight: 800 };
  const canvas = { width: 0, height: 0, getContext() { return { drawImage() {} }; } };
  const source = fs.readFileSync(require.resolve('../js/galaxy-cake.js'), 'utf8');
  const start = source.indexOf('pseed = 611950113;');
  const end = source.indexOf('sideTex.colorSpace', start);
  const context = vm.createContext({ THREE, window: { __cakeSideImage: image },
    renderer: { capabilities: { isWebGL2, maxTextureSize } }, document: { createElement: () => canvas } });
  vm.runInContext(source.slice(start, end), context);
  return context.sideTex.image;
}

test('capable devices upload the original painting at its full original resolution', () => {
  const image = uploadSurface(true, 4096);
  assert.equal(image.width, 3072);
  assert.equal(image.height, 800);
});

test('WebGL 1 only uses a power-of-two surface within the device limit', () => {
  const image = uploadSurface(false, 2048);
  assert.equal(image.width, 2048);
  assert.equal(image.height, 512);
});

test('small texture limits are respected without changing the painting proportions', () => {
  const image = uploadSurface(true, 1024);
  assert.equal(image.width, 1024);
  assert.equal(image.height, 267);
});
