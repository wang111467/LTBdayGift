(function () {
  var localAudio = document.getElementById('page-music');
  var button = document.getElementById('music-toggle');
  if (!localAudio || !button) return;
  var shared = null;
  var waitForIntro = !!(window.__intro && window.__intro.active);
  var introStarted = !waitForIntro;
  try {
    if (window.parent !== window) shared = window.parent.birthdayMusic || null;
  } catch (error) {}
  var audio = shared ? shared.audio : localAudio;
  if (waitForIntro) audio.pause();
  if (shared) {
    localAudio.autoplay = false;
    localAudio.pause();
    shared.setTrack(localAudio.src, { autoplay: !waitForIntro });
    if (!waitForIntro) shared.revealSound();
  }

  function update() {
    var playing = !audio.paused;
    button.textContent = playing ? '♫ 暂停音乐' : '♫ 播放音乐';
    button.setAttribute('aria-label', playing ? '暂停背景音乐' : '播放背景音乐');
    button.setAttribute('aria-pressed', String(playing));
    button.classList.toggle('is-playing', playing);
  }

  function start() {
    if (!introStarted || !audio.paused) return;
    if (shared) {
      shared.start();
      return;
    }
    try {
      var attempt = audio.play();
      if (attempt && attempt.catch) attempt.catch(update);
    } catch (error) {
      update();
    }
  }

  button.addEventListener('click', function () {
    if (!introStarted) return;
    if (shared) shared.toggle();
    else if (audio.paused) start();
    else audio.pause();
  });
  if (waitForIntro) {
    window.__introAudio = {
      start: function () {
        if (introStarted) return;
        introStarted = true;
        if (shared) shared.startFromIntro();
        else {
          try { audio.currentTime = 0; } catch (error) {}
          start();
        }
        update();
      },
      toCake: function () {} // Keep the same song running as the cards reveal the cake.
    };
  }

  // Retry blocked playback on a later gesture, after the surprise has been opened.
  document.addEventListener('pointerup', function (event) {
    if (event.target.closest && event.target.closest('#music-toggle')) return;
    start();
  }, { once: true, capture: true });
  audio.addEventListener('play', update);
  audio.addEventListener('pause', update);
  if (shared) {
    window.addEventListener('pagehide', function () {
      audio.removeEventListener('play', update);
      audio.removeEventListener('pause', update);
    }, { once: true });
  }
  update();
  start();
}());
