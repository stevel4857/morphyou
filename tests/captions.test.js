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
});
