'use strict';

const DEFAULT_SETTINGS = {
  enabled: true,
  originalYouTube: false,
  commentsVisible: false,
  deClickbait: false,
  chaptersOpen: false
};

chrome.runtime.onInstalled.addListener(async function () {
  const current = await chrome.storage.local.get(['morphyouSettings', 'morphyouLibrary', 'morphyouPins']);
  if (!current.morphyouSettings) {
    await chrome.storage.local.set({ morphyouSettings: DEFAULT_SETTINGS });
  }
  if (!current.morphyouLibrary) {
    await chrome.storage.local.set({
      morphyouLibrary: { videos: [], categories: ['Saved', 'Music'], musicSeeded: true }
    });
  }
  if (!current.morphyouPins) {
    await chrome.storage.local.set({
      morphyouPins: {
        seeded: true,
        pins: [
          { id: 'pin-ai-movies', label: 'AI Movies', query: 'AI movies OR AI short film', durationFilter: 'all' },
          { id: 'pin-ai-longform', label: 'AI Long-Form', query: 'AI documentary OR AI deep dive', durationFilter: '20plus' },
          { id: 'pin-music', label: 'Music', query: 'music', durationFilter: 'all' }
        ]
      }
    });
  }
});

chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
  if (!message || !message.type) return;

  if (message.type === 'morphyou:getSettings') {
    chrome.storage.local.get('morphyouSettings', function (result) {
      sendResponse(Object.assign({}, DEFAULT_SETTINGS, result.morphyouSettings || {}));
    });
    return true;
  }

  if (message.type === 'morphyou:setSettings') {
    chrome.storage.local.get('morphyouSettings', async function (result) {
      const next = Object.assign({}, DEFAULT_SETTINGS, result.morphyouSettings || {}, message.payload || {});
      await chrome.storage.local.set({ morphyouSettings: next });
      sendResponse(next);
    });
    return true;
  }
});
