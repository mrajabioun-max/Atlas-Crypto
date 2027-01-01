const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("api", {
  get: (...args) => ipcRenderer.invoke("market", ...args),
});
