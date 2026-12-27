(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MorphYouLibrary = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULT_CATEGORY = 'Saved';
  const MUSIC_CATEGORY = 'Music';
  const STORAGE_KEY = 'morphyouLibrary';

  function now() {
    return Date.now();
  }

  function textOf(value) {
    if (value == null) return '';
    return String(value).replace(/\s+/g, ' ').trim();
  }

  function normalizeCategoryName(name) {
    const cleaned = textOf(name);
    return cleaned || DEFAULT_CATEGORY;
  }

  function emptyState() {
    return {
      videos: [],
      categories: [DEFAULT_CATEGORY, MUSIC_CATEGORY],
      musicSeeded: true
    };
  }

  function cloneState(state) {
    const source = state || emptyState();
    return {
      videos: (source.videos || []).map(function (video) {
        return Object.assign({}, video);
      }),
      categories: (source.categories && source.categories.length ? source.categories : [DEFAULT_CATEGORY, MUSIC_CATEGORY]).slice(),
      musicSeeded: Boolean(source.musicSeeded)
    };
  }

  function ensureCategory(state, name) {
    const category = normalizeCategoryName(name);
    if (state.categories.indexOf(category) === -1) {
      state.categories.push(category);
    }
    return category;
  }

  function normalizeVideo(input, category) {
    const source = input || {};
    const id = textOf(source.id);
    if (!id) {
      throw new Error('Video id is required');
    }
    return {
      id: id,
      title: textOf(source.title) || 'Untitled video',
      channel: textOf(source.channel),
      duration: textOf(source.duration),
      thumbnail: textOf(source.thumbnail) || ('https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'),
      url: textOf(source.url) || ('https://www.youtube.com/watch?v=' + id),
      savedAt: Number(source.savedAt) || now(),
      category: normalizeCategoryName(category || source.category)
    };
  }

  function createMemoryStorage(initial) {
    let data = {};
    if (initial) data[STORAGE_KEY] = cloneState(initial);
    return {
      async get(key) {
        const k = key || STORAGE_KEY;
        return data[k] ? cloneState(data[k]) : emptyState();
      },
      async set(key, value) {
        const k = typeof key === 'string' ? key : STORAGE_KEY;
        const v = typeof key === 'string' ? value : key;
        data[k] = cloneState(v);
        return cloneState(data[k]);
      },
      snapshot() {
        return cloneState(data[STORAGE_KEY] || emptyState());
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
        return result && result[STORAGE_KEY] ? cloneState(result[STORAGE_KEY]) : emptyState();
      },
      async set(_key, value) {
        const state = cloneState(value);
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          await chrome.storage.local.set({ [STORAGE_KEY]: state });
        }
        return state;
      }
    };
  }

  function createLibrary(storage) {
    const store = storage || createMemoryStorage();

    async function read() {
      const state = cloneState(await store.get(STORAGE_KEY));
      if (state.categories.indexOf(DEFAULT_CATEGORY) === -1) {
        state.categories.unshift(DEFAULT_CATEGORY);
      }
      if (!state.musicSeeded) {
        if (state.categories.indexOf(MUSIC_CATEGORY) === -1) {
          state.categories.splice(1, 0, MUSIC_CATEGORY);
        }
        state.musicSeeded = true;
        await store.set(STORAGE_KEY, state);
      }
      return state;
    }

    async function write(state) {
      const next = cloneState(state);
      if (next.categories.indexOf(DEFAULT_CATEGORY) === -1) {
        next.categories.unshift(DEFAULT_CATEGORY);
      }
      next.musicSeeded = true;
      await store.set(STORAGE_KEY, next);
      return next;
    }

    async function listVideos(category) {
      const state = await read();
      const videos = state.videos.slice().sort(function (a, b) {
        return (b.savedAt || 0) - (a.savedAt || 0);
      });
      if (!category || category === 'All') return videos;
      const name = normalizeCategoryName(category);
      return videos.filter(function (video) {
        return video.category === name;
      });
    }

    async function getVideo(id) {
      const state = await read();
      return state.videos.find(function (video) {
        return video.id === id;
      }) || null;
    }

    async function isSaved(id) {
      return Boolean(await getVideo(id));
    }

    async function saveVideo(input, category) {
      const state = await read();
      const video = normalizeVideo(input, category);
      ensureCategory(state, video.category);
      const index = state.videos.findIndex(function (item) {
        return item.id === video.id;
      });
      if (index >= 0) {
        video.savedAt = state.videos[index].savedAt || video.savedAt;
        state.videos[index] = video;
      } else {
        state.videos.unshift(video);
      }
      await write(state);
      return video;
    }

    async function removeVideo(id) {
      const state = await read();
      const before = state.videos.length;
      state.videos = state.videos.filter(function (video) {
        return video.id !== id;
      });
      await write(state);
      return before !== state.videos.length;
    }

    async function toggleSave(input, category) {
      const id = textOf(input && input.id);
      if (!id) throw new Error('Video id is required');
      if (await isSaved(id)) {
        await removeVideo(id);
        return { saved: false, video: null };
      }
      const video = await saveVideo(input, category);
      return { saved: true, video: video };
    }

    async function listCategories() {
      const state = await read();
      return state.categories.slice();
    }

    async function createCategory(name) {
      const category = normalizeCategoryName(name);
      if (category === DEFAULT_CATEGORY) return category;
      const state = await read();
      ensureCategory(state, category);
      await write(state);
      return category;
    }

    async function renameCategory(fromName, toName) {
      const from = normalizeCategoryName(fromName);
      const to = normalizeCategoryName(toName);
      if (from === DEFAULT_CATEGORY) {
        throw new Error('The default Saved category cannot be renamed');
      }
      const state = await read();
      state.categories = state.categories.map(function (category) {
        return category === from ? to : category;
      });
      if (state.categories.indexOf(to) === -1) state.categories.push(to);
      state.videos = state.videos.map(function (video) {
        if (video.category === from) video.category = to;
        return video;
      });
      await write(state);
      return to;
    }

    async function deleteCategory(name) {
      const category = normalizeCategoryName(name);
      if (category === DEFAULT_CATEGORY) {
        throw new Error('The default Saved category cannot be deleted');
      }
      const state = await read();
      state.categories = state.categories.filter(function (item) {
        return item !== category;
      });
      state.videos = state.videos.map(function (video) {
        if (video.category === category) video.category = DEFAULT_CATEGORY;
        return video;
      });
      await write(state);
      return true;
    }

    async function moveVideo(id, category) {
      const state = await read();
      const video = state.videos.find(function (item) {
        return item.id === id;
      });
      if (!video) return null;
      video.category = ensureCategory(state, category);
      await write(state);
      return Object.assign({}, video);
    }

    async function count() {
      const state = await read();
      return state.videos.length;
    }

    async function getState() {
      return read();
    }

    async function replaceState(next) {
      const state = cloneState(next);
      (state.videos || []).forEach(function (video) {
        ensureCategory(state, video.category);
      });
      return write(state);
    }

    return {
      DEFAULT_CATEGORY: DEFAULT_CATEGORY,
      MUSIC_CATEGORY: MUSIC_CATEGORY,
      STORAGE_KEY: STORAGE_KEY,
      listVideos: listVideos,
      getVideo: getVideo,
      isSaved: isSaved,
      saveVideo: saveVideo,
      removeVideo: removeVideo,
      toggleSave: toggleSave,
      listCategories: listCategories,
      createCategory: createCategory,
      renameCategory: renameCategory,
      deleteCategory: deleteCategory,
      moveVideo: moveVideo,
      count: count,
      getState: getState,
      replaceState: replaceState
    };
  }

  return {
    DEFAULT_CATEGORY: DEFAULT_CATEGORY,
    MUSIC_CATEGORY: MUSIC_CATEGORY,
    STORAGE_KEY: STORAGE_KEY,
    emptyState: emptyState,
    normalizeCategoryName: normalizeCategoryName,
    normalizeVideo: normalizeVideo,
    createMemoryStorage: createMemoryStorage,
    createChromeStorage: createChromeStorage,
    createLibrary: createLibrary
  };
});
