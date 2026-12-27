(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MorphYouParse = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const AD_MARKERS = [
    'sponsored',
    'ad',
    'ads',
    'promoted'
  ];

  const SHELF_NOISE = [
    'shorts',
    'people also watched',
    'people also search',
    'for you',
    'recommended',
    'previously watched'
  ];

  function textOf(value) {
    if (value == null) return '';
    return String(value).replace(/\s+/g, ' ').trim();
  }

  function parseVideoId(input) {
    const raw = textOf(input);
    if (!raw) return '';
    if (/^[\w-]{11}$/.test(raw)) return raw;
    try {
      const url = new URL(raw, 'https://www.youtube.com');
      const v = url.searchParams.get('v');
      if (v && /^[\w-]{11}$/.test(v)) return v;
      const shorts = url.pathname.match(/\/shorts\/([\w-]{11})/);
      if (shorts) return shorts[1];
      const embed = url.pathname.match(/\/(?:embed|live)\/([\w-]{11})/);
      if (embed) return embed[1];
    } catch (err) {
      const match = raw.match(/[?&]v=([\w-]{11})/) || raw.match(/\/shorts\/([\w-]{11})/);
      if (match) return match[1];
    }
    return '';
  }

  function isShortsUrl(input) {
    const raw = textOf(input).toLowerCase();
    return raw.indexOf('/shorts/') !== -1;
  }

  function isAdText(input) {
    const raw = textOf(input).toLowerCase();
    if (!raw) return false;
    return /\b(sponsored|promoted|ad|ads)\b/.test(raw);
  }

  function isNoiseShelf(title) {
    const raw = textOf(title).toLowerCase();
    if (!raw) return false;
    return SHELF_NOISE.some(function (marker) {
      return raw.indexOf(marker) !== -1;
    });
  }

  function parseDuration(input) {
    const raw = textOf(input);
    if (!raw) return '';
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(raw)) return raw;

    const hours = raw.match(/(\d+)\s*hour/i);
    const minutes = raw.match(/(\d+)\s*minute/i);
    const seconds = raw.match(/(\d+)\s*second/i);
    if (hours || minutes || seconds) {
      const h = hours ? Number(hours[1]) : 0;
      const m = minutes ? Number(minutes[1]) : 0;
      const s = seconds ? Number(seconds[1]) : 0;
      if (h || m || s) {
        const mm = String(m).padStart(h ? 2 : 1, '0');
        const ss = String(s).padStart(2, '0');
        return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : Number(mm) + ':' + ss;
      }
    }

    const collapsed = raw.replace(/(\d{1,2}:\d{2}(?::\d{2})?)\1+/g, '$1');
    const match = collapsed.match(/\d{1,3}:\d{2}(?::\d{2})?/);
    return match ? match[0] : '';
  }

  function parseViewsAndAge(metaText) {
    const raw = textOf(metaText);
    if (!raw) return { views: '', age: '' };
    const parts = raw.split(/\s*[•·|]\s*|\s{2,}/).map(textOf).filter(Boolean);
    let views = '';
    let age = '';
    parts.forEach(function (part) {
      const lower = part.toLowerCase();
      if (!views && (lower.indexOf('view') !== -1 || /^[\d.,]+\s*[kmb]$/i.test(part) || /^[\d.,]+$/.test(part))) {
        views = /view/i.test(part) ? part : part + ' views';
      } else if (!age && (lower.indexOf('ago') !== -1 || lower.indexOf('streamed') !== -1 || lower.indexOf('premiered') !== -1 || /^\d+\s*[smhdwy]o?\s*ago$/i.test(part) || /^\d+[smhdwy]$/i.test(part))) {
        age = part;
      }
    });
    if (!views && parts[0] && /view/i.test(parts[0])) views = parts[0];
    if (!age && parts[1] && /ago|[0-9][smhdwy]/i.test(parts[1])) age = parts[1];
    return { views: views, age: age };
  }

  function normalizeVideo(raw) {
    const source = raw || {};
    const href = textOf(source.url || source.href || '');
    const id = parseVideoId(source.id || href);
    const title = textOf(source.title);
    const channel = textOf(source.channel);
    const duration = parseDuration(source.duration);
    const meta = parseViewsAndAge(source.meta || [source.views, source.age].filter(Boolean).join(' • '));
    const views = textOf(source.views) || meta.views;
    const age = textOf(source.age) || meta.age;
    const thumbnail = textOf(source.thumbnail) || (id ? 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' : '');
    const url = id ? 'https://www.youtube.com/watch?v=' + id : href;
    const channelUrl = textOf(source.channelUrl);
    const shelf = textOf(source.shelf);
    const badge = textOf(source.badge);
    const isShort = Boolean(source.isShort) || isShortsUrl(href) || isShortsUrl(url);
    const isAd = Boolean(source.isAd) || isAdText(badge) || isAdText(source.label);
    const isShelfNoise = Boolean(source.isShelfNoise) || isNoiseShelf(shelf);

    return {
      id: id,
      title: title,
      channel: channel,
      duration: duration,
      views: views,
      age: age,
      thumbnail: thumbnail,
      url: url,
      channelUrl: channelUrl,
      shelf: shelf,
      badge: badge,
      isShort: isShort,
      isAd: isAd,
      isShelfNoise: isShelfNoise
    };
  }

  function isPlayableVideo(item) {
    const video = item && item.id ? item : normalizeVideo(item);
    if (!video.id) return false;
    if (video.isShort || video.isAd || video.isShelfNoise) return false;
    if (!video.title) return false;
    return true;
  }

  function filterSearchResults(items) {
    const seen = Object.create(null);
    const out = [];
    (items || []).forEach(function (raw) {
      const video = normalizeVideo(raw);
      if (!isPlayableVideo(video)) return;
      if (seen[video.id]) return;
      seen[video.id] = true;
      out.push(video);
    });
    return out;
  }

  function readAttr(el, name) {
    if (!el) return '';
    if (typeof el.getAttribute === 'function') return textOf(el.getAttribute(name));
    if (el.attrs && el.attrs[name] != null) return textOf(el.attrs[name]);
    return '';
  }

  function readText(el) {
    if (!el) return '';
    if (typeof el.textContent === 'string') return textOf(el.textContent);
    if (typeof el.innerText === 'string') return textOf(el.innerText);
    return textOf(el.text);
  }

  function query(el, selector) {
    if (!el || typeof el.querySelector !== 'function') return null;
    try {
      return el.querySelector(selector);
    } catch (err) {
      return null;
    }
  }

  function queryAll(el, selector) {
    if (!el || typeof el.querySelectorAll !== 'function') return [];
    try {
      return Array.prototype.slice.call(el.querySelectorAll(selector));
    } catch (err) {
      return [];
    }
  }

  function closestNoise(el) {
    if (!el || typeof el.closest !== 'function') return '';
    const shelf = el.closest('ytd-reel-shelf-renderer, ytd-horizontal-card-list-renderer, ytd-shelf-renderer, ytd-rich-shelf-renderer, ytd-ad-slot-renderer, ytd-search-pyv-renderer, ytd-promoted-sparkles-web-renderer, ytd-display-ad-renderer, ytd-banner-promo-renderer');
    if (!shelf) return '';
    const titleEl = query(shelf, '#title, #title-text, .title, h2, span#title');
    return readText(titleEl) || shelf.tagName || 'shelf';
  }

  function extractFromRenderer(el) {
    if (!el) return null;
    const tag = String(el.tagName || '').toLowerCase();
    const adHost = tag.indexOf('ad-') !== -1 || tag.indexOf('promoted') !== -1 || tag.indexOf('pyv') !== -1;
    const titleEl = query(el, '#video-title, a#video-title, h3 a, .yt-lockup-metadata-view-model-wiz__title, a.yt-lockup-metadata-view-model-wiz__title, #video-title-link');
    const linkEl = titleEl && (titleEl.tagName === 'A' || readAttr(titleEl, 'href'))
      ? titleEl
      : query(el, 'a#thumbnail, a#video-title, a[href*="watch?v="], a[href*="/shorts/"]');
    const href = readAttr(linkEl, 'href') || readAttr(titleEl, 'href');
    const title = readAttr(titleEl, 'title') || readText(titleEl) || readAttr(linkEl, 'title') || readAttr(linkEl, 'aria-label');
    const channelEl = query(el, 'ytd-channel-name a, #channel-name a, .ytd-channel-name a, .yt-content-metadata-view-model-wiz__metadata-text, #channel-info a, .yt-lockup-metadata-view-model-wiz__metadata a');
    const durationEl = query(el, 'badge-shape[aria-label*="second"], badge-shape[aria-label*="minute"], ytd-thumbnail-overlay-time-status-renderer #text, ytd-thumbnail-overlay-time-status-renderer span, .badge-shape-wiz__text, span.ytd-thumbnail-overlay-time-status-renderer, #overlays badge-shape');
    const imgEl = query(el, 'img#img, img.yt-core-image, yt-image img, img');
    const metaSpans = queryAll(el, '#metadata-line span, .ytd-video-meta-block span, .yt-content-metadata-view-model-wiz__metadata-text');
    const metaText = metaSpans.map(readText).filter(Boolean).join(' • ') || readText(query(el, '#metadata-line, #metadata'));
    const badgeText = readText(query(el, '[aria-label*="Sponsored"], [aria-label*="Ad"], .badge-style-type-ad, ytd-badge-supported-renderer[badge-style="BADGE_STYLE_TYPE_AD"]'));
    const durationText = readAttr(durationEl, 'aria-label') || readText(durationEl);
    const shelf = closestNoise(el);
    const thumbnail = readAttr(imgEl, 'src') || readAttr(imgEl, 'data-thumb') || '';

    return normalizeVideo({
      id: parseVideoId(href),
      title: title,
      channel: readText(channelEl),
      duration: durationText,
      meta: metaText,
      thumbnail: thumbnail,
      url: href,
      channelUrl: readAttr(channelEl, 'href'),
      shelf: shelf,
      badge: badgeText,
      isAd: adHost || isAdText(badgeText),
      isShort: isShortsUrl(href),
      isShelfNoise: Boolean(shelf) && (isNoiseShelf(shelf) || /reel|ad-slot|promoted|pyv|display-ad|banner-promo/i.test(shelf))
    });
  }

  function collectResultNodes(root) {
    const scope = root || (typeof document !== 'undefined' ? document : null);
    if (!scope) return [];
    const selectors = [
      'ytd-video-renderer',
      'yt-lockup-view-model',
      'ytd-rich-item-renderer ytd-video-renderer'
    ];
    const seen = [];
    const nodes = [];
    selectors.forEach(function (selector) {
      queryAll(scope, selector).forEach(function (node) {
        if (seen.indexOf(node) !== -1) return;
        seen.push(node);
        nodes.push(node);
      });
    });
    return nodes;
  }

  function decodeJsonString(value) {
    try {
      return JSON.parse('"' + String(value || '') + '"');
    } catch (err) {
      return String(value || '');
    }
  }

  function videoDetailsFromHtml(html, videoId) {
    const source = String(html || '');
    const id = textOf(videoId);
    const blockMatch = source.match(/"videoDetails"\s*:\s*\{[\s\S]*?"videoId"\s*:\s*"([\w-]{11})"[\s\S]*?\}/);
    const block = blockMatch ? blockMatch[0] : source;
    if (id && blockMatch && blockMatch[1] !== id && source.indexOf('"videoId":"' + id + '"') === -1) {
      // Keep looking through the full page source below.
    }
    const titleMatch = (id
      ? source.match(new RegExp('"videoId"\\s*:\\s*"' + id + '"[\\s\\S]{0,400}?"title"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"'))
      : null) || block.match(/"title"\s*:\s*"((?:\\.|[^"\\])*)"/);
    const authorMatch = (id
      ? source.match(new RegExp('"videoId"\\s*:\\s*"' + id + '"[\\s\\S]{0,800}?"author"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"'))
      : null) || source.match(/"author"\s*:\s*"((?:\\.|[^"\\])*)"/);
    const channelMatch = source.match(/"channelId"\s*:\s*"(UC[\w-]{20,})"/);
    const title = titleMatch ? textOf(decodeJsonString(titleMatch[1])) : '';
    const author = authorMatch ? textOf(decodeJsonString(authorMatch[1])) : '';
    if (!title && !author) return null;
    return {
      videoId: id || (blockMatch && blockMatch[1]) || '',
      title: title,
      author: author,
      channelId: channelMatch ? channelMatch[1] : ''
    };
  }

  function extractSearchResults(root) {
    const nodes = collectResultNodes(root);
    return filterSearchResults(nodes.map(extractFromRenderer).filter(Boolean));
  }

  return {
    textOf: textOf,
    parseVideoId: parseVideoId,
    isShortsUrl: isShortsUrl,
    isAdText: isAdText,
    isNoiseShelf: isNoiseShelf,
    parseDuration: parseDuration,
    parseViewsAndAge: parseViewsAndAge,
    normalizeVideo: normalizeVideo,
    isPlayableVideo: isPlayableVideo,
    filterSearchResults: filterSearchResults,
    extractFromRenderer: extractFromRenderer,
    collectResultNodes: collectResultNodes,
    extractSearchResults: extractSearchResults,
    videoDetailsFromHtml: videoDetailsFromHtml
  };
});
