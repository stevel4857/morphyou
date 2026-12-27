(function () {
  'use strict';

  var Settings = globalThis.MorphYouSettings;
  var store = Settings.createChromeSettings();
  var enabledEl = document.getElementById('enabled');
  var originalEl = document.getElementById('original');
  var declickbaitEl = document.getElementById('declickbait');

  function paint(settings) {
    enabledEl.checked = settings.enabled;
    originalEl.checked = settings.originalYouTube;
    originalEl.disabled = !settings.enabled;
    declickbaitEl.checked = settings.deClickbait;
  }

  async function load() {
    paint(await store.get());
  }

  enabledEl.addEventListener('change', async function () {
    paint(await store.set({ enabled: enabledEl.checked }));
  });

  originalEl.addEventListener('change', async function () {
    paint(await store.set({ originalYouTube: originalEl.checked }));
  });

  declickbaitEl.addEventListener('change', async function () {
    paint(await store.set({ deClickbait: declickbaitEl.checked }));
  });

  document.getElementById('home-link').addEventListener('click', function (event) {
    event.preventDefault();
    chrome.tabs.create({ url: 'https://www.youtube.com/' });
  });

  document.getElementById('saved-link').addEventListener('click', function (event) {
    event.preventDefault();
    chrome.tabs.create({ url: 'https://www.youtube.com/#morphyou=saved' });
  });

  document.getElementById('channels-link').addEventListener('click', function (event) {
    event.preventDefault();
    chrome.tabs.create({ url: 'https://www.youtube.com/#morphyou=channels' });
  });

  load();
})();
