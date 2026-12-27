(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MorphYouCaptions = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function textOf(value) {
    if (value == null) return '';
    return String(value).replace(/\s+/g, ' ').trim();
  }

  function timestampToSeconds(stamp) {
    const parts = String(stamp || '').split(':').map(Number);
    if (parts.some(function (n) { return !Number.isFinite(n); })) return 0;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return parts[0] || 0;
  }

  function formatTimestamp(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h) return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    return m + ':' + String(s).padStart(2, '0');
  }

  function parseChapters(text) {
    const source = String(text || '');
    const chapters = [];
    const re = /(?:^|\n)\s*((?:\d{1,2}:)?\d{1,2}:\d{2})\s*[-–—:]?\s*(.+)/g;
    let match;
    while ((match = re.exec(source))) {
      const title = textOf(match[2]).replace(/^[-–—:]\s*/, '');
      if (!title) continue;
      chapters.push({
        start: timestampToSeconds(match[1]),
        label: match[1],
        title: title
      });
    }
    return chapters;
  }

  function parseCaptionTracksFromHtml(html) {
    const source = String(html || '');
    const start = source.indexOf('"captionTracks":');
    if (start === -1) return [];
    const from = source.indexOf('[', start);
    if (from === -1) return [];
    let depth = 0;
    let end = -1;
    for (let i = from; i < source.length; i++) {
      const ch = source[i];
      if (ch === '[') depth++;
      if (ch === ']') {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end === -1) return [];
    try {
      const tracks = JSON.parse(source.slice(from, end + 1));
      return (tracks || []).map(function (track) {
        return {
          baseUrl: track.baseUrl || '',
          languageCode: track.languageCode || '',
          name: track.name && (track.name.simpleText || ''),
          kind: track.kind || ''
        };
      }).filter(function (track) {
        return Boolean(track.baseUrl);
      });
    } catch (err) {
      return [];
    }
  }

  function parseChaptersFromMarkers(markers) {
    return (markers || []).map(function (marker) {
      const text = textOf(marker);
      const timeMatch = text.match(/((?:\d{1,2}:)?\d{1,2}:\d{2})/);
      if (!timeMatch) return null;
      const lines = String(marker || '').split('\n').map(textOf).filter(Boolean).filter(function (line) {
        return line !== timeMatch[1];
      });
      const cleanTitle = lines[0] || '';
      if (!cleanTitle) return null;
      return {
        start: timestampToSeconds(timeMatch[1]),
        label: timeMatch[1],
        title: cleanTitle
      };
    }).filter(Boolean);
  }

  function pickCaptionTrack(tracks, preferredLang) {
    const list = tracks || [];
    if (!list.length) return null;
    const lang = (preferredLang || 'en').toLowerCase();
    return (
      list.find(function (track) { return String(track.languageCode).toLowerCase() === lang && track.kind !== 'asr'; }) ||
      list.find(function (track) { return String(track.languageCode).toLowerCase().indexOf(lang) === 0; }) ||
      list.find(function (track) { return track.kind !== 'asr'; }) ||
      list[0]
    );
  }

  function parseJson3Transcript(payload) {
    const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
    const events = (data && data.events) || [];
    return events.map(function (event) {
      const text = ((event.segs || []).map(function (seg) { return seg.utf8 || ''; }).join('') || '').replace(/\n/g, ' ');
      return {
        start: (Number(event.tStartMs) || 0) / 1000,
        text: textOf(text)
      };
    }).filter(function (line) {
      return Boolean(line.text);
    });
  }

  function parseXmlTranscript(xml) {
    const source = String(xml || '');
    const lines = [];
    const re = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
    let match;
    while ((match = re.exec(source))) {
      const attrs = match[1] || '';
      const startMatch = attrs.match(/\bstart="([^"]+)"/);
      const text = textOf(
        match[2]
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/<[^>]+>/g, '')
      );
      if (!text) continue;
      lines.push({
        start: Number(startMatch && startMatch[1]) || 0,
        text: text
      });
    }
    return lines;
  }

  function parseTranscriptPayload(payload) {
    const raw = typeof payload === 'string' ? payload.trim() : payload;
    if (!raw) return [];
    if (typeof raw === 'object') return parseJson3Transcript(raw);
    if (raw.charAt(0) === '{') {
      try {
        return parseJson3Transcript(raw);
      } catch (err) {
        return [];
      }
    }
    return parseXmlTranscript(raw);
  }

  return {
    timestampToSeconds: timestampToSeconds,
    formatTimestamp: formatTimestamp,
    parseChapters: parseChapters,
    parseChaptersFromMarkers: parseChaptersFromMarkers,
    parseCaptionTracksFromHtml: parseCaptionTracksFromHtml,
    pickCaptionTrack: pickCaptionTrack,
    parseJson3Transcript: parseJson3Transcript,
    parseXmlTranscript: parseXmlTranscript,
    parseTranscriptPayload: parseTranscriptPayload
  };
});
