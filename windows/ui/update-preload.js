const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('update', {
  go: () => ipcRenderer.invoke('update:go'),
  later: () => ipcRenderer.invoke('update:later'),
  on: f => ipcRenderer.on('update:state', (_e, m) => f(m))
});
