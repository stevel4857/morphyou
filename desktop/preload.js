const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('morphyouDesktop', {
  storageGet: (keys) => ipcRenderer.invoke('morphyou-storage-get', keys),
  storageSet: (items) => ipcRenderer.invoke('morphyou-storage-set', items),
  signIn: () => ipcRenderer.invoke('morphyou-sign-in'),
  platform: 'desktop'
});

contextBridge.exposeInMainWorld('morphyouApp', {
  platform: 'desktop'
});
