const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('limbless', {
  quit: () => ipcRenderer.send('quit'),
  setRes: (w, h) => ipcRenderer.send('res', w, h),
  checkUpdate: () => ipcRenderer.invoke('update:check')
});
