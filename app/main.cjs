const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  Menu,
  session,
} = require("electron");
const fs = require("node:fs"),
  path = require("node:path");
const { merge, equal } = require("./shared.cjs");
let snapshot,
  incoming,
  pendingDoc,
  profile,
  revision,
  pendingRevision,
  win,
  current,
  pending,
  dirty = false;
const digest = (data) =>
  require("crypto").createHash("sha256").update(data).digest("hex");
function write(file, data) {
  const temp = file + ".tmp";
  fs.writeFileSync(temp, data);
  if (fs.existsSync(file)) fs.copyFileSync(file, file + ".bak");
  fs.renameSync(temp, file);
}
app.whenReady().then(() => {
  let rgbProfile;
  const sessions = new Map();
  let lastAuto = 0;
  ipcMain.handle("switchTab", (_, old, next, drop) => {
    if (!drop)
      sessions.set(old, { current, revision, snapshot, dirty, lastAuto });
    const state = sessions.get(next) || {};
    sessions.delete(next);
    current = state.current;
    revision = state.revision;
    snapshot = state.snapshot;
    dirty = !!state.dirty;
    lastAuto = state.lastAuto || 0;
    pending = null;
    pendingDoc = null;
    incoming = null;
  });
  const recovery = path.join(app.getPath("userData"), "Recovery.newspaper");
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler(
    (wc, permission, callback, details) =>
      callback(
        permission === "local-fonts" ||
          (permission === "media" &&
            wc === win?.webContents &&
            details.mediaTypes?.length === 1 &&
            details.mediaTypes[0] === "audio" &&
            wc.getURL().startsWith("file:")),
      ),
  );
  win = new BrowserWindow({
    width: 1500,
    height: 980,
    minWidth: 1080,
    minHeight: 720,
    backgroundColor: "#e1e5eb",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  require("./mayek.cjs")(win);
  const checkpoint = require("./archive.cjs")(
    app.getPath("userData"),
    ipcMain,
    dialog,
    win,
  );
  ipcMain.handle("rgbProfile", async (_, reset) => {
    if (reset) rgbProfile = undefined;
    else {
      const r = await dialog.showOpenDialog(win, {
        filters: [{ name: "RGB input profile", extensions: ["icc", "icm"] }],
      });
      if (r.filePaths[0]) {
        const buf = fs.readFileSync(r.filePaths[0]);
        if (
          buf.toString("ascii", 16, 20) !== "RGB " ||
          buf.toString("ascii", 36, 40) !== "acsp"
        )
          throw Error("Choose an RGB profile.");
        rgbProfile = r.filePaths[0];
      }
    }
    return rgbProfile ? path.basename(rgbProfile) : "Default RGB";
  });
  require("./io.cjs").register({ app, ipcMain, dialog }, win);
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  function discard() {
    return (
      !dirty ||
      dialog.showMessageBoxSync(win, {
        message: "Leave this issue without saving your changes?",
        buttons: ["Keep editing", "Discard"],
        cancelId: 0,
      }) === 1
    );
  }
  win.on("close", (e) => {
    if (!dirty && ![...sessions.values()].some((s) => s.dirty)) return;
    if (
      dialog.showMessageBoxSync(win, {
        message: "Close all tabs and discard unsaved changes?",
        buttons: ["Keep editing", "Discard"],
        cancelId: 0,
      }) !== 1
    )
      e.preventDefault();
  });
  ipcMain.handle("discard", discard);
  ipcMain.handle("dirty", (_, value) => {
    dirty = value;
  });
  ipcMain.handle("autosave", (_, data) => {
    write(recovery, data);
    if (Date.now() - lastAuto >= 60000) {
      checkpoint(data);
      lastAuto = Date.now();
    }
  });
  ipcMain.handle("recover", () => {
    for (const f of [recovery, recovery + ".bak"])
      try {
        return JSON.parse(fs.readFileSync(f, "utf8"));
      } catch {}
  });
  const filters = [{ name: "Folio Press issue", extensions: ["newspaper"] }];
  ipcMain.handle("open", async () => {
    const {
      filePaths: [file],
    } = await dialog.showOpenDialog(win, {
      filters: [...filters, { name: "Backup", extensions: ["bak"] }],
    });
    if (file) {
      const input = fs.readFileSync(file, "utf8");
      pendingRevision = digest(input);
      const doc = JSON.parse(input);
      pendingDoc = doc;
      pending = file.endsWith(".newspaper") ? file : null;
      return doc;
    }
  });
  ipcMain.handle("accept", () => {
    snapshot = pendingDoc;
    incoming = null;
    current = pending;
    revision = pendingRevision;
  });
  let room, queued;
  ipcMain.handle("team", async (_, url, token) => {
    if (!url) {
      room?.close();
      room = null;
      return;
    }
    const next = require("./newsroom.cjs").client(url, token, () => {
      if (!win.isDestroyed()) win.webContents.send("revision");
    });
    const result = await next.open();
    const offline = path.join(
      app.getPath("userData"),
      "pending-" + digest(new URL(url).origin + " " + digest(token)) + ".json",
    );
    if (fs.existsSync(offline) && result.role !== "reader") {
      try {
        const { base, local } = JSON.parse(fs.readFileSync(offline, "utf8"));
        if (
          base.pages[0].id === result.doc.pages[0].id &&
          dialog.showMessageBoxSync(win, {
            type: "question",
            message:
              "Merge queued edits for " + base.title + " and resume sharing?",
            buttons: ["Keep server copy", "Merge and sync"],
            defaultId: 0,
            cancelId: 0,
          }) === 1
        ) {
          result.doc = merge(base, local, result.doc);
          result.resumed = true;
        } else checkpoint(JSON.stringify(local), "Offline copy");
        fs.renameSync(offline, offline + ".previous");
      } catch (e) {
        next.close();
        throw e;
      }
    }
    queued = offline;
    room?.close();
    room = next;
    return result;
  });
  ipcMain.handle(
    "matches",
    (_, pattern, text) =>
      new Promise((resolve, reject) => {
        if (
          typeof pattern !== "string" ||
          pattern.length > 500 ||
          typeof text !== "string" ||
          text.length > 500000
        )
          throw Error("Shorten the pattern or story");
        const w = new (require("node:worker_threads").Worker)(
          path.join(__dirname, "matches.cjs"),
          { workerData: { pattern, text } },
        );
        const timer = setTimeout(() => {
          w.terminate();
          reject(Error("Pattern took too long"));
        }, 1800);
        w.once("message", (r) => {
          clearTimeout(timer);
          if (r.error) reject(Error(r.error));
          else resolve(r.found);
        });
        w.once("error", (e) => {
          clearTimeout(timer);
          reject(e);
        });
      }),
  );
  ipcMain.handle("moveDisplay", () => {
    const { screen } = require("electron"),
      all = screen.getAllDisplays();
    if (all.length < 2) return false;
    const i = all.findIndex(
      (d) => d.id === screen.getDisplayMatching(win.getBounds()).id,
    );
    win.unmaximize();
    win.setBounds(all[(i + 1) % all.length].workArea);
    return true;
  });
  ipcMain.handle("teamSync", async (_, data) => {
    const current = room,
      target = queued;
    try {
      const result = await current.sync(data);
      if (
        current === room &&
        !result.busy &&
        !result.doc &&
        fs.existsSync(target)
      )
        fs.unlinkSync(target);
      return result;
    } catch (e) {
      if (
        room === current &&
        /fetch failed|timeout|network|aborted/i.test(String(e))
      ) {
        const local = JSON.parse(data),
          base = current.base();
        if (!equal(base, local)) {
          fs.writeFileSync(target + ".tmp", JSON.stringify({ base, local }), {
            mode: 0o600,
          });
          fs.renameSync(target + ".tmp", target);
        } else if (fs.existsSync(target)) fs.unlinkSync(target);
      }
      throw e;
    }
  });
  ipcMain.handle("teamAck", (_, hash) => room.ack(hash));
  ipcMain.handle("sync", (_, data) => {
    if (!current || !snapshot) throw Error("Save the issue before sharing.");
    const lock = current + ".folio-lock";
    let fd;
    try {
      fd = fs.openSync(lock, "wx");
    } catch (e) {
      if (e.code === "EEXIST") return { busy: true };
      throw e;
    }
    try {
      const raw = fs.readFileSync(current, "utf8"),
        remote = JSON.parse(raw),
        local = JSON.parse(data);
      const merged = merge(snapshot, local, remote);
      const output = equal(merged, remote) ? raw : JSON.stringify(merged);
      if (output !== raw) write(current, output);
      const hash = digest(output);
      if (equal(merged, local)) {
        snapshot = merged;
        revision = hash;
        return {};
      }
      incoming = { hash, merged };
      return { hash, doc: merged };
    } finally {
      fs.closeSync(fd);
      fs.unlinkSync(lock);
    }
  });
  ipcMain.handle("ack", (_, hash) => {
    if (incoming?.hash !== hash) throw Error("Issue changed during sync");
    snapshot = incoming.merged;
    revision = hash;
    incoming = null;
  });
  ipcMain.handle("save", async (_, data, as, name) => {
    const file =
      (!as && current) ||
      (
        await dialog.showSaveDialog(win, {
          filters,
          defaultPath: name + ".newspaper",
        })
      ).filePath;
    if (file) {
      const lock = file + ".folio-lock";
      let fd;
      try {
        fd = fs.openSync(lock, "wx");
      } catch {
        throw Error("Issue busy or read-only. Retry or use Save As.");
      }
      try {
        if (
          file === current &&
          (!fs.existsSync(file) || digest(fs.readFileSync(file)) !== revision)
        )
          throw Error(
            "Another editor changed this issue. Save your work under a new name and reopen the latest shared file.",
          );
        if (file === current) checkpoint(fs.readFileSync(current, "utf8"));
        write(file, data);
        revision = digest(data);
      } finally {
        fs.closeSync(fd);
        fs.unlinkSync(lock);
      }
      snapshot = JSON.parse(data);
      incoming = null;
      current = file;
      return true;
    }
  });
  ipcMain.handle("profile", async (_, reset) => {
    if (reset) profile = undefined;
    else {
      const r = await dialog.showOpenDialog(win, {
        filters: [{ name: "CMYK output profile", extensions: ["icc", "icm"] }],
      });
      if (r.filePaths[0]) {
        require("./check7.cjs").icc(r.filePaths[0]);
        profile = r.filePaths[0];
      }
    }
    return profile ? path.basename(profile) : "FOGRA39 coated";
  });
  ipcMain.handle("pressRecord", async (_, pick) => {
    const { icc, hash } = require("./check7.cjs");
    const record = {
      icc: icc(profile || path.join(__dirname, "FOGRA39L_coated.icc")),
    };
    if (!pick) return record;
    const get = async (title, extensions) =>
      (
        await dialog.showOpenDialog(win, {
          title,
          filters: [{ name: title, extensions }],
        })
      ).filePaths[0];
    const pdf = await get("Select the exported PDF", ["pdf"]);
    if (!pdf) return null;
    const bytes = await fs.promises.readFile(pdf);
    const report = await get("Select the independent preflight report", [
      "pdf",
      "xml",
      "json",
      "txt",
      "html",
    ]);
    if (!report) return null;
    if (report === pdf) throw Error("Select a separate validator report");
    const proof = await fs.promises.readFile(report);
    if (path.extname(report).toLowerCase() === ".json") {
      const json = JSON.parse(proof.toString("utf8").replace(/^\uFEFF/, ""));
      if (json.sha256 && json.sha256.toLowerCase() !== hash(bytes))
        throw Error("Report is for a different PDF.");
      if (json.scope?.startsWith("Structural checks only")) {
        if (!Array.isArray(json.findings) || json.findings.length)
          throw Error("Resolve structural findings before recording a proof.");
        if (!json.icc?.includes(record.icc.sha256))
          throw Error("Select the ICC profile embedded in this PDF.");
      }
    }
    if (!proof.length || hash(proof) === hash(bytes))
      throw Error("Invalid report");
    return {
      ...record,
      pdf: path.basename(pdf),
      pdfHash: hash(bytes),
      report: path.basename(report),
      reportHash: hash(proof),
      internal: await require("./press.cjs").inspect(bytes),
    };
  });
  ipcMain.handle("headlines", async (_, article, model, task) => {
    const reply = await fetch("http://127.0.0.1:11434/api/generate", {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(90000),
      body: JSON.stringify({
        model,
        stream: false,
        prompt:
          task === "design"
            ? "Choose an appropriate high contrast dark brand colour and a short headline from the supplied advertising copy. Use only an exact substring of the copy, max 70 characters. Return JSON only with headline and accent (six digit hex with #). Copy: " +
              String(article).slice(0, 3000)
            : task === "order"
              ? "Order these numbered stories by news importance, breaking news first. Return a JSON array only of all integer IDs in priority order. Stories: " +
                String(article).slice(0, 16000)
              : "Write three short factual newspaper headlines in the same language as the following article. One per line. No commentary. Do not invent facts. Article:\n" +
                String(article).slice(0, 8000),
      }),
    });
    if (!reply.ok)
      throw Error("Check the locally installed Ollama model name.");
    return (await reply.json()).response;
  });
  ipcMain.handle("pdf", async (_, name, mode, options = {}) => {
    const preview = mode === "plates" || mode === "soft";
    const raster = ["ctp", "tiff"].includes(mode),
      social = mode === "social";
    delete options.destination;
    if (raster) {
      const pick = await dialog.showOpenDialog(win, {
        title: "Create a new raster folder",
        properties: ["openDirectory"],
      });
      if (!pick.filePaths[0]) return false;
      options.destination = pick.filePaths[0];
    }
    if (
      !["rgb", "press", "x4", "x1"].includes(mode) &&
      !preview &&
      !raster &&
      !social
    )
      throw Error("Unknown print mode");
    const { filePath } =
      preview || raster
        ? { filePath: true }
        : await dialog.showSaveDialog(win, {
            defaultPath: name + (social ? ".png" : ".pdf"),
            filters: social
              ? [{ name: "Social proof", extensions: ["png"] }]
              : [{ name: "Adobe PDF", extensions: ["pdf"] }],
          });
    if (!filePath) return false;
    const bytes = await win.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      pageSize: { width: 15, height: 20 },
      margins: { top: 0, left: 0, right: 0, bottom: 0 },
    });
    const output =
      mode === "rgb"
        ? await require("./press.cjs").impose(bytes, options)
        : await require("./press.cjs").press(bytes, profile, preview, {
            ...options,
            rgbProfile,
            soft: mode === "soft",
            social,
            composite: mode === "tiff",
            x1: mode === "x1",
            x4: mode === "x4",
          });
    if (preview || raster) return output;
    fs.writeFileSync(filePath, output);
    return true;
  });
  win.loadFile(path.join(__dirname, "index.html"));
});
app.on("window-all-closed", () => app.quit());
