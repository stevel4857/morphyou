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
      shuffle: false,
      loop: false,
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
      shuffle: Boolean(source.shuffle),
      loop: Boolean(source.loop),
      sleepMode: source.sleepMode || 'off',
      sleepUntil: source.sleepUntil == null ? null : Number(source.sleepUntil)
    };
  }

  function shuffleQueue(videos, random) {
    const queue = (videos || []).map(cloneVideo);
    const rand = typeof random === 'function' ? random : Math.random;
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = queue[i];
      queue[i] = queue[j];
      queue[j] = tmp;
    }
    return queue;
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

    async function startQueue(videos, category, options) {
      const opts = options || {};
      const source = (videos || []).filter(function (video) {
        return video && video.id;
      });
      const queue = opts.shuffle ? shuffleQueue(source, opts.random) : source.map(cloneVideo);
      const state = {
        active: queue.length > 0,
        category: category || 'Saved',
        queue: queue,
        index: 0,
        shuffle: Boolean(opts.shuffle),
        loop: Boolean(opts.loop),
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

    function currentIndex(state, currentId) {
      const found = state.queue.findIndex(function (video) {
        return video.id === currentId;
      });
      return found >= 0 ? found : state.index;
    }

    async function nextVideo(currentId) {
      const state = await getState();
      if (!state.active || !state.queue.length) return null;
      const index = currentIndex(state, currentId);
      let nextIndex = index + 1;
      if (nextIndex >= state.queue.length) {
        if (!state.loop) {
          state.active = false;
          await store.set(state);
          return null;
        }
        nextIndex = 0;
      }
      state.index = nextIndex;
      await store.set(state);
      return cloneVideo(state.queue[nextIndex]);
    }

    async function prevVideo(currentId) {
      const state = await getState();
      if (!state.active || !state.queue.length) return null;
      const index = currentIndex(state, currentId);
      let prevIndex = index - 1;
      if (prevIndex < 0) {
        if (!state.loop) return cloneVideo(state.queue[0]);
        prevIndex = state.queue.length - 1;
      }
      state.index = prevIndex;
      await store.set(state);
      return cloneVideo(state.queue[prevIndex]);
    }

    async function setLoop(loop) {
      const state = await getState();
      state.loop = Boolean(loop);
      await store.set(state);
      return getState();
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
      prevVideo: prevVideo,
      setLoop: setLoop,
      setSleepMode: setSleepMode,
      clear: clear
    };
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    SLEEP_OPTIONS: SLEEP_OPTIONS,
    emptyState: emptyState,
    shuffleQueue: shuffleQueue,
    sleepUntilFor: sleepUntilFor,
    isSleepExpired: isSleepExpired,
    createMemoryStorage: createMemoryStorage,
    createChromeStorage: createChromeStorage,
    createPlayback: createPlayback
  };
});
