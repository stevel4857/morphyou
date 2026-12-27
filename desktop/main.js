const {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  nativeTheme,
  session,
  shell
} = require('electron');
const fs = require('fs');
const path = require('path');

const { MorphYouStore } = require('./lib/storage');
const { injectMorphYou } = require('./lib/inject');
const {
  HOME_URL,
  SIGN_IN_URL,
  decideNavigation,
  decideWindowOpen,
  shouldInjectContent,
  canUseStorage,
  isSafeExternalUrl
} = require('./lib/navigation');
const { getExtensionRoot, getWindowIcon } = require('./paths');

const APP_TITLE = 'MorphYou';
const BACKGROUND = '#0f0f0f';

app.setName(APP_TITLE);
nativeTheme.themeSource = 'dark';
app.setPath('userData', path.join(app.getPath('appData'), 'morphyou'));

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  boot();
}

let mainWindow = null;
let store = null;
let extensionRoot = '';

function boot() {
  app.on('second-instance', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.on('web-contents-created', (_event, contents) => {
    attachGuards(contents);
    scheduleInject(contents);
  });

  app.whenReady().then(start).catch((err) => {
    console.error(err);
    app.exit(1);
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow().loadURL(HOME_URL);
  });
}

function useChromeUserAgent(ses) {
  const ua = ses.getUserAgent()
    .replace(/\sElectron\/\S+/g, '')
    .replace(/\smorphyou\/\S+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  ses.setUserAgent(ua);
  app.userAgentFallback = ua;
}

function webPreferences() {
  return {
    preload: path.join(__dirname, 'preload.js'),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    spellcheck: false,
    backgroundThrottling: false
  };
}

async function start() {
  extensionRoot = getExtensionRoot(app.isPackaged);
  store = new MorphYouStore(path.join(app.getPath('userData'), 'morphyou-storage.json'));

  ipcMain.handle('morphyou-storage-get', (event, keys) => {
    assertYouTubeSender(event);
    return store.get(keys);
  });
  ipcMain.handle('morphyou-storage-set', (event, items) => {
    assertYouTubeSender(event);
    const changes = store.set(items);
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed() && win.webContents !== event.sender) {
        win.webContents.send('morphyou-storage-changed', changes);
      }
    }
    return true;
  });
  ipcMain.handle('morphyou-sign-in', (event) => {
    assertYouTubeSender(event);
    const win = ensureMain();
    win.loadURL(SIGN_IN_URL);
    return true;
  });

  useChromeUserAgent(session.defaultSession);
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => {
    const allow = new Set(['fullscreen', 'pointerLock', 'media', 'clipboard-read', 'clipboard-sanitized-write']);
    callback(allow.has(permission));
  });

  app.setAboutPanelOptions({
    applicationName: APP_TITLE,
    applicationVersion: app.getVersion(),
    copyright: 'MIT © 2026 Steve Luiting',
    credits: 'Search-first YouTube. Saved locally. No analytics.'
  });

  const win = createMainWindow();
  try {
    await win.loadURL(HOME_URL);
  } catch (err) {
    // YouTube often aborts the first navigation while applying theme redirects.
    if (!err || err.code !== 'ERR_ABORTED') throw err;
  }
}

const guarded = new WeakSet();

function senderUrl(event) {
  try {
    if (event.senderFrame && event.senderFrame.url) return event.senderFrame.url;
  } catch (err) {
    // Fall through to the webContents URL.
  }
  try {
    return event.sender.getURL() || '';
  } catch (err) {
    return '';
  }
}

function assertYouTubeSender(event) {
  if (!canUseStorage(senderUrl(event))) {
    throw new Error('MorphYou storage is only available on YouTube pages');
  }
}

function attachGuards(contents) {
  if (!contents || contents.isDestroyed() || guarded.has(contents)) return;
  guarded.add(contents);
  const onNavigate = (event, url) => {
    const decision = decideNavigation(url);
    if (decision === 'allow') return;
    event.preventDefault();
    if (decision === 'external') openExternal(url);
  };
  contents.on('will-navigate', onNavigate);
  contents.on('will-redirect', onNavigate);
  contents.setWindowOpenHandler(({ url }) => {
    const decision = decideWindowOpen(url || 'about:blank');
    if (decision === 'external') {
      openExternal(url);
      return { action: 'deny' };
    }
    if (decision === 'deny') return { action: 'deny' };
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        width: decision === 'auth-popup' ? 480 : 1100,
        height: decision === 'auth-popup' ? 720 : 800,
        autoHideMenuBar: true,
        backgroundColor: BACKGROUND,
        webPreferences: webPreferences()
      }
    };
  });
}

const injected = new WeakSet();

function scheduleInject(contents) {
  if (!contents || contents.isDestroyed() || injected.has(contents)) return;
  injected.add(contents);
  const run = () => {
    if (!contents || contents.isDestroyed()) return;
    const url = contents.getURL() || '';
    if (!shouldInjectContent(url)) return;
    injectMorphYou(contents, extensionRoot).catch((err) => {
      console.error('MorphYou inject failed:', err && err.message ? err.message : err);
    });
  };
  contents.on('dom-ready', run);
  contents.on('did-navigate', run);
  contents.on('did-navigate-in-page', run);
  contents.on('did-finish-load', run);
}

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 390,
    minHeight: 640,
    title: APP_TITLE,
    backgroundColor: BACKGROUND,
    show: false,
    autoHideMenuBar: false,
    icon: getWindowIcon(app.isPackaged),
    webPreferences: webPreferences()
  });
  mainWindow = win;
  win.webContents.on('did-finish-load', () => {
    win.webContents.insertCSS('html, body { background-color: #0f0f0f; }').catch(() => {});
  });
  win.on('page-title-updated', (event) => {
    event.preventDefault();
    win.setTitle(APP_TITLE);
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });
  win.on('enter-full-screen', () => {
    win.webContents.executeJavaScript('document.documentElement.classList.add("morphyou-fullscreen")').catch(() => {});
  });
  win.on('leave-full-screen', () => {
    win.webContents.executeJavaScript('document.documentElement.classList.remove("morphyou-fullscreen")').catch(() => {});
  });
  return win;
}

function ensureMain() {
  if (!mainWindow || mainWindow.isDestroyed()) return createMainWindow();
  return mainWindow;
}

function openExternal(url) {
  try {
    const parsed = new URL(url);
    if (!isSafeExternalUrl(parsed.href)) return;
    shell.openExternal(parsed.href);
  } catch (err) {
    console.error('MorphYou could not open external link:', err && err.message ? err.message : err);
  }
}
