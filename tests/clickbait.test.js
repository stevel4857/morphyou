'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Clickbait = require('../src/lib/clickbait.js');

describe('de-clickbait helpers', function () {
  it('detects shouty titles and converts them to title case', function () {
    assert.equal(Clickbait.isShoutyTitle('YOU WILL NOT BELIEVE THIS PIANO'), true);
    assert.equal(Clickbait.isShoutyTitle('Calm piano for sleep'), false);
    assert.equal(Clickbait.normalizeTitle('YOU WILL NOT BELIEVE THIS PIANO'), 'You Will Not Believe This Piano');
    assert.equal(Clickbait.normalizeTitle('Calm piano for sleep'), 'Calm piano for sleep');
  });

  it('swaps in a plain auto-frame thumbnail when enabled', function () {
    const video = {
      id: 'dQw4w9WgXcQ',
      title: 'NEVER GONNA GIVE YOU UP NOW',
      thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
    };
    const calm = Clickbait.applyDeClickbait(video, true);
    assert.equal(calm.title, 'Never Gonna Give You Up Now');
    assert.equal(calm.thumbnail, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hq2.jpg');
    assert.equal(Clickbait.applyDeClickbait(video, false).thumbnail, video.thumbnail);
  });
});
