(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MorphYouFilters = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const LENGTH_FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'under5', label: 'Under 5m' },
    { id: '5to20', label: '5–20m' },
    { id: 'over20', label: '20m+' }
  ];

  const DATE_FILTERS = [
    { id: 'any', label: 'Any time' },
    { id: 'today', label: 'Today' },
    { id: 'week', label: 'This week' },
    { id: 'month', label: 'This month' }
  ];

  function textOf(value) {
    if (value == null) return '';
    return String(value).replace(/\s+/g, ' ').trim();
  }

  function durationToSeconds(input) {
    const raw = textOf(input);
    if (!raw) return null;
    const parts = raw.split(':').map(function (part) {
      return Number(part);
    });
    if (!parts.length || parts.some(function (n) { return !Number.isFinite(n); })) return null;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 1) return parts[0];
    return null;
  }

  function normalizeLengthFilter(filterId) {
    const raw = textOf(filterId).toLowerCase();
    if (raw === '20plus' || raw === '20m+' || raw === '20+') return 'over20';
    if (raw === 'under5' || raw === '5to20' || raw === 'over20' || raw === 'all') return raw;
    return 'all';
  }

  function matchesLength(video, filterId) {
    const filter = normalizeLengthFilter(filterId);
    if (filter === 'all') return true;
    const seconds = durationToSeconds(video && video.duration);
    if (seconds == null) return false;
    if (filter === 'under5') return seconds < 5 * 60;
    if (filter === '5to20') return seconds >= 5 * 60 && seconds <= 20 * 60;
    if (filter === 'over20') return seconds > 20 * 60;
    return true;
  }

  function ageToMs(ageText) {
    const raw = textOf(ageText).toLowerCase().replace(/^streamed\s+/, '').replace(/^premiered\s+/, '');
    if (!raw) return null;
    if (raw === 'today' || raw.indexOf('hour') !== -1 || raw.indexOf('minute') !== -1 || raw.indexOf('second') !== -1) {
      const hours = raw.match(/(\d+)\s*hour/);
      const minutes = raw.match(/(\d+)\s*minute/);
      if (hours) return Number(hours[1]) * 3600000;
      if (minutes) return Number(minutes[1]) * 60000;
      return 0;
    }
    const compact = raw.match(/^(\d+)\s*(s|m|min|h|d|w|mo|y)(?:\s*ago)?$/);
    const long = raw.match(/(\d+)\s*(second|minute|hour|day|week|month|year)s?\s*ago/);
    const match = compact || long;
    if (!match) {
      if (/\b\d+\s*h\b/.test(raw) || /\btoday\b/.test(raw)) return 0;
      return null;
    }
    const amount = Number(match[1]);
    const unit = match[2];
    const table = {
      s: 1000,
      second: 1000,
      m: 60000,
      min: 60000,
      minute: 60000,
      h: 3600000,
      hour: 3600000,
      d: 86400000,
      day: 86400000,
      w: 7 * 86400000,
      week: 7 * 86400000,
      mo: 30 * 86400000,
      month: 30 * 86400000,
      y: 365 * 86400000,
      year: 365 * 86400000
    };
    return amount * (table[unit] || 0);
  }

  function matchesDate(video, filterId) {
    const filter = filterId || 'any';
    if (filter === 'any') return true;
    const ageMs = ageToMs(video && video.age);
    if (ageMs == null) return false;
    if (filter === 'today') return ageMs < 86400000;
    if (filter === 'week') return ageMs < 7 * 86400000;
    if (filter === 'month') return ageMs < 31 * 86400000;
    return true;
  }

  function filterVideos(videos, options) {
    const opts = options || {};
    return (videos || []).filter(function (video) {
      return matchesLength(video, opts.length || 'all') && matchesDate(video, opts.date || 'any');
    });
  }

  return {
    LENGTH_FILTERS: LENGTH_FILTERS,
    DATE_FILTERS: DATE_FILTERS,
    durationToSeconds: durationToSeconds,
    normalizeLengthFilter: normalizeLengthFilter,
    matchesLength: matchesLength,
    ageToMs: ageToMs,
    matchesDate: matchesDate,
    filterVideos: filterVideos
  };
});
