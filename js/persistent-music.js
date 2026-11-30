(function () {
  var audio = document.getElementById('shared-page-music');
  if (!audio) return;
  var userPaused = false;
  var activated = false;
  var revealed = false;

  function play() {
    if (userPaused || !audio.paused) return;
    activated = true;
    try {
      var attempt = audio.play();
      if (attempt && attempt.catch) attempt.catch(function () {});
    } catch (error) {}
  }

  window.birthdayMusic = {
    audio: audio,
    // Called synchronously by the real "轻触有惊喜" gesture on either screen size.
    startFromIntro: function () {
      userPaused = false;
      revealed = true;
      audio.muted = false;
      try { audio.currentTime = 0; } catch (error) {}
      play();
    },
    revealSound: function () {
      if (!revealed) {
        revealed = true;
        try { audio.currentTime = 0; } catch (error) {}
      }
      audio.muted = false;
      play();
    },
    start: play,
    setTrack: function (url, options) {
      if (audio.src === url) return;
      var resume = activated && !userPaused && (!options || options.autoplay !== false);
      audio.src = url;
      audio.load();
      if (resume) play();
    },
    toggle: function () {
      if (audio.paused) {
        userPaused = false;
        play();
      } else {
        userPaused = true;
        audio.pause();
      }
    }
  };
}());
