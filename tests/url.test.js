'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Url = require('../src/lib/url.js');

describe('URL mode routing', function () {
  it('routes the YouTube homepage to home', function () {
    assert.equal(Url.getYouTubeMode('https://www.youtube.com/'), 'home');
    assert.equal(Url.getYouTubeMode('https://youtube.com/'), 'home');
    assert.equal(Url.getYouTubeMode('https://www.youtube.com'), 'home');
  });

  it('routes search results', function () {
    assert.equal(Url.getYouTubeMode('https://www.youtube.com/results?search_query=lofi'), 'results');
    assert.equal(Url.getSearchQuery('https://www.youtube.com/results?search_query=calm+piano'), 'calm piano');
  });

  it('routes watch pages and extracts video ids', function () {
    assert.equal(Url.getYouTubeMode('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'watch');
    assert.equal(Url.getVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(Url.getVideoId('https://www.youtube.com/shorts/abcdefghijk'), 'abcdefghijk');
  });

  it('classifies other YouTube paths separately', function () {
    assert.equal(Url.getYouTubeMode('https://www.youtube.com/feed/library'), 'other');
    assert.equal(Url.getYouTubeMode('https://www.youtube.com/shorts/abcdefghijk'), 'shorts');
    assert.equal(Url.getYouTubeMode('https://example.com/'), 'other');
  });

  it('builds search, watch, and home URLs', function () {
    assert.equal(Url.buildSearchUrl('morph you'), 'https://www.youtube.com/results?search_query=morph%20you');
    assert.equal(Url.buildWatchUrl('dQw4w9WgXcQ'), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.equal(Url.buildHomeUrl(), 'https://www.youtube.com/');
    assert.equal(Url.thumbnailFor('dQw4w9WgXcQ'), 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  });

  it('detects the saved library query flag', function () {
    assert.equal(Url.wantsSavedView('https://www.youtube.com/?morphyou=saved'), true);
    assert.equal(Url.wantsSavedView('https://www.youtube.com/'), false);
    assert.equal(Url.wantsChannelsView('https://www.youtube.com/?morphyou=channels'), true);
    assert.equal(Url.wantsChannelsView('https://www.youtube.com/#morphyou=channels'), true);
    assert.equal(Url.wantsSavedView('https://www.youtube.com/#morphyou=saved'), true);
  });
});
