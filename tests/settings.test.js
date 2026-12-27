'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Settings = require('../src/lib/settings.js');

describe('MorphYou settings', function () {
  it('defaults to enabled MorphYou with comments hidden', async function () {
    const store = Settings.createMemorySettings();
    const value = await store.get();
    assert.equal(value.enabled, true);
    assert.equal(value.originalYouTube, false);
    assert.equal(value.commentsVisible, false);
    assert.equal(value.deClickbait, false);
    assert.equal(Settings.isMorphYouActive(value), true);
  });

  it('treats Original YouTube or disable as inactive', async function () {
    const store = Settings.createMemorySettings();
    await store.set({ originalYouTube: true });
    assert.equal(Settings.isMorphYouActive(await store.get()), false);
    await store.set({ originalYouTube: false, enabled: false });
    assert.equal(Settings.isMorphYouActive(await store.get()), false);
  });
});
