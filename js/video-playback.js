(function (root) {
  'use strict';

  function createVideoCache(options) {
    var entries = new Map(), warming;
    var schedule = options.setTimeout || setTimeout, cancel = options.clearTimeout || clearTimeout;
    function get(source) {
      if (entries.has(source)) return entries.get(source).promise;
      var entry = { url: null }, controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      entries.set(source, entry);
      var timer;
      var deadline = new Promise(function (_, reject) {
        timer = schedule(function () {
          if (controller) controller.abort();
          reject(new Error('Video download timed out'));
        }, options.timeout || 15000);
      });
      var download = Promise.resolve().then(function () {
        return options.fetch(source, { signal: controller ? controller.signal : undefined, cache: 'force-cache' });
      }).then(function (response) {
        if (!response.ok) throw new Error('Video request failed');
        return response.blob();
      }).then(function (blob) {
        if (!blob.size || (blob.type && !/^video\/|^application\/octet-stream/.test(blob.type))) throw new Error('Invalid video response');
        return blob;
      });
      entry.promise = Promise.race([download, deadline]).then(function (blob) {
        cancel(timer);
        entry.url = options.createObjectURL(blob);
        return entry.url;
      }).catch(function () {
        cancel(timer);
        entries.delete(source); // A failed warm-up must not poison the next click.
        return null;
      });
      return entry.promise;
    }
    return {
      get: get,
      peek: function (source) { var entry = entries.get(source); return entry ? entry.url : null; },
      warm: function () {
        if (warming) return warming;
        var cursor = 0, sources = options.sources || [];
        function next() { return cursor < sources.length ? get(sources[cursor++]).then(next) : Promise.resolve(); }
        warming = Promise.all([next(), next()]);
        return warming;
      }
    };
  }

  function createVideoPlayback(options) {
    var player = options.player, cache = options.cache;
    var schedule = options.setTimeout || setTimeout, cancel = options.clearTimeout || clearTimeout;
    var selection = 0, attempt = 0, source, timer, retries = 0;
    var wantsPlay = false, starting = false, hasPlayed = false, status = 'idle';
    function report(value) { status = value; if (options.onStatus) options.onStatus(value); }
    function clearWatchdog() { cancel(timer); timer = null; }
    function watch() {
      if (timer) return;
      timer = schedule(recover, options.timeout || 10000);
    }
    function recover() {
      if (!wantsPlay) return;
      clearWatchdog();
      if (retries < 1) {
        retries++;
        start(cache.peek(source) || source, player.currentTime);
      } else {
        wantsPlay = false;
        report('error');
      }
    }
    function start(url, position) {
      clearWatchdog();
      var request = ++attempt;
      starting = true;
      player.pause();
      player.src = url;
      player.preload = 'auto';
      player.load();
      if (position > 0) player.addEventListener('loadedmetadata', function () {
        if (request === attempt) try { player.currentTime = position; } catch (error) {}
      }, { once: true });
      starting = false;
      wantsPlay = true;
      report('loading');
      watch();
      function rejected(error) {
        if (request !== attempt || !wantsPlay) return;
        if (error && error.name === 'NotAllowedError') {
          clearWatchdog(); wantsPlay = false; report('blocked');
        } else if (!error || error.name !== 'AbortError') recover();
      }
      try {
        var promise = player.play();
        if (promise && promise.catch) promise.catch(rejected);
      } catch (error) { rejected(error); }
    }
    function useDownload() {
      var selected = selection;
      cache.get(source).then(function (url) {
        if (selected !== selection || !wantsPlay || !url || player.src === url) return;
        if (!hasPlayed || player.readyState < 2) start(url, player.currentTime);
      });
    }
    player.addEventListener('playing', function () {
      hasPlayed = true; wantsPlay = true; clearWatchdog(); report('playing');
    });
    player.addEventListener('play', function () {
      wantsPlay = true;
      if (player.readyState < 3) { report('loading'); watch(); }
    });
    player.addEventListener('pause', function () {
      if (starting || !player.paused) return;
      wantsPlay = false; clearWatchdog();
      if (status === 'loading') report('paused');
    });
    player.addEventListener('ended', function () { wantsPlay = false; clearWatchdog(); report('ended'); });
    player.addEventListener('waiting', function () { if (wantsPlay) { report('loading'); watch(); } });
    player.addEventListener('stalled', function () { if (wantsPlay && player.readyState < 3) { report('loading'); watch(); } });
    player.addEventListener('error', function () {
      if (starting || !source || !player.error || status === 'error' || status === 'blocked') return;
      wantsPlay = true;
      recover();
    });
    return {
      open: function (url, poster) {
        selection++; retries = 0; hasPlayed = false; source = url;
        player.poster = poster || '';
        start(cache.peek(source) || source, 0);
        useDownload();
      },
      retry: function () {
        retries = 0;
        start(cache.peek(source) || source, player.currentTime);
        useDownload();
      },
      close: function () {
        selection++; attempt++; wantsPlay = false; source = null; clearWatchdog();
        starting = true; player.pause(); player.removeAttribute('src'); player.load(); starting = false;
        report('idle');
      }
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createVideoCache: createVideoCache, createVideoPlayback: createVideoPlayback };
    return;
  }
  root.createBirthdayVideoPlayback = createVideoPlayback;
  try { if (root.parent !== root) root.birthdayVideos = root.parent.birthdayVideos; } catch (error) {}
  if (!root.birthdayVideos) {
    var base = new URL('../videos/', document.currentScript.src);
    var sources = ['1.mp4', '2.mp4', '3.mp4?v=20261130', '4.mp4?v=20261130'].map(function (file) { return new URL(file, base).href; });
    if (root.fetch && root.URL.createObjectURL && base.protocol !== 'file:') {
      root.birthdayVideos = createVideoCache({ fetch: root.fetch.bind(root), createObjectURL: root.URL.createObjectURL.bind(root.URL), sources: sources });
    } else root.birthdayVideos = { peek: function () { return null; }, get: function () { return Promise.resolve(null); }, warm: function () {} };
  }
  // Warm during the cake, before the memories page and its images are loaded.
  document.addEventListener('birthday:painted', function () { root.birthdayVideos.warm(); }, { once: true });
}(typeof window !== 'undefined' ? window : globalThis));
