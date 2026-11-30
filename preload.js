// Trap Nation Desktop - Preload Bridge (Electron Context Isolation)
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    isDesktop: true,
    platform: process.platform,

    // PC Native Music Access & Auto-Scan
    getDefaultMusicFolder: () => ipcRenderer.invoke('music-get-default-path'),
    selectMusicFolder: () => ipcRenderer.invoke('music-select-folder'),
    scanMusicFolder: (folderPath) => ipcRenderer.invoke('music-scan-folder', folderPath),
    readMusicFile: (filePath) => ipcRenderer.invoke('music-read-file', filePath),
    getAudioCover: (filePath) => ipcRenderer.invoke('music-get-cover', filePath),
    getAudioMetadata: (filePath) => ipcRenderer.invoke('music-get-metadata', filePath),

    // Video Export Studio IPC
    saveVideoFile: (fileName, uint8Array) => ipcRenderer.invoke('video-save-file', { fileName, buffer: uint8Array }),
    showSaveVideoDialog: (defaultName) => ipcRenderer.invoke('video-save-dialog', defaultName),
    showItemInFolder: (filePath) => ipcRenderer.invoke('video-open-folder', filePath)
});
