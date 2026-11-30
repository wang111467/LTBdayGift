const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Only the browser's media and DOM boundaries are simulated; run the real players.
class Media extends EventTarget {
  constructor(src) { super(); this.src = src; this.paused = true; this.currentTime = 17; this.muted = false; }
  play() { this.paused = false; this.dispatchEvent(new Event('play')); return Promise.resolve(); }
  pause() { this.paused = true; this.dispatchEvent(new Event('pause')); }
  load() { this.paused = true; this.currentTime = 0; }
  getAttribute(name) { return name === 'data-intro-src' ? this.introSource || null : null; }
}
function documentFor(elements) {
  const document = new EventTarget();
  document.getElementById = id => elements[id] || null;
  return document;
}
function run(name, window, document) {
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/' + name), 'utf8'), { window, document, URL });
}
function setup({ framed = false, mobile = false, intro = true, icon = false } = {}) {
  const localAudio = new Media('https://birthday.test/music/' + (intro ? 'cake.m4a' : '1.mp3'));
  if (intro) localAudio.introSource = '../music/intro.m4a';
  const sharedAudio = new Media('https://birthday.test/music/intro.m4a');
  const root = {};
  run('persistent-music.js', root, documentFor({ 'shared-page-music': sharedAudio }));
  const button = new EventTarget();
  button.setAttribute = () => {};
  const classes = new Set(icon ? ['musicBtn', 'off'] : []);
  button.classList = {
    contains: name => classes.has(name),
    toggle(name, on) { if (on) classes.add(name); else classes.delete(name); }
  };
  button.children = icon ? [{ tagName: 'svg' }] : [];
  Object.defineProperty(button, 'textContent', { set() { button.children = []; } });
  const elements = { 'page-music': localAudio, 'music-toggle': button, intro: intro ? {} : null };
  const document = documentFor(elements);
  document.baseURI = 'https://birthday.test/html/index1.html';
  const window = { __intro: { active: intro }, parent: framed ? root : null, matchMedia: () => ({ matches: mobile }), addEventListener() {} };
  if (!framed) window.parent = window;
  run('audio-control.js', window, document);
  return { window, root, document, button, localAudio, sharedAudio, audio: framed ? sharedAudio : localAudio, removeIntro: () => { elements.intro = null; } };
}

for (const [name, options] of [
  ['standalone desktop', {}],
  ['mobile iframe', { framed: true, mobile: true }],
  ['desktop iframe', { framed: true }]
]) {
  test(name + ': no music before opening the surprise', () => {
    const page = setup(options);
    assert.equal(page.localAudio.paused, true);
    assert.equal(page.sharedAudio.paused, true);
    page.document.dispatchEvent(new Event('pointerup'));
    assert.equal(page.audio.paused, true);
    page.window.__introAudio.start();
    assert.equal(page.audio.paused, false);
    assert.equal(page.audio.currentTime, 0);
    assert.equal(page.audio.src, 'https://birthday.test/music/intro.m4a');
    page.window.__introAudio.toCake();
    assert.equal(page.audio.src, 'https://birthday.test/music/intro.m4a', 'keep the opening track while the cards still cover the cake');
    page.window.__birthdayScenePainted = true;
    page.document.dispatchEvent(new Event('birthday:painted'));
    assert.equal(page.audio.src, 'https://birthday.test/music/intro.m4a');
    page.removeIntro();
    page.document.dispatchEvent(new Event('birthday:intro-finished'));
    assert.equal(page.audio.src, 'https://birthday.test/music/cake.m4a');
    assert.equal(page.audio.currentTime, 0);
    assert.equal(page.audio.paused, false);
    page.audio.currentTime = 2;
    page.window.__introAudio.toCake();
    assert.equal(page.audio.currentTime, 2, 'repeated scene notifications must not restart the cake track');
    page.button.dispatchEvent(new Event('click'));
    assert.equal(page.audio.paused, true);
  });
}

test('the shared music remains paused when its track changes after a manual pause', () => {
  const page = setup({ framed: true, mobile: true });
  page.window.__introAudio.start();
  page.button.dispatchEvent(new Event('click'));
  page.root.birthdayMusic.setTrack('https://birthday.test/music/1.mp3');
  page.root.birthdayMusic.start();
  assert.equal(page.sharedAudio.paused, true);
});

test('a direct page without an intro keeps its existing playback behavior', () => {
  const page = setup({ intro: false });
  assert.equal(page.localAudio.paused, false);
});


test('wait for the first cake frame when loading finishes after the intro', () => {
  const page = setup();
  page.window.__introAudio.start();
  page.removeIntro();
  page.document.dispatchEvent(new Event('birthday:intro-finished'));
  assert.equal(page.audio.src, 'https://birthday.test/music/intro.m4a');
  page.window.__birthdayScenePainted = true;
  page.document.dispatchEvent(new Event('birthday:painted'));
  assert.equal(page.audio.src, 'https://birthday.test/music/cake.m4a');
});

for (const framed of [false, true]) {
  test((framed ? 'shared' : 'standalone') + ' music stays paused when switching from intro to cake', () => {
    const page = setup({ framed });
    page.window.__introAudio.start();
    assert.equal(page.audio.src, 'https://birthday.test/music/intro.m4a');
    page.button.dispatchEvent(new Event('click'));
    page.window.__birthdayScenePainted = true;
    page.removeIntro();
    page.document.dispatchEvent(new Event('birthday:intro-finished'));
    assert.equal(page.audio.src, 'https://birthday.test/music/cake.m4a');
    assert.equal(page.audio.paused, true);
    page.button.dispatchEvent(new Event('click'));
    assert.equal(page.audio.paused, false);
  });
}


test('the reference music icon is preserved and reflects actual play/pause state', () => {
  const page = setup({ icon: true });
  assert.equal(page.button.children.length, 1, 'keep the SVG icon instead of replacing it with a text note');
  assert.equal(page.button.classList.contains('off'), true);
  page.window.__introAudio.start();
  assert.equal(page.button.classList.contains('on'), true);
  assert.equal(page.button.classList.contains('off'), false);
  page.button.dispatchEvent(new Event('click'));
  assert.equal(page.button.classList.contains('on'), false);
  assert.equal(page.button.classList.contains('off'), true);
  assert.equal(page.button.children.length, 1);
});
