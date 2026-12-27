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

  function decodeTrackUrl(url) {
    return String(url || '')
      .replace(/\\u0026/g, '&')
      .replace(/\\\//g, '/')
      .replace(/&amp;/g, '&');
  }

  function normalizeTrack(track) {
    const source = track || {};
    const name = source.name && (source.name.simpleText || source.name.runs && source.name.runs.map(function (run) {
      return run.text || '';
    }).join('')) || source.name || '';
    return {
      baseUrl: decodeTrackUrl(source.baseUrl || ''),
      languageCode: source.languageCode || '',
      name: textOf(name),
      kind: source.kind || ''
    };
  }

  function extractJsonArray(source, marker) {
    const start = source.indexOf(marker);
    if (start === -1) return null;
    const from = source.indexOf('[', start);
    if (from === -1) return null;
    let depth = 0;
    let inString = false;
    let escape = false;
    for (let i = from; i < source.length; i++) {
      const ch = source[i];
      if (inString) {
        if (escape) escape = false;
        else if (ch === '\\') escape = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === '[') depth++;
      else if (ch === ']') {
        depth--;
        if (depth === 0) return source.slice(from, i + 1);
      }
    }
    return null;
  }

  function parseCaptionTracksFromHtml(html) {
    const source = String(html || '');
    const raw = extractJsonArray(source, '"captionTracks":');
    if (!raw) return [];
    try {
      const tracks = JSON.parse(raw);
      return (tracks || []).map(normalizeTrack).filter(function (track) {
        return Boolean(track.baseUrl);
      });
    } catch (err) {
      return [];
    }
  }

  function parseCaptionTracksFromPlayer(player) {
    const tracks = player &&
      player.captions &&
      player.captions.playerCaptionsTracklistRenderer &&
      player.captions.playerCaptionsTracklistRenderer.captionTracks;
    return (tracks || []).map(normalizeTrack).filter(function (track) {
      return Boolean(track.baseUrl);
    });
  }

  function captionFetchUrls(track) {
    const base = decodeTrackUrl(track && track.baseUrl);
    if (!base) return [];
    const urls = [];
    function add(fmt) {
      try {
        const url = new URL(base, 'https://www.youtube.com');
        if (fmt) url.searchParams.set('fmt', fmt);
        urls.push(url.toString());
      } catch (err) {
        const join = base.indexOf('?') === -1 ? '?' : '&';
        urls.push(fmt ? base + join + 'fmt=' + encodeURIComponent(fmt) : base);
      }
    }
    add('json3');
    add('srv3');
    add('');
    return urls.filter(function (url, index, list) {
      return list.indexOf(url) === index;
    });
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

  function decodeCaptionText(value) {
    return textOf(
      String(value || '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&#(\d+);/g, function (_match, code) {
          return String.fromCharCode(Number(code));
        })
        .replace(/<[^>]+>/g, '')
    );
  }

  function parseXmlTranscript(xml) {
    const source = String(xml || '');
    const lines = [];
    const re = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
    let match;
    while ((match = re.exec(source))) {
      const attrs = match[1] || '';
      const startMatch = attrs.match(/\bstart="([^"]+)"/);
      const text = decodeCaptionText(match[2]);
      if (!text) continue;
      lines.push({
        start: Number(startMatch && startMatch[1]) || 0,
        text: text
      });
    }
    return lines;
  }

  function transcriptFailureNote(statuses) {
    const codes = (statuses || []).map(Number).filter(function (code) {
      return Number.isFinite(code) && code > 0;
    });
    if (codes.indexOf(429) !== -1) {
      return 'YouTube is limiting caption requests right now. Try the transcript again in a bit.';
    }
    if (codes.indexOf(403) !== -1) {
      return 'YouTube blocked this caption request. The transcript is unavailable until YouTube allows it again.';
    }
    return 'Captions were found, but the transcript could not be read.';
  }

  function looksLikeCaptionError(payload) {
    const source = String(payload || '').toLowerCase();
    if (!source) return false;
    return source.indexOf('automated queries') !== -1 ||
      source.indexOf('unusual traffic') !== -1 ||
      source.indexOf('sign in to confirm') !== -1 ||
      source.indexOf('sorry, youtube') !== -1 ||
      source.indexOf('our systems have detected') !== -1 ||
      (source.indexOf('<html') !== -1 && source.indexOf('<timedtext') === -1 && source.indexOf('<transcript') === -1);
  }

  function parseSrv3Transcript(xml) {
    const source = String(xml || '');
    if (looksLikeCaptionError(source)) return [];
    if (source.indexOf('<timedtext') === -1 && !/\bt="\d+"/.test(source)) return [];
    const lines = [];
    const re = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
    let match;
    while ((match = re.exec(source))) {
      const attrs = match[1] || '';
      const startMatch = attrs.match(/\bt="([^"]+)"/);
      if (!startMatch) continue;
      const text = decodeCaptionText(match[2]);
      if (!text) continue;
      const rawStart = Number(startMatch && startMatch[1]);
      lines.push({
        start: Number.isFinite(rawStart) ? rawStart / 1000 : 0,
        text: text
      });
    }
    return lines;
  }

  function parseVttTranscript(vtt) {
    const source = String(vtt || '').replace(/^\uFEFF/, '');
    if (!/^WEBVTT/m.test(source)) return [];
    const blocks = source.split(/\n\n+/);
    const lines = [];
    blocks.forEach(function (block) {
      const rows = block.split('\n').map(function (row) { return row.trim(); }).filter(Boolean);
      const timeRow = rows.find(function (row) { return row.indexOf('-->') !== -1; });
      if (!timeRow) return;
      const startLabel = timeRow.split('-->')[0].trim().replace(',', '.');
      const parts = startLabel.split(':');
      let start = 0;
      if (parts.length === 3) start = Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
      else if (parts.length === 2) start = Number(parts[0]) * 60 + Number(parts[1]);
      const text = decodeCaptionText(rows.filter(function (row) {
        return row !== timeRow && !/^\d+$/.test(row) && row !== 'WEBVTT';
      }).join(' '));
      if (!text) return;
      lines.push({ start: start || 0, text: text });
    });
    return lines;
  }

  function stripJsonPrefix(raw) {
    return String(raw || '').replace(/^\)\]\}'\s*/, '').trim();
  }

  function parseTranscriptPayload(payload) {
    const raw = typeof payload === 'string' ? stripJsonPrefix(payload) : payload;
    if (!raw) return [];
    if (typeof raw === 'string' && looksLikeCaptionError(raw)) return [];
    if (typeof raw === 'object') return parseJson3Transcript(raw);
    if (raw.charAt(0) === '{') {
      try {
        const jsonLines = parseJson3Transcript(raw);
        if (jsonLines.length) return jsonLines;
      } catch (err) {
        // Fall through to XML and VTT parsers.
      }
    }
    const xmlLines = parseXmlTranscript(raw);
    if (xmlLines.length) return xmlLines;
    const srv3Lines = parseSrv3Transcript(raw);
    if (srv3Lines.length) return srv3Lines;
    return parseVttTranscript(raw);
  }

  return {
    timestampToSeconds: timestampToSeconds,
    formatTimestamp: formatTimestamp,
    parseChapters: parseChapters,
    parseChaptersFromMarkers: parseChaptersFromMarkers,
    parseCaptionTracksFromHtml: parseCaptionTracksFromHtml,
    parseCaptionTracksFromPlayer: parseCaptionTracksFromPlayer,
    captionFetchUrls: captionFetchUrls,
    pickCaptionTrack: pickCaptionTrack,
    parseJson3Transcript: parseJson3Transcript,
    parseXmlTranscript: parseXmlTranscript,
    parseSrv3Transcript: parseSrv3Transcript,
    parseVttTranscript: parseVttTranscript,
    parseTranscriptPayload: parseTranscriptPayload,
    looksLikeCaptionError: looksLikeCaptionError,
    transcriptFailureNote: transcriptFailureNote
  };
});
