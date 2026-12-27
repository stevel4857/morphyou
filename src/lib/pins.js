(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MorphYouPins = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'morphyouPins';
  const MAX_PINS = 12;

  function textOf(value) {
    if (value == null) return '';
    return String(value).replace(/\s+/g, ' ').trim();
  }

  function normalizeQuery(query) {
    return textOf(query);
  }

  function emptyState() {
    return { pins: [] };
  }

  function cloneState(state) {
    return { pins: ((state && state.pins) || []).map(normalizeQuery).filter(Boolean) };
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

  function createPins(storage) {
    const store = storage || createMemoryStorage();

    async function list() {
      const state = cloneState(await store.get());
      return state.pins.slice();
    }

    async function has(query) {
      const q = normalizeQuery(query).toLowerCase();
      if (!q) return false;
      const pins = await list();
      return pins.some(function (pin) {
        return pin.toLowerCase() === q;
      });
    }

    async function add(query) {
      const q = normalizeQuery(query);
      if (!q) throw new Error('Search query is required');
      const state = cloneState(await store.get());
      const exists = state.pins.some(function (pin) {
        return pin.toLowerCase() === q.toLowerCase();
      });
      if (!exists) {
        state.pins.unshift(q);
        if (state.pins.length > MAX_PINS) state.pins = state.pins.slice(0, MAX_PINS);
        await store.set(state);
      }
      return q;
    }

    async function remove(query) {
      const q = normalizeQuery(query).toLowerCase();
      const state = cloneState(await store.get());
      const before = state.pins.length;
      state.pins = state.pins.filter(function (pin) {
        return pin.toLowerCase() !== q;
      });
      await store.set(state);
      return before !== state.pins.length;
    }

    async function toggle(query) {
      if (await has(query)) {
        await remove(query);
        return { pinned: false, query: normalizeQuery(query) };
      }
      const pinned = await add(query);
      return { pinned: true, query: pinned };
    }

    return {
      list: list,
      has: has,
      add: add,
      remove: remove,
      toggle: toggle
    };
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    MAX_PINS: MAX_PINS,
    normalizeQuery: normalizeQuery,
    createMemoryStorage: createMemoryStorage,
    createChromeStorage: createChromeStorage,
    createPins: createPins
  };
});
