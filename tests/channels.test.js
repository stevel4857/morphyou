'use strict';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const Channels = require('../src/lib/channels.js');

const RSS = `<?xml version="1.0"?>
<feed>
  <title>Google for Developers</title>
  <yt:channelId>UC_x5XG1OV2P6uZZ5FSM9Ttw</yt:channelId>
  <author><name>Google for Developers</name></author>
  <entry>
    <id>yt:video:bbbbbbbbbbb</id>
    <yt:videoId>bbbbbbbbbbb</yt:videoId>
    <title>Older upload</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=bbbbbbbbbbb"/>
    <published>2026-12-01T00:00:00+00:00</published>
    <media:thumbnail url="https://i.ytimg.com/vi/bbbbbbbbbbb/hqdefault.jpg"/>
    <name>Google for Developers</name>
  </entry>
  <entry>
    <id>yt:video:aaaaaaaaaaa</id>
    <yt:videoId>aaaaaaaaaaa</yt:videoId>
    <title>Newer upload</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=aaaaaaaaaaa"/>
    <published>2026-12-20T00:00:00+00:00</published>
    <media:thumbnail url="https://i.ytimg.com/vi/aaaaaaaaaaa/hqdefault.jpg"/>
    <name>Google for Developers</name>
  </entry>
  <entry>
    <id>yt:video:ccccccccccc</id>
    <yt:videoId>ccccccccccc</yt:videoId>
    <title>A short</title>
    <link rel="alternate" href="https://www.youtube.com/shorts/ccccccccccc"/>
    <published>2026-12-21T00:00:00+00:00</published>
  </entry>
</feed>`;

describe('my channels helpers', function () {
  let store;

  beforeEach(function () {
    store = Channels.createChannelStore(Channels.createMemoryStorage());
  });

  it('extracts channel ids and handles', function () {
    assert.equal(Channels.extractChannelId('https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw'), 'UC_x5XG1OV2P6uZZ5FSM9Ttw');
    assert.equal(Channels.extractHandle('https://www.youtube.com/@GoogleDevelopers'), 'GoogleDevelopers');
    assert.equal(Channels.rssUrl('UC_x5XG1OV2P6uZZ5FSM9Ttw'), 'https://www.youtube.com/feeds/videos.xml?channel_id=UC_x5XG1OV2P6uZZ5FSM9Ttw');
  });

  it('parses RSS uploads chronologically and drops Shorts', function () {
    const parsed = Channels.parseChannelRss(RSS);
    assert.equal(parsed.videos.length, 2);
    assert.equal(parsed.videos[0].id, 'aaaaaaaaaaa');
    assert.equal(parsed.videos[1].id, 'bbbbbbbbbbb');
  });

  it('adds and removes channels', async function () {
    await store.add({
      id: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
      title: 'Google for Developers',
      url: 'https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw'
    });
    assert.equal((await store.list()).length, 1);
    assert.equal(await store.has({ id: 'UC_x5XG1OV2P6uZZ5FSM9Ttw' }), true);
    await store.remove({ id: 'UC_x5XG1OV2P6uZZ5FSM9Ttw' });
    assert.equal((await store.list()).length, 0);
  });

  it('merges channel lists newest first', function () {
    const merged = Channels.mergeChronological([
      [{ id: 'a', publishedAt: 10 }],
      [{ id: 'b', publishedAt: 30 }, { id: 'a', publishedAt: 10 }]
    ]);
    assert.deepEqual(merged.map((item) => item.id), ['b', 'a']);
  });
});
