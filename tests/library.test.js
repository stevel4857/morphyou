'use strict';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const LibraryApi = require('../src/lib/library.js');

function sample(overrides) {
  return Object.assign({
    id: 'dQw4w9WgXcQ',
    title: 'Never Gonna Give You Up',
    channel: 'Rick Astley',
    duration: '3:33',
    thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
  }, overrides || {});
}

describe('saved library and categories', function () {
  let library;

  beforeEach(function () {
    library = LibraryApi.createLibrary(LibraryApi.createMemoryStorage());
  });

  it('starts with the default Saved and Music categories and no videos', async function () {
    assert.deepEqual(await library.listCategories(), ['Saved', 'Music']);
    assert.deepEqual(await library.listVideos(), []);
    assert.equal(await library.count(), 0);
  });

  it('saves, reads, and removes a video', async function () {
    const saved = await library.saveVideo(sample());
    assert.equal(saved.id, 'dQw4w9WgXcQ');
    assert.equal(saved.category, 'Saved');
    assert.ok(saved.savedAt);
    assert.equal(await library.isSaved('dQw4w9WgXcQ'), true);
    assert.equal((await library.getVideo('dQw4w9WgXcQ')).title, 'Never Gonna Give You Up');
    assert.equal(await library.count(), 1);

    const removed = await library.removeVideo('dQw4w9WgXcQ');
    assert.equal(removed, true);
    assert.equal(await library.isSaved('dQw4w9WgXcQ'), false);
    assert.equal(await library.count(), 0);
  });

  it('toggles save state', async function () {
    const first = await library.toggleSave(sample());
    assert.equal(first.saved, true);
    const second = await library.toggleSave(sample());
    assert.equal(second.saved, false);
    assert.equal(await library.count(), 0);
  });

  it('creates categories and filters videos', async function () {
    await library.createCategory('Focus');
    await library.saveVideo(sample(), 'Focus');
    await library.saveVideo(sample({ id: 'abcdefghijk', title: 'Second' }), 'Music');

    const categories = await library.listCategories();
    assert.deepEqual(categories, ['Saved', 'Music', 'Focus']);
    assert.equal((await library.listVideos('Focus')).length, 1);
    assert.equal((await library.listVideos('Music'))[0].id, 'abcdefghijk');
    assert.equal((await library.listVideos('All')).length, 2);
  });

  it('moves videos, renames categories, and deletes custom categories', async function () {
    await library.createCategory('Later');
    await library.saveVideo(sample(), 'Later');
    await library.moveVideo('dQw4w9WgXcQ', 'Saved');
    assert.equal((await library.getVideo('dQw4w9WgXcQ')).category, 'Saved');

    await library.moveVideo('dQw4w9WgXcQ', 'Later');
    await library.renameCategory('Later', 'Queue');
    assert.equal((await library.getVideo('dQw4w9WgXcQ')).category, 'Queue');
    assert.ok((await library.listCategories()).includes('Queue'));

    await library.deleteCategory('Queue');
    assert.equal((await library.getVideo('dQw4w9WgXcQ')).category, 'Saved');
    assert.equal((await library.listCategories()).includes('Queue'), false);
  });

  it('protects the default Saved category', async function () {
    await assert.rejects(function () {
      return library.deleteCategory('Saved');
    });
    await assert.rejects(function () {
      return library.renameCategory('Saved', 'Archive');
    });
  });

  it('seeds Music once and still lets the user delete it', async function () {
    assert.ok((await library.listCategories()).includes('Music'));
    await library.deleteCategory('Music');
    assert.equal((await library.listCategories()).includes('Music'), false);
  });
});
