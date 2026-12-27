(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MorphYouSettings = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'morphyouSettings';
  const DEFAULTS = {
    enabled: true,
    originalYouTube: false,
    commentsVisible: false,
    deClickbait: false,
    chaptersOpen: false
  };

  function normalize(input) {
    const source = input || {};
    return {
      enabled: source.enabled !== false,
      originalYouTube: Boolean(source.originalYouTube),
      commentsVisible: Boolean(source.commentsVisible),
      deClickbait: Boolean(source.deClickbait),
      chaptersOpen: Boolean(source.chaptersOpen)
    };
  }

  function createMemorySettings(initial) {
    let current = normalize(Object.assign({}, DEFAULTS, initial || {}));
    return {
      async get() {
        return normalize(current);
      },
      async set(next) {
        current = normalize(Object.assign({}, current, next || {}));
        return normalize(current);
      }
    };
  }

  function createChromeSettings() {
    return {
      async get() {
        if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
          return normalize(DEFAULTS);
        }
        const result = await chrome.storage.local.get(STORAGE_KEY);
        return normalize(Object.assign({}, DEFAULTS, result && result[STORAGE_KEY]));
      },
      async set(next) {
        const merged = normalize(Object.assign({}, await this.get(), next || {}));
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          await chrome.storage.local.set({ [STORAGE_KEY]: merged });
        }
        return merged;
      }
    };
  }

  function isMorphYouActive(settings) {
    const value = normalize(settings);
    return value.enabled && !value.originalYouTube;
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULTS: DEFAULTS,
    normalize: normalize,
    createMemorySettings: createMemorySettings,
    createChromeSettings: createChromeSettings,
    isMorphYouActive: isMorphYouActive
  };
});
