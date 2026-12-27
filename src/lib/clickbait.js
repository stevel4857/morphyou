(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MorphYouClickbait = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function textOf(value) {
    if (value == null) return '';
    return String(value).replace(/\s+/g, ' ').trim();
  }

  function isShoutyTitle(title) {
    const raw = textOf(title);
    const letters = raw.replace(/[^A-Za-z]/g, '');
    if (letters.length < 8) return false;
    const upper = letters.replace(/[^A-Z]/g, '').length;
    return upper / letters.length >= 0.72;
  }

  function toTitleCase(title) {
    return textOf(title).toLowerCase().replace(/\b([a-z])/g, function (match) {
      return match.toUpperCase();
    });
  }

  function normalizeTitle(title) {
    const raw = textOf(title);
    if (!isShoutyTitle(raw)) return raw;
    return toTitleCase(raw);
  }

  function plainThumbnail(videoId, frame) {
    const id = textOf(videoId);
    const shot = frame || 'hq2';
    return id ? 'https://i.ytimg.com/vi/' + encodeURIComponent(id) + '/' + shot + '.jpg' : '';
  }

  function applyDeClickbait(video, enabled) {
    const source = Object.assign({}, video || {});
    if (!enabled) return source;
    source.title = normalizeTitle(source.title);
    if (source.id) source.thumbnail = plainThumbnail(source.id, 'hq2');
    return source;
  }

  return {
    isShoutyTitle: isShoutyTitle,
    toTitleCase: toTitleCase,
    normalizeTitle: normalizeTitle,
    plainThumbnail: plainThumbnail,
    applyDeClickbait: applyDeClickbait
  };
});
