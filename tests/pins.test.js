'use strict';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const Pins = require('../src/lib/pins.js');

describe('pinned search pills', function () {
  let pins;

  beforeEach(function () {
    pins = Pins.createPins(Pins.createMemoryStorage());
  });

  it('adds, lists, and removes pins', async function () {
    await pins.add('  calm piano  ');
    await pins.add('focus music');
    assert.deepEqual(await pins.list(), ['focus music', 'calm piano']);
    assert.equal(await pins.has('Calm Piano'), true);
    assert.equal(await pins.remove('calm piano'), true);
    assert.deepEqual(await pins.list(), ['focus music']);
  });

  it('toggles a pin and ignores duplicates', async function () {
    const first = await pins.toggle('lofi');
    assert.equal(first.pinned, true);
    await pins.add('lofi');
    assert.deepEqual(await pins.list(), ['lofi']);
    const second = await pins.toggle('lofi');
    assert.equal(second.pinned, false);
    assert.deepEqual(await pins.list(), []);
  });
});
