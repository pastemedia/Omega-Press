const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld(
  "desktop",
  Object.fromEntries(
    [
      "mayek",
      "matches",
      "pressRecord",
      "moveDisplay",
      "rgbProfile",
      "salesLocation",
      "sales",
      "history",
      "checkpoint",
      "switchTab",
      "output",
      "importPage",
      "updateApp",
      "inspectPDF",
      "team",
      "teamSync",
      "teamAck",
      "save",
      "sync",
      "ack",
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

ipcRenderer.on("revision", () =>
  window.dispatchEvent(new Event("folio-revision")),
);

ipcRenderer.on("mayekProgress", (_, message) =>
  window.dispatchEvent(new CustomEvent("mayek-progress", { detail: message })),
);
