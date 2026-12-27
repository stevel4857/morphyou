'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Backup = require('../src/lib/backup.js');
const LibraryApi = require('../src/lib/library.js');
const PinsApi = require('../src/lib/pins.js');
const ChannelsApi = require('../src/lib/channels.js');

describe('MorphYou backup export and import', function () {
  it('round-trips library, pins, channels, and settings', function () {
    const backup = Backup.createBackup({
      library: {
        videos: [{ id: 'dQw4w9WgXcQ', title: 'Never Gonna Give You Up', category: 'Saved' }],
        categories: ['Saved', 'Music'],
        musicSeeded: true
      },
      pins: { seeded: true, pins: [{ id: 'pin-music', label: 'Music', query: 'music', durationFilter: 'all' }] },
      channels: { channels: [{ id: 'UC1234567890123456789012', title: 'Example' }] },
      settings: { enabled: true, originalYouTube: false, commentsVisible: false }
    }, Date.parse('2026-12-27T00:00:00Z'));

    const parsed = Backup.parseBackup(JSON.stringify(backup));
    assert.equal(parsed.format, 'morphyou-backup');
    assert.equal(Backup.summarize(parsed).videos, 1);
    assert.equal(Backup.summarize(parsed).pins, 1);
    assert.equal(Backup.summarize(parsed).channels, 1);
    assert.equal(parsed.settings.originalYouTube, false);
    assert.match(Backup.filename(Date.parse('2026-12-27T00:00:00Z')), /morphyou-backup-2026-12-27\.json/);
  });

  it('accepts a raw chrome.storage dump and rejects unrelated files', function () {
    const parsed = Backup.parseBackup({
      morphyouLibrary: { videos: [], categories: ['Saved'] },
      morphyouPins: { seeded: true, pins: [] }
    });
    assert.ok(parsed.library);
    assert.throws(function () {
      Backup.parseBackup({ hello: 'world' });
    });
  });

  it('replaces library, pins, and channels from a backup', async function () {
    const library = LibraryApi.createLibrary(LibraryApi.createMemoryStorage());
    const pins = PinsApi.createPins(PinsApi.createMemoryStorage());
    const channels = ChannelsApi.createChannelStore(ChannelsApi.createMemoryStorage());
    await library.saveVideo({ id: 'aaaaaaaaaaa', title: 'Old' });
    await library.replaceState({
      videos: [{ id: 'dQw4w9WgXcQ', title: 'Never Gonna Give You Up', category: 'Music' }],
      categories: ['Saved', 'Music'],
      musicSeeded: true
    });
    await pins.replaceState({ seeded: true, pins: [{ id: 'pin-ai-movies', label: 'AI Movies', query: 'AI movies', durationFilter: 'all' }] });
    await channels.replaceAll([{ id: 'UC1234567890123456789012', title: 'Example Channel' }]);
    assert.equal((await library.listVideos('All'))[0].id, 'dQw4w9WgXcQ');
    assert.equal((await pins.list())[0].label, 'AI Movies');
    assert.equal((await channels.list())[0].title, 'Example Channel');
  });
});
