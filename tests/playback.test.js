'use strict';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const Playback = require('../src/lib/playback.js');

describe('play all and sleep timer', function () {
  let playback;

  beforeEach(function () {
    playback = Playback.createPlayback(Playback.createMemoryStorage());
  });

  it('starts a queue and advances in order', async function () {
    const started = await playback.startQueue([
      { id: 'aaaaaaaaaaa', title: 'One' },
      { id: 'bbbbbbbbbbb', title: 'Two' }
    ], 'Focus');
    assert.equal(started.active, true);
    assert.equal(started.queue[0].id, 'aaaaaaaaaaa');
    const next = await playback.nextVideo('aaaaaaaaaaa');
    assert.equal(next.id, 'bbbbbbbbbbb');
    const done = await playback.nextVideo('bbbbbbbbbbb');
    assert.equal(done, null);
    assert.equal((await playback.getState()).active, false);
  });

  it('sets sleep timer deadlines', async function () {
    const now = 1_000_000;
    const state = await playback.setSleepMode('15', now);
    assert.equal(state.sleepMode, '15');
    assert.equal(state.sleepUntil, now + 15 * 60000);
    assert.equal(Playback.isSleepExpired(state, now + 15 * 60000), true);
    const end = await playback.setSleepMode('end', now);
    assert.equal(end.sleepUntil, null);
  });
});
