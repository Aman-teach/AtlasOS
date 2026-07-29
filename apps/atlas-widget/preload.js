const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  readState: () => ipcRenderer.invoke('read-state'),
  runCommand: (cmd) => ipcRenderer.invoke('run-command', cmd),
  closeApp: () => ipcRenderer.invoke('close-app')
});
