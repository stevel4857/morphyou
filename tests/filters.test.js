'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Filters = require('../src/lib/filters.js');

describe('length and date filters', function () {
  it('converts durations to seconds', function () {
    assert.equal(Filters.durationToSeconds('4:59'), 299);
    assert.equal(Filters.durationToSeconds('5:00'), 300);
    assert.equal(Filters.durationToSeconds('20:00'), 1200);
    assert.equal(Filters.durationToSeconds('1:02:03'), 3723);
  });

  it('filters by length buckets', function () {
    const videos = [
      { id: 'a', duration: '3:10' },
      { id: 'b', duration: '12:00' },
      { id: 'c', duration: '45:00' }
    ];
    assert.deepEqual(Filters.filterVideos(videos, { length: 'under5' }).map((v) => v.id), ['a']);
    assert.deepEqual(Filters.filterVideos(videos, { length: '5to20' }).map((v) => v.id), ['b']);
    assert.deepEqual(Filters.filterVideos(videos, { length: 'over20' }).map((v) => v.id), ['c']);
    assert.deepEqual(Filters.filterVideos(videos, { length: '20plus' }).map((v) => v.id), ['c']);
  });

  it('filters by recency text', function () {
    const videos = [
      { id: 'today', age: '3 hours ago' },
      { id: 'week', age: '4 days ago' },
      { id: 'month', age: '3 weeks ago' },
      { id: 'old', age: '9y ago' }
    ];
    assert.deepEqual(Filters.filterVideos(videos, { date: 'today' }).map((v) => v.id), ['today']);
    assert.deepEqual(Filters.filterVideos(videos, { date: 'week' }).map((v) => v.id), ['today', 'week']);
    assert.deepEqual(Filters.filterVideos(videos, { date: 'month' }).map((v) => v.id), ['today', 'week', 'month']);
  });
});
