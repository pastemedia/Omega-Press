const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld(
  "desktop",
  Object.fromEntries(
    [
      "save",
      "open",
      "accept",
      "recover",
      "autosave",
      "pdf",
      "profile",
      "headlines",
      "dirty",
      "discard",
    ].map((name) => [name, (...args) => ipcRenderer.invoke(name, ...args)]),
  ),
);
