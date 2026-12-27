'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Parse = require('../src/lib/parse.js');

describe('result parsing and filtering helpers', function () {
  it('reads watch-page title and channel from player JSON', function () {
    const html = '{"videoDetails":{"videoId":"f8FHas1dmt8","title":"The Most Epic AI Short Film You\'ll See Today","author":"Theoretically Media","channelId":"UC1234567890123456789012"}}';
    const details = Parse.videoDetailsFromHtml(html, 'f8FHas1dmt8');
    assert.equal(details.title, "The Most Epic AI Short Film You'll See Today");
    assert.equal(details.author, 'Theoretically Media');
    assert.equal(details.channelId, 'UC1234567890123456789012');
  });

  it('parses video ids from urls and raw ids', function () {
    assert.equal(Parse.parseVideoId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(Parse.parseVideoId('/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(Parse.parseVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12'), 'dQw4w9WgXcQ');
    assert.equal(Parse.parseVideoId('/shorts/abcdefghijk'), 'abcdefghijk');
  });

  it('parses duration, views, and age text', function () {
    assert.equal(Parse.parseDuration('12:04'), '12:04');
    assert.equal(Parse.parseDuration('Live 1:02:03 remaining'), '1:02:03');
    assert.equal(Parse.parseDuration('3:36:393:36:39'), '3:36:39');
    assert.equal(Parse.parseDuration('3 hours, 36 minutes, 39 seconds'), '3:36:39');
    assert.deepEqual(Parse.parseViewsAndAge('1.2M views • 3 days ago'), {
      views: '1.2M views',
      age: '3 days ago'
    });
    assert.deepEqual(Parse.parseViewsAndAge('221M • 9y ago'), {
      views: '221M views',
      age: '9y ago'
    });
  });

  it('normalizes a raw search result', function () {
    const video = Parse.normalizeVideo({
      href: '/watch?v=dQw4w9WgXcQ',
      title: '  Never Gonna Give You Up  ',
      channel: 'Rick Astley',
      duration: '3:33',
      meta: '1.6B views • 14 years ago'
    });
    assert.equal(video.id, 'dQw4w9WgXcQ');
    assert.equal(video.title, 'Never Gonna Give You Up');
    assert.equal(video.views, '1.6B views');
    assert.equal(video.age, '14 years ago');
    assert.equal(video.url, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.equal(video.thumbnail, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  });

  it('filters shorts, ads, shelf noise, duplicates, and untitled rows', function () {
    const filtered = Parse.filterSearchResults([
      {
        id: 'dQw4w9WgXcQ',
        title: 'Keep me',
        url: '/watch?v=dQw4w9WgXcQ'
      },
      {
        id: 'dQw4w9WgXcQ',
        title: 'Duplicate',
        url: '/watch?v=dQw4w9WgXcQ'
      },
      {
        id: 'abcdefghijk',
        title: 'A short',
        url: '/shorts/abcdefghijk'
      },
      {
        id: 'bbbbbbbbbbb',
        title: 'Sponsored clip',
        url: '/watch?v=bbbbbbbbbbb',
        badge: 'Sponsored'
      },
      {
        id: 'ccccccccccc',
        title: 'Shelf item',
        url: '/watch?v=ccccccccccc',
        shelf: 'People also watched'
      },
      {
        id: 'ddddddddddd',
        title: '',
        url: '/watch?v=ddddddddddd'
      },
      {
        title: 'Missing id'
      }
    ]);

    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].id, 'dQw4w9WgXcQ');
    assert.equal(filtered[0].title, 'Keep me');
  });

  it('detects shorts urls, ads, and noisy shelves', function () {
    assert.equal(Parse.isShortsUrl('https://www.youtube.com/shorts/abcdefghijk'), true);
    assert.equal(Parse.isAdText('Sponsored'), true);
    assert.equal(Parse.isNoiseShelf('People also watched'), true);
    assert.equal(Parse.isNoiseShelf('Latest from this channel'), false);
  });
});
