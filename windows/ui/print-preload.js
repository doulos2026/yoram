const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('printer', {
  on: f => ipcRenderer.on('print:data', (_e, d) => f(d)),
  go: () => ipcRenderer.invoke('print:go'), pdf: () => ipcRenderer.invoke('print:pdf')
});
