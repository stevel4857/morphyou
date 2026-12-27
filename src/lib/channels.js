(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MorphYouChannels = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'morphyouChannels';

  function textOf(value) {
    if (value == null) return '';
    return String(value).replace(/\s+/g, ' ').trim();
  }

  function decodeXml(value) {
    return textOf(value)
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  function extractChannelId(input) {
    const raw = textOf(input);
    if (!raw) return '';
    if (/^UC[\w-]{20,}$/.test(raw)) return raw;
    const fromPath = raw.match(/\/channel\/(UC[\w-]{20,})/);
    if (fromPath) return fromPath[1];
    const fromQuery = raw.match(/channel_id=(UC[\w-]{20,})/);
    if (fromQuery) return fromQuery[1];
    const fromJson = raw.match(/"channelId"\s*:\s*"(UC[\w-]{20,})"/) || raw.match(/"externalId"\s*:\s*"(UC[\w-]{20,})"/);
    if (fromJson) return fromJson[1];
    const bare = raw.match(/\b(UC[\w-]{20,})\b/);
    if (bare) return bare[1];
    return '';
  }

  function extractHandle(input) {
    const raw = textOf(input);
    const match = raw.match(/youtube\.com\/@([\w.-]+)/i) || raw.match(/^@([\w.-]+)$/);
    return match ? match[1] : '';
  }

  function rssUrl(channelId) {
    return 'https://www.youtube.com/feeds/videos.xml?channel_id=' + encodeURIComponent(channelId);
  }

  function channelVideosUrl(channel) {
    if (channel && channel.id) return 'https://www.youtube.com/channel/' + channel.id + '/videos';
    if (channel && channel.handle) return 'https://www.youtube.com/@' + channel.handle + '/videos';
    return channel && channel.url ? channel.url : '';
  }

  function tagValue(block, tag) {
    const match = block.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>', 'i'));
    return match ? decodeXml(match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')) : '';
  }

  function attrValue(block, tag, attr) {
    const match = block.match(new RegExp('<' + tag + '[^>]*\\s' + attr + '="([^"]+)"', 'i'));
    return match ? decodeXml(match[1]) : '';
  }

  function parseChannelRss(xml) {
    const source = String(xml || '');
    const channelId = extractChannelId(source) || tagValue(source, 'yt:channelId');
    const channelTitle = tagValue(source.split('<entry>')[0] || source, 'name') || tagValue(source, 'title');
    const entries = [];
    const re = /<entry>([\s\S]*?)<\/entry>/gi;
    let match;
    while ((match = re.exec(source))) {
      const block = match[1];
      const id = tagValue(block, 'yt:videoId') || (tagValue(block, 'id').split(':').pop() || '');
      const href = attrValue(block, 'link', 'href');
      const title = tagValue(block, 'title');
      const published = tagValue(block, 'published');
      const channel = tagValue(block, 'name') || channelTitle;
      const thumbnail = attrValue(block, 'media:thumbnail', 'url') || (id ? 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' : '');
      const isShort = /\/shorts\//i.test(href) || /#shorts\b/i.test(title);
      if (!id || isShort) continue;
      entries.push({
        id: id,
        title: title,
        channel: channel,
        channelId: channelId,
        published: published,
        publishedAt: published ? Date.parse(published) || 0 : 0,
        thumbnail: thumbnail,
        url: 'https://www.youtube.com/watch?v=' + id,
        age: published || ''
      });
    }
    entries.sort(function (a, b) {
      return (b.publishedAt || 0) - (a.publishedAt || 0);
    });
    return {
      channelId: channelId,
      channelTitle: channelTitle,
      videos: entries
    };
  }

  function mergeChronological(lists) {
    const seen = Object.create(null);
    const videos = [];
    (lists || []).forEach(function (list) {
      (list || []).forEach(function (video) {
        if (!video || !video.id || seen[video.id]) return;
        seen[video.id] = true;
        videos.push(video);
      });
    });
    videos.sort(function (a, b) {
      return (b.publishedAt || 0) - (a.publishedAt || 0);
    });
    return videos;
  }

  function normalizeChannel(input) {
    const source = input || {};
    const url = textOf(source.url);
    const id = extractChannelId(source.id || url || source.channelId);
    const handle = textOf(source.handle) || extractHandle(url);
    return {
      id: id,
      handle: handle,
      title: textOf(source.title) || handle || id || 'Channel',
      url: url || (id ? 'https://www.youtube.com/channel/' + id : handle ? 'https://www.youtube.com/@' + handle : ''),
      addedAt: Number(source.addedAt) || Date.now()
    };
  }

  function channelKey(channel) {
    const item = normalizeChannel(channel);
    return (item.id || item.handle || item.url || item.title).toLowerCase();
  }

  function emptyState() {
    return { channels: [] };
  }

  function cloneState(state) {
    return {
      channels: ((state && state.channels) || []).map(normalizeChannel)
    };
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

  function createChannelStore(storage) {
    const store = storage || createMemoryStorage();

    async function list() {
      return cloneState(await store.get()).channels;
    }

    async function has(channel) {
      const key = channelKey(channel);
      const channels = await list();
      return channels.some(function (item) {
        return channelKey(item) === key || (item.id && item.id === normalizeChannel(channel).id);
      });
    }

    async function add(channel) {
      const next = normalizeChannel(channel);
      if (!next.id && !next.handle && !next.url) {
        throw new Error('Channel id or URL is required');
      }
      const state = cloneState(await store.get());
      const key = channelKey(next);
      const index = state.channels.findIndex(function (item) {
        return channelKey(item) === key || (next.id && item.id === next.id);
      });
      if (index >= 0) state.channels[index] = Object.assign({}, state.channels[index], next);
      else state.channels.unshift(next);
      await store.set(state);
      return next;
    }

    async function remove(channel) {
      const key = channelKey(channel);
      const id = normalizeChannel(channel).id;
      const state = cloneState(await store.get());
      const before = state.channels.length;
      state.channels = state.channels.filter(function (item) {
        return channelKey(item) !== key && !(id && item.id === id);
      });
      await store.set(state);
      return before !== state.channels.length;
    }

    async function replaceAll(channels) {
      const state = {
        channels: (channels || []).map(normalizeChannel)
      };
      await store.set(state);
      return cloneState(state).channels;
    }

    async function getState() {
      return cloneState(await store.get());
    }

    return {
      list: list,
      has: has,
      add: add,
      remove: remove,
      replaceAll: replaceAll,
      getState: getState
    };
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    extractChannelId: extractChannelId,
    extractHandle: extractHandle,
    rssUrl: rssUrl,
    channelVideosUrl: channelVideosUrl,
    parseChannelRss: parseChannelRss,
    mergeChronological: mergeChronological,
    normalizeChannel: normalizeChannel,
    createMemoryStorage: createMemoryStorage,
    createChromeStorage: createChromeStorage,
    createChannelStore: createChannelStore
  };
});
