const fs = require('fs');
const path = require('path');
const { shouldInjectContent } = require('./navigation');

const SCRIPT_FILES = [
  'src/lib/chrome-shim.js',
  'src/content/early.js',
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
  'src/content/content.js'
];

const CSS_FILES = [
  'src/content/early.css',
  'src/content/morphyou.css'
];

function readExtensionFile(extensionRoot, rel) {
  return fs.readFileSync(path.join(extensionRoot, rel), 'utf8');
}

async function injectMorphYou(webContents, extensionRoot) {
  if (!webContents || webContents.isDestroyed()) return 'skip';
  const url = webContents.getURL() || '';
  if (!shouldInjectContent(url)) return 'skip';
  try {
    const already = await webContents.executeJavaScript('Boolean(window.__morphyouContentLoaded)', true);
    if (already) return 'already';
  } catch (err) {
    // Continue and inject; a fresh document will not have the flag yet.
  }
  for (const file of CSS_FILES) {
    await webContents.insertCSS(readExtensionFile(extensionRoot, file));
  }
  const bundle = SCRIPT_FILES.map(function (file) {
    return readExtensionFile(extensionRoot, file);
  }).join('\n');
  await webContents.executeJavaScript(bundle, true);
  return 'injected';
}

module.exports = {
  SCRIPT_FILES,
  CSS_FILES,
  injectMorphYou
};
