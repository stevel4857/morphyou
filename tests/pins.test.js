'use strict';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const Pins = require('../src/lib/pins.js');
const Filters = require('../src/lib/filters.js');

describe('pinned search pills', function () {
  let pins;

  beforeEach(function () {
    pins = Pins.createPins(Pins.createMemoryStorage({ seeded: true, pins: [] }), { seed: false });
  });

  it('seeds the three starter pills on first install', async function () {
    const fresh = Pins.createPins(Pins.createMemoryStorage());
    const list = await fresh.list();
    assert.deepEqual(list.map((pin) => pin.label), ['AI Movies', 'AI Long-Form', 'Music']);
    assert.equal(list[0].query, 'AI movies OR AI short film');
    assert.equal(list[1].minDurationFilter, '20plus');
    assert.equal(list[2].query, 'music');
  });

  it('adds, edits, lists, and removes structured pins', async function () {
    const created = await pins.add({
      label: 'Focus',
      query: 'calm piano',
      minDurationFilter: '5to20'
    });
    assert.equal(created.label, 'Focus');
    assert.equal((await pins.list()).length, 1);
    const updated = await pins.update(created.id, { label: 'Deep Focus', minDurationFilter: '20plus' });
    assert.equal(updated.label, 'Deep Focus');
    assert.equal(updated.minDurationFilter, '20plus');
    assert.equal(await pins.remove(created.id), true);
    assert.deepEqual(await pins.list(), []);
  });

  it('migrates legacy string pins and maps 20plus onto the results filter', async function () {
    const migrated = Pins.createPins(Pins.createMemoryStorage({ pins: ['lofi'] }), { seed: false });
    const list = await migrated.list();
    assert.equal(list[0].query, 'lofi');
    assert.equal(list[0].label, 'lofi');
    assert.equal(Pins.normalizeLengthFilter('over20'), '20plus');
    assert.equal(Pins.toUiLengthFilter('20plus'), 'over20');
    assert.equal(Filters.normalizeLengthFilter('20plus'), 'over20');
  });

  it('toggles a pin by query', async function () {
    const first = await pins.toggle('lofi');
    assert.equal(first.pinned, true);
    assert.equal(first.pin.query, 'lofi');
    const second = await pins.toggle('lofi');
    assert.equal(second.pinned, false);
    assert.deepEqual(await pins.list(), []);
  });
});
