'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Captions = require('../src/lib/captions.js');

describe('chapters and transcript helpers', function () {
  it('parses chapter timestamps from description text', function () {
    const chapters = Captions.parseChapters('0:00 Intro\n1:20 Setup\n1:02:03 Wrap up');
    assert.equal(chapters.length, 3);
    assert.equal(chapters[0].title, 'Intro');
    assert.equal(chapters[1].start, 80);
    assert.equal(chapters[2].start, 3723);
    const fromMarkers = Captions.parseChaptersFromMarkers([
      'Hardware hacking with Gemini Neon\nHardware hacking with Gemini Neon\n0:00',
      'Demo 0:45'
    ]);
    assert.equal(fromMarkers[0].title, 'Hardware hacking with Gemini Neon');
    assert.equal(fromMarkers[1].start, 45);
  });

  it('parses caption tracks and json3/xml transcripts', function () {
    const tracks = Captions.parseCaptionTracksFromHtml('{"captionTracks":[{"baseUrl":"https://www.youtube.com/api/timedtext?v=abc","languageCode":"en","kind":""}]}');
    assert.equal(tracks.length, 1);
    assert.equal(Captions.pickCaptionTrack(tracks, 'en').languageCode, 'en');

    const jsonLines = Captions.parseJson3Transcript({
      events: [{ tStartMs: 1500, segs: [{ utf8: 'Hello' }, { utf8: ' world' }] }]
    });
    assert.deepEqual(jsonLines, [{ start: 1.5, text: 'Hello world' }]);

    const xmlLines = Captions.parseXmlTranscript('<transcript><text start="2.5">Next line</text></transcript>');
    assert.deepEqual(xmlLines, [{ start: 2.5, text: 'Next line' }]);
  });

  it('reads srv3 captions and escaped track URLs used by live YouTube pages', function () {
    const html = '{"captionTracks":[{"baseUrl":"https://www.youtube.com/api/timedtext?v=f8FHas1dmt8\\u0026lang=en","languageCode":"en","kind":"asr","name":{"simpleText":"English (auto-generated)"}}]}';
    const tracks = Captions.parseCaptionTracksFromHtml(html);
    assert.equal(tracks.length, 1);
    assert.match(tracks[0].baseUrl, /lang=en/);
    const urls = Captions.captionFetchUrls(tracks[0]);
    assert.ok(urls.some(function (url) { return url.indexOf('fmt=json3') !== -1; }));

    const srv3 = Captions.parseSrv3Transcript('<timedtext><body><p t="1360" d="1680">Hello there</p><p t="4000" d="900">Second line</p></body></timedtext>');
    assert.deepEqual(srv3, [
      { start: 1.36, text: 'Hello there' },
      { start: 4, text: 'Second line' }
    ]);
    assert.deepEqual(
      Captions.parseTranscriptPayload('<timedtext format="3"><body><p t="2500" d="800">From srv3</p></body></timedtext>'),
      [{ start: 2.5, text: 'From srv3' }]
    );
    assert.deepEqual(
      Captions.parseTranscriptPayload(')]}\'\n{"events":[{"tStartMs":1000,"segs":[{"utf8":"Prefixed"}]}]}'),
      [{ start: 1, text: 'Prefixed' }]
    );
  });

  it('does not treat a YouTube automated-queries page as a transcript', function () {
    const blocked = '<html><body><p>Sorry, YouTube is blocking automated queries from your network. Please sign in to confirm you are not a bot.</p></body></html>';
    assert.equal(Captions.looksLikeCaptionError(blocked), true);
    assert.deepEqual(Captions.parseTranscriptPayload(blocked), []);
    assert.deepEqual(Captions.parseSrv3Transcript(blocked), []);
  });

  it('explains caption rate limits and blocked requests', function () {
    assert.match(Captions.transcriptFailureNote([429, 200]), /limiting caption requests/);
    assert.match(Captions.transcriptFailureNote([403]), /blocked this caption request/);
    assert.equal(
      Captions.transcriptFailureNote([500]),
      'Captions were found, but the transcript could not be read.'
    );
  });
});
