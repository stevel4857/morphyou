'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

describe('Trusted Types enforcement', function () {
  it('renders MorphYou markup when the document requires TrustedHTML', function (t) {
    const electron = path.join(__dirname, '..', 'desktop', 'node_modules', '.bin', 'electron');
    if (!fs.existsSync(electron)) {
      t.skip('Electron is not installed');
      return;
    }
    const result = spawnSync(electron, [
      path.join(__dirname, 'trusted-types-runner.js'),
      '--no-sandbox',
      '--disable-gpu'
    ], {
      encoding: 'utf8',
      timeout: 20000,
      killSignal: 'SIGKILL',
      env: Object.assign({}, process.env, { ELECTRON_DISABLE_SANDBOX: '1' })
    });
    assert.equal(result.error, undefined, result.error && result.error.message);
    assert.equal(result.status, 0, (result.stderr || '') + (result.stdout || ''));
    assert.match(String(result.stdout || ''), /trusted-types-ok/);
  });
});
