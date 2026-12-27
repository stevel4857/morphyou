(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MorphYouUrl = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function toUrl(input) {
    if (!input) return null;
    if (typeof input === 'string') {
      try {
        return new URL(input, 'https://www.youtube.com');
      } catch (err) {
        return null;
      }
    }
    if (typeof input === 'object' && input.href) {
      try {
        return new URL(input.href);
      } catch (err) {
        return null;
      }
    }
    return null;
  }

  function isYouTubeHost(hostname) {
    if (!hostname) return false;
    const host = String(hostname).toLowerCase();
    return host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com' || host.endsWith('.youtube.com');
  }

  function getPathname(input) {
    const url = toUrl(input);
    if (!url) return '/';
    return url.pathname || '/';
  }

  function getYouTubeMode(input) {
    const url = toUrl(input);
    if (!url || !isYouTubeHost(url.hostname)) return 'other';
    const path = url.pathname || '/';
    if (path === '/' || path === '') return 'home';
    if (path === '/results' || path.startsWith('/results/')) return 'results';
    if (path === '/watch' || path.startsWith('/watch/')) return 'watch';
    if (path.startsWith('/shorts/')) return 'shorts';
    return 'other';
  }

  function getSearchQuery(input) {
    const url = toUrl(input);
    if (!url) return '';
    return (url.searchParams.get('search_query') || url.searchParams.get('q') || '').trim();
  }

  function getVideoId(input) {
    const url = toUrl(input);
    if (!url) {
      if (typeof input === 'string' && /^[\w-]{11}$/.test(input)) return input;
      return '';
    }
    const fromQuery = url.searchParams.get('v');
    if (fromQuery) return fromQuery;
    const shorts = url.pathname.match(/^\/shorts\/([\w-]{11})/);
    if (shorts) return shorts[1];
    const embed = url.pathname.match(/^\/embed\/([\w-]{11})/);
    if (embed) return embed[1];
    const live = url.pathname.match(/^\/live\/([\w-]{11})/);
    if (live) return live[1];
    return '';
  }

  function buildSearchUrl(query) {
    const q = String(query || '').trim();
    return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
  }

  function buildWatchUrl(videoId) {
    return 'https://www.youtube.com/watch?v=' + encodeURIComponent(videoId);
  }

  function buildHomeUrl() {
    return 'https://www.youtube.com/';
  }

  function thumbnailFor(videoId, quality) {
    const q = quality || 'hqdefault';
    return 'https://i.ytimg.com/vi/' + encodeURIComponent(videoId) + '/' + q + '.jpg';
  }

  function morphyouFlag(input) {
    const url = toUrl(input);
    if (!url) return '';
    const fromQuery = url.searchParams.get('morphyou');
    if (fromQuery) return fromQuery;
    const hash = String(url.hash || '').replace(/^#/, '');
    const params = new URLSearchParams(hash);
    return params.get('morphyou') || '';
  }

  function wantsSavedView(input) {
    return morphyouFlag(input) === 'saved';
  }

  function wantsChannelsView(input) {
    return morphyouFlag(input) === 'channels';
  }

  return {
    toUrl: toUrl,
    isYouTubeHost: isYouTubeHost,
    getPathname: getPathname,
    getYouTubeMode: getYouTubeMode,
    getSearchQuery: getSearchQuery,
    getVideoId: getVideoId,
    buildSearchUrl: buildSearchUrl,
    buildWatchUrl: buildWatchUrl,
    buildHomeUrl: buildHomeUrl,
    thumbnailFor: thumbnailFor,
    wantsSavedView: wantsSavedView,
    wantsChannelsView: wantsChannelsView
  };
});
