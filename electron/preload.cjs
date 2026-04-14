const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('performanseApi', {
  getSystemInfo: () => ipcRenderer.invoke('system:info'),
  getSystemCapabilities: () => ipcRenderer.invoke('system:capabilities'),
  getSystemProfile: () => ipcRenderer.invoke('system:profile'),
  getSystemMetrics: () => ipcRenderer.invoke('system:metrics'),
  getSystemHistory: () => ipcRenderer.invoke('system:history'),
  getNetworkSample: () => ipcRenderer.invoke('network:sample'),
  getLicenseStatus: () => ipcRenderer.invoke('license:status'),
  getLicenseConfig: () => ipcRenderer.invoke('license:config'),
  activateLicense: (licenseKey) =>
    ipcRenderer.invoke('license:activate', licenseKey),
  runCleanup: (mode) => ipcRenderer.invoke('cleanup:run', mode),
  analyzePlan: (plan) => ipcRenderer.invoke('plan:analyze', plan),
  applyPreset: (preset) => ipcRenderer.invoke('preset:apply', preset),
  applyPlan: (plan) => ipcRenderer.invoke('plan:apply', plan),
  getRestoreStatus: () => ipcRenderer.invoke('restore:status'),
  applyRestore: () => ipcRenderer.invoke('restore:apply'),
})
