const { contextBridge, ipcRenderer } = require('electron');

function pageIsYouTube() {
  try {
    const host = String(location.hostname || '').toLowerCase();
    return host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be';
  } catch (err) {
    return false;
  }
}

contextBridge.exposeInMainWorld('morphyouApp', {
  platform: 'desktop'
});

if (pageIsYouTube()) {
  contextBridge.exposeInMainWorld('morphyouDesktop', {
    storageGet: (keys) => ipcRenderer.invoke('morphyou-storage-get', keys),
    storageSet: (items) => ipcRenderer.invoke('morphyou-storage-set', items),
    signIn: () => ipcRenderer.invoke('morphyou-sign-in'),
    platform: 'desktop'
  });
}
