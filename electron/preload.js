const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('dreamSearch', {
  request: (engine, query) => ipcRenderer.invoke('search-web', engine, query),
  read: url => ipcRenderer.invoke('read-web', url)
});
