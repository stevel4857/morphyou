'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

describe('Trusted Types safe HTML rendering', function () {
  it('does not assign innerHTML in the MorphYou content script', function () {
    const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'content', 'content.js'), 'utf8');
    assert.equal(/\.innerHTML\s*=/.test(source), false);
    assert.match(source, /Html\.setHtml\(/);
  });
});
