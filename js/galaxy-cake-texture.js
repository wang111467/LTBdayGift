(function () {
  'use strict';
  var scriptURL = document.currentScript.src;
  var generation = 0;
  window.__loadCakeSide = function () {
    var run = ++generation;
    var image = window.__cakeSideImage = new Image();
    var resolveReady, rejectReady;
    var ready = window.__cakeSideReady = new Promise(function (resolve, reject) {
      resolveReady = resolve;
      rejectReady = reject;
    });
    // The scene subscribes later, once the opening animation has started.
    ready.catch(function () {});
    if (window.location.protocol === 'file:') {
      // Keep data-URL textures for local-file WebGL, without blocking the opening HTML.
      var embedded = document.createElement('script');
      embedded.src = new URL('galaxy-cake-assets.js?v=2', scriptURL).href;
      embedded.async = true;
      embedded.onload = function () {
        var embeddedReady = window.__cakeSideReady;
        window.__cakeSideReady = ready;
        embeddedReady.then(resolveReady, rejectReady);
      };
      embedded.onerror = function () { rejectReady(new Error('Cake texture could not be loaded')); };
      document.head.appendChild(embedded);
    } else {
      // This lossless WebP decodes to the exact pixels of the original embedded PNG.
      var sources = ['../img/galaxy-cake/cake-side.webp?v=1', '../img/galaxy-cake/cake-side.png?v=1'];
      function attempt(index) {
        if (run !== generation) return;
        if (index === sources.length) { rejectReady(new Error('Cake texture could not be loaded')); return; }
        image = window.__cakeSideImage = new Image();
        var finished = false;
        var timer = setTimeout(fail, 10000);
        function fail() {
          if (finished || run !== generation) return;
          finished = true; clearTimeout(timer);
          image.onload = image.onerror = null;
          attempt(index + 1);
        }
        image.onload = function () {
          if (finished || run !== generation) return;
          finished = true; clearTimeout(timer); resolveReady();
        };
        image.onerror = fail;
        image.src = new URL(sources[index], scriptURL).href;
      }
      attempt(0);
    }
    return ready;
  };
  window.__loadCakeSide();
}());
