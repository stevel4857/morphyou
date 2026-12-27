(function () {
  'use strict';

  var html = document.documentElement;
  if (!html) return;

  function modeFromLocation() {
    var path = location.pathname || '/';
    if (path === '/' || path === '') return 'home';
    if (path.indexOf('/results') === 0) return 'results';
    if (path.indexOf('/watch') === 0) return 'watch';
    if (path.indexOf('/shorts/') === 0) return 'shorts';
    return 'other';
  }

  html.classList.add('morphyou-boot');
  html.setAttribute('data-morphyou-mode', modeFromLocation());

  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get('morphyouSettings', function (result) {
        var settings = (result && result.morphyouSettings) || {};
        var enabled = settings.enabled !== false;
        var original = Boolean(settings.originalYouTube);
        if (!enabled || original) {
          html.classList.add('morphyou-original');
          html.classList.remove('morphyou-boot');
        }
      });
    }
  } catch (err) {
    // Storage may be unavailable during early boot; MorphYou stays on by default.
  }
})();
