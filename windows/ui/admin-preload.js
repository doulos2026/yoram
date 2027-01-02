const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('admin', {
  call: (name, ...args) => ipcRenderer.invoke('admin:call', name, args),
  onMode: f => ipcRenderer.on('admin:mode', (_e, m) => f(m))
});
