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

function allowedYouTubeUrl(value) {
  try {
    const parsed = new URL(String(value || ''));
    if (parsed.protocol !== 'https:') return false;
    return parsed.hostname === 'youtube.com' ||
      parsed.hostname === 'www.youtube.com' ||
      parsed.hostname === 'm.youtube.com' ||
      parsed.hostname.endsWith('.youtube.com');
  } catch (err) {
    return false;
  }
}

chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
  if (!message || !message.type) return;

  // Firefox MV3 blocks cross-origin fetch from content scripts, so channel pages,
  // RSS, and captions are loaded here with the extension host permissions.
  if (message.type === 'morphyou:fetch') {
    if (!allowedYouTubeUrl(message.url)) {
      sendResponse({ ok: false, status: 0, text: '', error: 'Blocked URL' });
      return;
    }
    const credentials = message.credentials === 'include' ? 'include' : 'omit';
    fetch(message.url, { credentials: credentials }).then(function (response) {
      return response.text().then(function (text) {
        sendResponse({ ok: response.ok, status: response.status, text: text });
      });
    }).catch(function (err) {
      sendResponse({
        ok: false,
        status: 0,
        text: '',
        error: err && err.message ? err.message : 'Fetch failed'
      });
    });
    return true;
  }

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
