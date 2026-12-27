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

  var Backup = globalThis.MorphYouBackup;
  var statusEl = document.getElementById('backup-status');
  var fileEl = document.getElementById('import-file');

  document.getElementById('export-backup').addEventListener('click', async function () {
    try {
      var backup = await Backup.readChromeSnapshot();
      var blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = Backup.filename();
      link.click();
      URL.revokeObjectURL(url);
      statusEl.textContent = 'Library exported.';
    } catch (err) {
      statusEl.textContent = err && err.message ? err.message : 'Could not export.';
    }
  });

  document.getElementById('import-backup').addEventListener('click', function () {
    fileEl.click();
  });

  fileEl.addEventListener('change', async function () {
    var file = fileEl.files && fileEl.files[0];
    fileEl.value = '';
    if (!file) return;
    try {
      var parsed = Backup.parseBackup(await file.text());
      await Backup.writeChromeSnapshot(parsed);
      var summary = Backup.summarize(parsed);
      statusEl.textContent = 'Imported ' + summary.videos + ' saved videos.';
    } catch (err) {
      statusEl.textContent = err && err.message ? err.message : 'Could not import that file.';
    }
  });

  load();
})();
