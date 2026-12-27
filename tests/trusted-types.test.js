'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function electronBinary() {
  const dist = path.join(__dirname, '..', 'desktop', 'node_modules', 'electron', 'dist');
  const candidates = [];
  if (process.platform === 'win32') {
    candidates.push(path.join(dist, 'electron.exe'));
  } else if (process.platform === 'darwin') {
    candidates.push(path.join(dist, 'Electron.app', 'Contents', 'MacOS', 'Electron'));
  } else {
    candidates.push(path.join(dist, 'electron'));
  }
  candidates.push(path.join(__dirname, '..', 'desktop', 'node_modules', '.bin', process.platform === 'win32' ? 'electron.cmd' : 'electron'));
  return candidates.find(function (file) { return fs.existsSync(file); }) || null;
}

function commandExists(name) {
  const result = spawnSync(process.platform === 'win32' ? 'where' : 'which', [name], { encoding: 'utf8' });
  return result.status === 0;
}

describe('Trusted Types enforcement', function () {
  it('renders MorphYou markup when the document requires TrustedHTML', function (t) {
    const electron = electronBinary();
    if (!electron) {
      t.skip('Electron is not installed');
      return;
    }

    const runner = path.join(__dirname, 'trusted-types-runner.js');
    const electronArgs = [runner, '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'];
    let command = electron;
    let args = electronArgs;
    if (process.platform === 'linux' && !process.env.DISPLAY && commandExists('xvfb-run')) {
      command = 'xvfb-run';
      args = ['-a', electron].concat(electronArgs);
    }

    const result = spawnSync(command, args, {
      encoding: 'utf8',
      timeout: 30000,
      killSignal: 'SIGKILL',
      env: Object.assign({}, process.env, { ELECTRON_DISABLE_SANDBOX: '1' })
    });
    assert.equal(result.error, undefined, result.error && result.error.message);
    assert.equal(result.status, 0, (result.stderr || '') + (result.stdout || ''));
    assert.match(String(result.stdout || ''), /trusted-types-ok/);
  });
});
