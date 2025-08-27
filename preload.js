const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
    getPythonPort: () => ipcRenderer.invoke('get-python-port'),
    showError: (title, content) => ipcRenderer.invoke('show-error-dialog', title, content),
    showInfo: (title, content) => ipcRenderer.invoke('show-info-dialog', title, content)
});