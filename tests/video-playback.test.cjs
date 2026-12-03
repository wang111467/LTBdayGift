const test = require('node:test');
const assert = require('node:assert/strict');
const { createVideoCache, createVideoPlayback } = require('../js/video-playback.js');

function clock() {
  let now = 0, id = 0;
  const timers = new Map();
  return {
    setTimeout(fn, ms) { timers.set(++id, { fn, at: now + ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    advance(ms) {
      const end = now + ms;
      while (true) {
        const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        now = due[1].at; timers.delete(due[0]); due[1].fn();
      }
      now = end;
    }
  };
}
const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const response = () => ({ ok: true, blob: async () => new Blob(['video'], { type: 'video/mp4' }) });

test('preloading and playback share one complete download', async () => {
  let downloads = 0;
  const cache = createVideoCache({ fetch: async () => { downloads++; return response(); }, createObjectURL: () => 'blob:ready', sources: ['https://cake.test/1.mp4'] });
  await cache.warm();
  assert.equal(cache.peek('https://cake.test/1.mp4'), 'blob:ready');
  assert.equal(await cache.get('https://cake.test/1.mp4'), 'blob:ready');
  assert.equal(downloads, 1);
});

test('a stalled preload times out and does not block later videos or a retry', async () => {
  const timers = clock();
  const fetched = [];
  let stalled = true;
  const cache = createVideoCache({ ...timers, timeout: 100,
    sources: ['https://cake.test/1.mp4', 'https://cake.test/2.mp4', 'https://cake.test/3.mp4'],
    fetch: async url => { fetched.push(url); return url.endsWith('1.mp4') && stalled ? new Promise(() => {}) : response(); },
    createObjectURL: () => 'blob:ready'
  });
  const warming = cache.warm();
  await settle();
  assert.ok(fetched.includes('https://cake.test/3.mp4'));
  timers.advance(100); await warming;
  assert.equal(cache.peek('https://cake.test/1.mp4'), null);
  stalled = false;
  assert.equal(await cache.get('https://cake.test/1.mp4'), 'blob:ready');
});

class Video extends EventTarget {
  constructor() { super(); this.paused = true; this.currentTime = 0; this.readyState = 0; this.sources = []; this.nextFailure = null; }
  load() { this.sources.push(this.src); this.currentTime = 0; this.readyState = 0; }
  play() { if (this.nextFailure) { const error = this.nextFailure; this.nextFailure = null; return Promise.reject(error); } this.paused = false; return new Promise(() => {}); }
  pause() { this.paused = true; this.dispatchEvent(new Event('pause')); }
  removeAttribute(name) { if (name === 'src') this.src = ''; }
  emit(name) { this.dispatchEvent(new Event(name)); }
}
function playback(cache = { peek: () => null, get: async () => null }) {
  const timers = clock(), player = new Video(), states = [];
  const controls = createVideoPlayback({ player, cache, ...timers, timeout: 100, onStatus: state => states.push(state) });
  return { player, states, controls, timers };
}

test('the first click plays the fully preloaded blob immediately', () => {
  const page = playback({ peek: () => 'blob:cached', get: async () => 'blob:cached' });
  page.controls.open('https://cake.test/1.mp4', 'poster.webp');
  assert.equal(page.player.src, 'blob:cached');
  assert.equal(page.player.poster, 'poster.webp');
  assert.equal(page.player.paused, false);
});

test('a first-load stall retries once and then exposes retry instead of spinning forever', () => {
  const page = playback();
  page.controls.open('https://cake.test/1.mp4');
  page.timers.advance(100);
  assert.equal(page.player.sources.length, 2);
  page.timers.advance(100);
  assert.equal(page.states.at(-1), 'error');
  page.timers.advance(1000);
  assert.equal(page.player.sources.length, 2);
  page.controls.retry();
  assert.equal(page.player.sources.length, 3);
  page.player.readyState = 4; page.player.emit('playing');
  assert.equal(page.states.at(-1), 'playing');
});

test('autoplay rejection offers a real play button without retrying in a loop', async () => {
  const page = playback();
  page.player.nextFailure = Object.assign(new Error('tap required'), { name: 'NotAllowedError' });
  page.controls.open('https://cake.test/1.mp4');
  await settle(); page.timers.advance(1000);
  assert.equal(page.states.at(-1), 'blocked');
  assert.equal(page.player.sources.length, 1);
  page.controls.retry();
  assert.equal(page.player.paused, false);
});

test('closing or switching videos ignores a late preload result', async () => {
  const resolves = [];
  const page = playback({ peek: () => null, get: () => new Promise(resolve => resolves.push(resolve)) });
  page.controls.open('https://cake.test/1.mp4');
  page.controls.open('https://cake.test/2.mp4');
  resolves[0]('blob:old'); await settle();
  assert.equal(page.player.src, 'https://cake.test/2.mp4');
  page.controls.close(); resolves[1]('blob:closed'); await settle();
  page.timers.advance(1000);
  assert.equal(page.player.src, '');
  assert.equal(page.player.paused, true);
});

test('a late complete download rescues a pending first playback', async () => {
  let finish;
  const page = playback({ peek: () => null, get: () => new Promise(resolve => { finish = resolve; }) });
  page.controls.open('https://cake.test/1.mp4');
  finish('blob:complete'); await settle();
  assert.equal(page.player.src, 'blob:complete');
  page.player.readyState = 4; page.player.emit('playing');
  page.timers.advance(1000);
  assert.equal(page.states.at(-1), 'playing');
  assert.equal(page.player.sources.length, 2);
});

test('pausing a video cancels the loading watchdog', () => {
  const page = playback();
  page.controls.open('https://cake.test/1.mp4');
  page.player.readyState = 4; page.player.emit('playing');
  page.player.pause(); page.timers.advance(1000);
  assert.equal(page.player.sources.length, 1);
  assert.notEqual(page.states.at(-1), 'error');
});

test('repeated stalled events cannot postpone recovery forever', () => {
  const page = playback();
  page.controls.open('https://cake.test/1.mp4');
  page.timers.advance(60); page.player.emit('waiting');
  page.timers.advance(40);
  assert.equal(page.player.sources.length, 2);
});

test('a queued pause from the previous source cannot cancel the new playback', () => {
  const page = playback();
  page.controls.open('https://cake.test/1.mp4');
  page.controls.open('https://cake.test/2.mp4');
  page.player.emit('pause'); // The old event arrives after play() has made paused false again.
  page.timers.advance(100);
  assert.equal(page.player.sources.length, 3);
  assert.equal(page.player.src, 'https://cake.test/2.mp4');
});

test('cake painting starts buffering before page load and the next frame reuses the cache', async () => {
  const vm = require('node:vm'), fs = require('node:fs');
  const code = fs.readFileSync(require.resolve('../js/video-playback.js'), 'utf8');
  const calls = [];
  class BrowserURL extends URL {}
  BrowserURL.createObjectURL = () => 'blob:ready';
  const parentDocument = new EventTarget();
  parentDocument.currentScript = { src: 'https://cake.test/js/video-playback.js' };
  const parent = { URL: BrowserURL, fetch: async source => { calls.push(source); return response(); } };
  parent.parent = parent;
  vm.runInNewContext(code, { window: parent, document: parentDocument, URL: BrowserURL, AbortController, setTimeout, clearTimeout });
  const cakeDocument = new EventTarget();
  const cake = { parent };
  vm.runInNewContext(code, { window: cake, document: cakeDocument, URL: BrowserURL, setTimeout, clearTimeout });
  assert.equal(calls.length, 0);
  cakeDocument.dispatchEvent(new Event('birthday:painted'));
  await cake.birthdayVideos.warm();
  assert.equal(calls.length, 4);
  const memories = { parent };
  vm.runInNewContext(code, { window: memories, document: new EventTarget(), URL: BrowserURL, setTimeout, clearTimeout });
  assert.equal(memories.birthdayVideos, cake.birthdayVideos);
  await memories.birthdayVideos.get('https://cake.test/videos/1.mp4');
  assert.equal(calls.length, 4);
});

test('a media error still recovers if the browser pauses the failed element first', () => {
  const page = playback();
  page.controls.open('https://cake.test/1.mp4');
  page.player.pause(); page.player.error = { code: 2 }; page.player.emit('error');
  assert.equal(page.player.sources.length, 2);
  page.player.pause(); page.player.error = { code: 2 }; page.player.emit('error');
  assert.equal(page.states.at(-1), 'error');
  page.controls.retry();
  page.player.readyState = 4; page.player.emit('playing');
  assert.equal(page.states.at(-1), 'playing');
});
