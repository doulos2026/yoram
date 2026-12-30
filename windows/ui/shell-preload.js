const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('app', {
  do: (what, x, y) => ipcRenderer.send('shell:do', what, x, y),
  on: f => ipcRenderer.on('shell:state', (_e, s) => f(s))
});
