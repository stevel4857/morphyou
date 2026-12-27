(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MorphYouBackup = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const FORMAT = 'morphyou-backup';
  const VERSION = 1;
  const KEYS = {
    library: 'morphyouLibrary',
    pins: 'morphyouPins',
    channels: 'morphyouChannels',
    settings: 'morphyouSettings'
  };

  function isObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  function filename(now) {
    const stamp = new Date(now || Date.now()).toISOString().slice(0, 10);
    return 'morphyou-backup-' + stamp + '.json';
  }

  function createBackup(snapshot, now) {
    const source = snapshot || {};
    return {
      format: FORMAT,
      version: VERSION,
      exportedAt: new Date(now || Date.now()).toISOString(),
      library: source.library || { videos: [], categories: ['Saved', 'Music'], musicSeeded: true },
      pins: source.pins || { seeded: true, pins: [] },
      channels: source.channels || { channels: [] },
      settings: source.settings || {}
    };
  }

  function parseBackup(input) {
    let data = input;
    if (typeof input === 'string') {
      data = JSON.parse(input);
    }
    if (!isObject(data)) {
      throw new Error('This file is not a MorphYou backup.');
    }
    if (data.format && data.format !== FORMAT) {
      throw new Error('This file is not a MorphYou backup.');
    }
    const library = data.library || data.morphyouLibrary;
    const pins = data.pins || data.morphyouPins;
    const channels = data.channels || data.morphyouChannels;
    const settings = data.settings || data.morphyouSettings;
    if (!library && !pins && !channels && !settings) {
      throw new Error('This backup does not contain MorphYou library data.');
    }
    return {
      format: FORMAT,
      version: Number(data.version) || VERSION,
      exportedAt: data.exportedAt || '',
      library: isObject(library) ? library : null,
      pins: isObject(pins) || Array.isArray(pins) ? pins : null,
      channels: isObject(channels) || Array.isArray(channels) ? channels : null,
      settings: isObject(settings) ? settings : null
    };
  }

  function summarize(backup) {
    const parsed = backup && backup.library ? backup : parseBackup(backup);
    const videos = parsed.library && parsed.library.videos ? parsed.library.videos.length : 0;
    const pins = parsed.pins && parsed.pins.pins ? parsed.pins.pins.length : (Array.isArray(parsed.pins) ? parsed.pins.length : 0);
    const channels = parsed.channels && parsed.channels.channels ? parsed.channels.channels.length : (Array.isArray(parsed.channels) ? parsed.channels.length : 0);
    return { videos: videos, pins: pins, channels: channels };
  }

  async function readChromeSnapshot() {
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
      return createBackup({});
    }
    const result = await chrome.storage.local.get([KEYS.library, KEYS.pins, KEYS.channels, KEYS.settings]);
    return createBackup({
      library: result[KEYS.library],
      pins: result[KEYS.pins],
      channels: result[KEYS.channels],
      settings: result[KEYS.settings]
    });
  }

  async function writeChromeSnapshot(backup) {
    const parsed = parseBackup(backup);
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
      throw new Error('MorphYou storage is not available.');
    }
    const payload = {};
    if (parsed.library) payload[KEYS.library] = parsed.library;
    if (parsed.pins) payload[KEYS.pins] = Array.isArray(parsed.pins) ? { seeded: true, pins: parsed.pins } : parsed.pins;
    if (parsed.channels) payload[KEYS.channels] = Array.isArray(parsed.channels) ? { channels: parsed.channels } : parsed.channels;
    if (parsed.settings) payload[KEYS.settings] = parsed.settings;
    await chrome.storage.local.set(payload);
    return parsed;
  }

  return {
    FORMAT: FORMAT,
    VERSION: VERSION,
    KEYS: KEYS,
    filename: filename,
    createBackup: createBackup,
    parseBackup: parseBackup,
    summarize: summarize,
    readChromeSnapshot: readChromeSnapshot,
    writeChromeSnapshot: writeChromeSnapshot
  };
});
