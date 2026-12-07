(function () {
  'use strict';
  var scriptURL = document.currentScript.src;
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
    image.onload = resolveReady;
    image.onerror = function () { rejectReady(new Error('Cake texture could not be loaded')); };
    image.src = new URL('../img/galaxy-cake/cake-side.webp?v=1', scriptURL).href;
  }
}());
