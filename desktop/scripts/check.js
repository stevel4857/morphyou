'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const repo = path.resolve(root, '..');

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd: cwd, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status || 1);
}

const required = [
  'main.js',
  'preload.js',
  'paths.js',
  'lib/storage.js',
  'lib/navigation.js',
  'lib/inject.js'
];
required.forEach(function (file) {
  if (!fs.existsSync(path.join(root, file))) {
    throw new Error('Missing desktop file ' + file);
  }
});

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
if (pkg.build.appId !== 'com.steveknowsweb.morphyou') {
  throw new Error('Desktop appId must stay distinct from MorphX');
}
if (pkg.productName !== 'MorphYou') {
  throw new Error('Desktop productName must be MorphYou');
}

run(process.execPath, ['--test', 'tests/*.test.js'], repo);
run(process.execPath, ['--test', 'desktop/lib/*.test.js'], repo);
console.log('Desktop checks passed');
