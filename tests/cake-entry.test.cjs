const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function texturePage(protocol = 'https:') {
  const html = fs.readFileSync(require.resolve('../html/index1.html'), 'utf8');
  const loader = html.match(/<script\b[^>]*src="(\.\.\/js\/galaxy-cake-(?:assets|texture)\.js)[^"]*"[^>]*>/)[1];
  const scripts = [], timers = new Map(); let timerId = 0;
  class Image { constructor() { this.naturalWidth = 0; } set src(value) { this.url = value; } get src() { return this.url; } }
  const document = {
    currentScript: { src: new URL(loader, protocol === 'file:' ? 'file:///birthday/html/index1.html' : 'https://cake.test/html/index1.html').href },
    createElement: () => ({}), head: { appendChild(script) { scripts.push(script); } }
  };
  const window = { location: { protocol } };
  const context = vm.createContext({ window, document, Image, Promise, URL,
    setTimeout(callback) { timers.set(++timerId, callback); return timerId; },
    clearTimeout(id) { timers.delete(id); }
  });
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../html', loader), 'utf8'), context);
  return { window, scripts, context, timeout() { const pending = [...timers.values()]; timers.clear(); pending.forEach(fn => fn()); } };
}

test('website texture loading uses a cacheable image instead of the embedded megabyte script', () => {
  const page = texturePage();
  const source = new URL(page.window.__cakeSideImage.src);
  assert.equal(source.protocol, 'https:');
  assert.equal(source.pathname, '/img/galaxy-cake/cake-side.webp');
  assert.equal(page.scripts.length, 0);
});

test('texture readiness remains pending until its image has loaded', async () => {
  const page = texturePage();
  let ready = false;
  page.window.__cakeSideReady.then(() => { ready = true; });
  await Promise.resolve(); assert.equal(ready, false);
  page.window.__cakeSideImage.onload();
  await page.window.__cakeSideReady; assert.equal(ready, true);
});

test('local HTML still loads the original embedded texture asynchronously', async () => {
  const page = texturePage('file:');
  const waiting = page.window.__cakeSideReady;
  assert.equal(page.scripts.length, 1);
  assert.equal(page.scripts[0].async, true);
  assert.match(page.scripts[0].src, /^file:\/\/\/birthday\/js\/galaxy-cake-assets\.js/);
  vm.runInContext(fs.readFileSync(require.resolve('../js/galaxy-cake-assets.js'), 'utf8'), page.context);
  page.scripts[0].onload();
  assert.equal(page.window.__cakeSideReady, waiting);
  page.window.__cakeSideImage.onload();
  await waiting;
  assert.match(page.window.__cakeSideImage.src, /^data:image\/png;base64,/);
});

test('network image failure can reject readiness instead of leaving the cake waiting forever', async () => {
  const page = texturePage();
  const failure = assert.rejects(page.window.__cakeSideReady);
  page.window.__cakeSideImage.onerror(new Error('network failed'));
  page.window.__cakeSideImage.onerror(new Error('backup also failed'));
  await failure;
});

test('a stalled texture has a bounded wait and can be retried without replacing the cake', async () => {
  const page = texturePage();
  const failed = assert.rejects(page.window.__cakeSideReady);
  page.timeout(); page.timeout();
  await failed;
  const previous = page.window.__cakeSideReady;
  page.window.__loadCakeSide();
  assert.notEqual(page.window.__cakeSideReady, previous);
  page.window.__cakeSideImage.onload();
  await page.window.__cakeSideReady;
});

test('a failed compressed texture retries the original painting before giving up', async () => {
  const page = texturePage();
  const waiting = page.window.__cakeSideReady;
  page.window.__cakeSideImage.onerror();
  assert.match(page.window.__cakeSideImage.src, /cake-side\.png/);
  page.window.__cakeSideImage.onload();
  await waiting;
});

for (const file of ['html/index1.html', 'html/BirthdayCake.html', 'previews/star-intro.html']) {
  test(`${file}: large scene scripts cannot block the birthday page parser`, () => {
    const filePath = path.resolve(__dirname, '..', file);
    const html = fs.readFileSync(filePath, 'utf8');
    for (const match of html.matchAll(/<script\b([^>]*src="([^"]+)"[^>]*)>/g)) {
      const diskPath = path.resolve(path.dirname(filePath), match[2].split('?')[0]);
      if (fs.statSync(diskPath).size > 300000) assert.match(match[1], /\b(?:defer|async)\b/, `${match[2]} blocks parsing`);
    }
  });
}
