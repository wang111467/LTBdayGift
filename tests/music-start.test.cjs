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
}
function documentFor(elements) {
  const document = new EventTarget();
  document.getElementById = id => elements[id] || null;
  return document;
}
function run(name, window, document) {
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/' + name), 'utf8'), { window, document });
}
function setup({ framed = false, mobile = false, intro = true } = {}) {
  const localAudio = new Media('https://birthday.test/music/' + (intro ? '2' : '1') + '.mp3');
  const sharedAudio = new Media('https://birthday.test/music/2.mp3');
  const root = {};
  run('persistent-music.js', root, documentFor({ 'shared-page-music': sharedAudio }));
  const button = new EventTarget();
  button.setAttribute = () => {};
  button.classList = { toggle() {} };
  const document = documentFor({ 'page-music': localAudio, 'music-toggle': button });
  const window = { __intro: { active: intro }, parent: framed ? root : null, matchMedia: () => ({ matches: mobile }), addEventListener() {} };
  if (!framed) window.parent = window;
  run('audio-control.js', window, document);
  return { window, root, document, button, localAudio, sharedAudio, audio: framed ? sharedAudio : localAudio };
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
    page.audio.currentTime = 3;
    page.window.__introAudio.toCake();
    assert.equal(page.audio.currentTime, 3, 'opening the cake must not restart the song');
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
