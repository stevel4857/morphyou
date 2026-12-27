(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MorphYouPlayback = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'morphyouPlayback';
  const SLEEP_OPTIONS = [
    { id: 'off', label: 'Off' },
    { id: '15', label: '15m' },
    { id: '30', label: '30m' },
    { id: '60', label: '60m' },
    { id: 'end', label: 'End of video' }
  ];

  function emptyState() {
    return {
      active: false,
      category: '',
      queue: [],
      index: 0,
      sleepMode: 'off',
      sleepUntil: null
    };
  }

  function cloneVideo(video) {
    return {
      id: video.id,
      title: video.title || '',
      url: video.url || ('https://www.youtube.com/watch?v=' + video.id)
    };
  }

  function cloneState(state) {
    const source = state || emptyState();
    return {
      active: Boolean(source.active),
      category: source.category || '',
      queue: (source.queue || []).map(cloneVideo),
      index: Number(source.index) || 0,
      sleepMode: source.sleepMode || 'off',
      sleepUntil: source.sleepUntil == null ? null : Number(source.sleepUntil)
    };
  }

  function sleepUntilFor(mode, now) {
    const stamp = now || Date.now();
    if (mode === '15') return stamp + 15 * 60000;
    if (mode === '30') return stamp + 30 * 60000;
    if (mode === '60') return stamp + 60 * 60000;
    return null;
  }

  function isSleepExpired(state, now) {
    const current = cloneState(state);
    if (!current.sleepUntil) return false;
    return (now || Date.now()) >= current.sleepUntil;
  }

  function createMemoryStorage(initial) {
    let data = cloneState(initial || emptyState());
    return {
      async get() {
        return cloneState(data);
      },
      async set(value) {
        data = cloneState(value);
        return cloneState(data);
      }
    };
  }

  function createChromeStorage() {
    return {
      async get() {
        if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
          return emptyState();
        }
        const result = await chrome.storage.local.get(STORAGE_KEY);
        return cloneState(result && result[STORAGE_KEY]);
      },
      async set(value) {
        const state = cloneState(value);
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          await chrome.storage.local.set({ [STORAGE_KEY]: state });
        }
        return state;
      }
    };
  }

  function createPlayback(storage) {
    const store = storage || createMemoryStorage();

    async function getState() {
      return cloneState(await store.get());
    }

    async function startQueue(videos, category) {
      const queue = (videos || []).filter(function (video) {
        return video && video.id;
      }).map(cloneVideo);
      const state = {
        active: queue.length > 0,
        category: category || 'Saved',
        queue: queue,
        index: 0,
        sleepMode: 'off',
        sleepUntil: null
      };
      await store.set(state);
      return cloneState(state);
    }

    async function setIndexForVideo(videoId) {
      const state = await getState();
      const index = state.queue.findIndex(function (video) {
        return video.id === videoId;
      });
      if (index >= 0) {
        state.index = index;
        state.active = true;
        await store.set(state);
      }
      return getState();
    }

    async function nextVideo(currentId) {
      const state = await getState();
      if (!state.active || !state.queue.length) return null;
      let index = state.queue.findIndex(function (video) {
        return video.id === currentId;
      });
      if (index < 0) index = state.index;
      const next = state.queue[index + 1] || null;
      if (!next) {
        state.active = false;
        await store.set(state);
        return null;
      }
      state.index = index + 1;
      await store.set(state);
      return cloneVideo(next);
    }

    async function setSleepMode(mode, now) {
      const state = await getState();
      const allowed = SLEEP_OPTIONS.some(function (option) {
        return option.id === mode;
      });
      state.sleepMode = allowed ? mode : 'off';
      state.sleepUntil = sleepUntilFor(state.sleepMode, now);
      await store.set(state);
      return getState();
    }

    async function clear() {
      await store.set(emptyState());
      return emptyState();
    }

    return {
      getState: getState,
      startQueue: startQueue,
      setIndexForVideo: setIndexForVideo,
      nextVideo: nextVideo,
      setSleepMode: setSleepMode,
      clear: clear
    };
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    SLEEP_OPTIONS: SLEEP_OPTIONS,
    emptyState: emptyState,
    sleepUntilFor: sleepUntilFor,
    isSleepExpired: isSleepExpired,
    createMemoryStorage: createMemoryStorage,
    createChromeStorage: createChromeStorage,
    createPlayback: createPlayback
  };
});
