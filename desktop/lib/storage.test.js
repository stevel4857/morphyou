'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { MorphYouStore } = require('./storage');

describe('MorphYou desktop storage', function () {
  it('persists library keys to disk', function () {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'morphyou-store-')), 'store.json');
    const store = new MorphYouStore(file);
    store.set({ morphyouLibrary: { videos: [{ id: 'dQw4w9WgXcQ' }] } });
    const again = new MorphYouStore(file);
    assert.equal(again.get('morphyouLibrary').morphyouLibrary.videos[0].id, 'dQw4w9WgXcQ');
  });
});
