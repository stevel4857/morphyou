#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const FIREFOX_DIR = path.join(DIST, 'firefox');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
const VERSION = MANIFEST.version;
const CHROME_OUTFILE = path.join(DIST, 'morphyou-chrome-' + VERSION + '.zip');
const FIREFOX_ZIP = path.join(DIST, 'morphyou-firefox-' + VERSION + '.zip');
const FIREFOX_XPI = path.join(DIST, 'morphyou-firefox-' + VERSION + '.xpi');

const INCLUDE = [
  'manifest.json',
  'icons/icon.svg',
  'icons/logo.svg',
  'icons/logo-512.png',
  'icons/icon16.png',
  'icons/icon48.png',
  'icons/icon128.png',
  'src/background/background.js',
  'src/content/early.js',
  'src/content/early.css',
  'src/content/content.js',
  'src/content/morphyou.css',
  'src/lib/url.js',
  'src/lib/parse.js',
  'src/lib/library.js',
  'src/lib/settings.js',
  'src/lib/pins.js',
  'src/lib/filters.js',
  'src/lib/playback.js',
  'src/lib/channels.js',
  'src/lib/captions.js',
  'src/lib/clickbait.js',
  'src/lib/backup.js',
  'src/lib/html.js',
  'src/popup/popup.html',
  'src/popup/popup.css',
  'src/popup/popup.js'
];

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { dosTime: dosTime, dosDate: dosDate };
}

function u16(value) {
  const buf = Buffer.alloc(2);
  buf.writeUInt16LE(value, 0);
  return buf;
}

function u32(value) {
  const buf = Buffer.alloc(4);
  buf.writeUInt32LE(value >>> 0, 0);
  return buf;
}

function zipFiles(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  const stamp = dosDateTime(new Date());

  entries.forEach(function (entry) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = entry.data;
    const compressed = zlib.deflateRawSync(data);
    const crc = crc32(data);
    const local = Buffer.concat([
      Buffer.from('PK\u0003\u0004', 'binary'),
      u16(20),
      u16(0),
      u16(8),
      u16(stamp.dosTime),
      u16(stamp.dosDate),
      u32(crc),
      u32(compressed.length),
      u32(data.length),
      u16(name.length),
      u16(0),
      name,
      compressed
    ]);
    const central = Buffer.concat([
      Buffer.from('PK\u0001\u0002', 'binary'),
      u16(20),
      u16(20),
      u16(0),
      u16(8),
      u16(stamp.dosTime),
      u16(stamp.dosDate),
      u32(crc),
      u32(compressed.length),
      u32(data.length),
      u16(name.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      name
    ]);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  });

  const centralDir = Buffer.concat(centrals);
  const end = Buffer.concat([
    Buffer.from('PK\u0005\u0006', 'binary'),
    u16(0),
    u16(0),
    u16(entries.length),
    u16(entries.length),
    u32(centralDir.length),
    u32(offset),
    u16(0)
  ]);

  return Buffer.concat(locals.concat([centralDir, end]));
}

function firefoxManifest(chromeManifest) {
  const manifest = JSON.parse(JSON.stringify(chromeManifest));
  // Firefox MV3 uses an event-page background script. Chrome and Edge keep the service worker.
  manifest.background = { scripts: ['src/background/background.js'] };
  manifest.browser_specific_settings = {
    gecko: {
      id: 'morphyou@steveknowsweb.com',
      strict_min_version: '142.0',
      data_collection_permissions: { required: ['none'] }
    },
    gecko_android: {
      strict_min_version: '142.0'
    }
  };
  return manifest;
}

function assertPackageFiles() {
  INCLUDE.forEach(function (rel) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      throw new Error('Missing package file: ' + rel);
    }
  });
}

function chromeEntries() {
  return INCLUDE.map(function (rel) {
    return {
      name: rel.replace(/\\/g, '/'),
      data: fs.readFileSync(path.join(ROOT, rel))
    };
  });
}

function writeFirefoxPackage() {
  fs.rmSync(FIREFOX_DIR, { recursive: true, force: true });
  INCLUDE.forEach(function (rel) {
    if (rel === 'manifest.json') return;
    const dest = path.join(FIREFOX_DIR, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(ROOT, rel), dest);
  });
  fs.writeFileSync(
    path.join(FIREFOX_DIR, 'manifest.json'),
    JSON.stringify(firefoxManifest(MANIFEST), null, 2) + '\n'
  );
}

function firefoxEntries() {
  return INCLUDE.map(function (rel) {
    return {
      name: rel.replace(/\\/g, '/'),
      data: fs.readFileSync(path.join(FIREFOX_DIR, rel))
    };
  });
}

function main() {
  const iconScript = path.join(__dirname, 'generate-icons.js');
  require(iconScript);

  if (!/^\d+\.\d+\.\d+$/.test(VERSION || '')) {
    throw new Error('Refusing to package: manifest.json version is ' + VERSION);
  }

  assertPackageFiles();
  fs.mkdirSync(DIST, { recursive: true });

  fs.writeFileSync(CHROME_OUTFILE, zipFiles(chromeEntries()));
  console.log('Wrote ' + path.relative(ROOT, CHROME_OUTFILE));

  writeFirefoxPackage();
  const firefoxZip = zipFiles(firefoxEntries());
  fs.writeFileSync(FIREFOX_ZIP, firefoxZip);
  fs.writeFileSync(FIREFOX_XPI, firefoxZip);
  console.log('Wrote ' + path.relative(ROOT, FIREFOX_DIR) + '/');
  console.log('Wrote ' + path.relative(ROOT, FIREFOX_ZIP));
  console.log('Wrote ' + path.relative(ROOT, FIREFOX_XPI));
}

main();
