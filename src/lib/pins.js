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
  const LENGTH_FILTERS = ['all', 'under5', '5to20', '20plus'];
  const DEFAULT_PINS = [
    { id: 'pin-ai-movies', label: 'AI Movies', query: 'AI movies OR AI short film', durationFilter: 'all' },
    { id: 'pin-ai-longform', label: 'AI Long-Form', query: 'AI documentary OR AI deep dive', durationFilter: '20plus' },
    { id: 'pin-music', label: 'Music', query: 'music', durationFilter: 'all' }
  ];

  function textOf(value) {
    if (value == null) return '';
    return String(value).replace(/\s+/g, ' ').trim();
  }

  function normalizeQuery(query) {
    return textOf(query);
  }

  function normalizeLengthFilter(value) {
    const raw = textOf(value).toLowerCase();
    if (raw === 'over20' || raw === '20m+' || raw === '20+') return '20plus';
    if (LENGTH_FILTERS.indexOf(raw) !== -1) return raw;
    return 'all';
  }

  function toUiLengthFilter(value) {
    const normalized = normalizeLengthFilter(value);
    return normalized === '20plus' ? 'over20' : normalized;
  }

  function makeId() {
    return 'pin-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function normalizePin(input, fallbackId) {
    if (typeof input === 'string') {
      const query = normalizeQuery(input);
      if (!query) return null;
      return {
        id: fallbackId || makeId(),
        label: query,
        query: query,
        durationFilter: 'all'
      };
    }
    const source = input || {};
    const query = normalizeQuery(source.query || source.label);
    const label = textOf(source.label) || query;
    if (!query || !label) return null;
    return {
      id: textOf(source.id) || fallbackId || makeId(),
      label: label,
      query: query,
      durationFilter: normalizeLengthFilter(source.durationFilter || source.minDurationFilter)
    };
  }

  function defaultState() {
    return {
      seeded: true,
      pins: DEFAULT_PINS.map(function (pin) {
        return normalizePin(pin);
      })
    };
  }

  function emptyState() {
    return { seeded: false, pins: [] };
  }

  function clonePin(pin) {
    return {
      id: pin.id,
      label: pin.label,
      query: pin.query,
      durationFilter: pin.durationFilter
    };
  }

  function cloneState(state) {
    const source = state || emptyState();
    return {
      seeded: Boolean(source.seeded),
      pins: (source.pins || []).map(function (pin, index) {
        return normalizePin(pin, 'pin-migrated-' + index);
      }).filter(Boolean)
    };
  }

  function createMemoryStorage(initial) {
    let data = initial == null ? null : cloneState(initial);
    return {
      async get() {
        return data ? cloneState(data) : null;
      },
      async set(value) {
        data = cloneState(value);
        data.seeded = true;
        return cloneState(data);
      }
    };
  }

  function createChromeStorage() {
    return {
      async get() {
        if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
          return null;
        }
        const result = await chrome.storage.local.get(STORAGE_KEY);
        if (!result || result[STORAGE_KEY] == null) return null;
        return cloneState(result[STORAGE_KEY]);
      },
      async set(value) {
        const state = cloneState(value);
        state.seeded = true;
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          await chrome.storage.local.set({ [STORAGE_KEY]: state });
        }
        return state;
      }
    };
  }

  function createPins(storage, options) {
    const store = storage || createMemoryStorage();
    const shouldSeed = !options || options.seed !== false;

    async function readState() {
      const raw = await store.get();
      if (raw == null) {
        if (!shouldSeed) return emptyState();
        const seeded = defaultState();
        await store.set(seeded);
        return cloneState(seeded);
      }
      const state = cloneState(raw);
      if (!state.seeded && shouldSeed && !state.pins.length) {
        const seeded = defaultState();
        await store.set(seeded);
        return cloneState(seeded);
      }
      if (!state.seeded) {
        state.seeded = true;
        await store.set(state);
      }
      return state;
    }

    async function write(state) {
      const next = cloneState(state);
      next.seeded = true;
      await store.set(next);
      return next;
    }

    async function list() {
      const state = await readState();
      return state.pins.map(clonePin);
    }

    async function get(id) {
      const pins = await list();
      return pins.find(function (pin) {
        return pin.id === id;
      }) || null;
    }

    async function findByQuery(query) {
      const q = normalizeQuery(query).toLowerCase();
      if (!q) return null;
      const pins = await list();
      return pins.find(function (pin) {
        return pin.query.toLowerCase() === q;
      }) || null;
    }

    async function has(query) {
      return Boolean(await findByQuery(query));
    }

    async function add(input) {
      const pin = normalizePin(typeof input === 'string' ? { query: input, label: input } : input);
      if (!pin) throw new Error('Pin label and query are required');
      const state = await readState();
      const existing = state.pins.findIndex(function (item) {
        return item.id === pin.id || item.query.toLowerCase() === pin.query.toLowerCase();
      });
      if (existing >= 0) {
        pin.id = state.pins[existing].id;
        state.pins[existing] = pin;
      } else {
        state.pins.push(pin);
        if (state.pins.length > MAX_PINS) state.pins = state.pins.slice(state.pins.length - MAX_PINS);
      }
      await write(state);
      return clonePin(pin);
    }

    async function update(id, patch) {
      const state = await readState();
      const index = state.pins.findIndex(function (pin) {
        return pin.id === id;
      });
      if (index < 0) return null;
      const next = normalizePin(Object.assign({}, state.pins[index], patch || {}, { id: id }));
      if (!next) throw new Error('Pin label and query are required');
      state.pins[index] = next;
      await write(state);
      return clonePin(next);
    }

    async function remove(idOrQuery) {
      const key = textOf(idOrQuery);
      const state = await readState();
      const before = state.pins.length;
      state.pins = state.pins.filter(function (pin) {
        return pin.id !== key && pin.query.toLowerCase() !== key.toLowerCase();
      });
      await write(state);
      return before !== state.pins.length;
    }

    async function toggle(query, extras) {
      const existing = await findByQuery(query);
      if (existing) {
        await remove(existing.id);
        return { pinned: false, pin: existing };
      }
      const pin = await add(Object.assign({ query: query, label: query }, extras || {}));
      return { pinned: true, pin: pin };
    }

    async function ensureSeeded() {
      return readState();
    }

    async function replaceState(next) {
      const state = cloneState(next || defaultState());
      state.seeded = true;
      return write(state);
    }

    async function getState() {
      return readState();
    }

    return {
      list: list,
      get: get,
      findByQuery: findByQuery,
      has: has,
      add: add,
      update: update,
      remove: remove,
      toggle: toggle,
      ensureSeeded: ensureSeeded,
      replaceState: replaceState,
      getState: getState
    };
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    MAX_PINS: MAX_PINS,
    LENGTH_FILTERS: LENGTH_FILTERS,
    DEFAULT_PINS: DEFAULT_PINS,
    normalizeQuery: normalizeQuery,
    normalizeLengthFilter: normalizeLengthFilter,
    toUiLengthFilter: toUiLengthFilter,
    normalizePin: normalizePin,
    defaultState: defaultState,
    createMemoryStorage: createMemoryStorage,
    createChromeStorage: createChromeStorage,
    createPins: createPins
  };
});
