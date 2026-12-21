// Only load pinned upstream releases inside a separate, network-isolated sandbox.
const { app, session, BrowserWindow, ipcMain, dialog } = require("electron");
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { pipeline } = require("node:stream/promises"),
  { createInflateRaw } = require("node:zlib");
const files = require("./voice-files.json");
const ai =
  "https://github.com/pastemedia/Manipuri-AI/releases/download/v0.3.0-beta.6/";
const packs = {
  script: [
    "Mayek.html",
    "7f545601d02564f9464df2d113e8da00c60b3caba96a1a348c5ada25937947ff",
    ai,
  ],
  model: [
    "model.bin",
    "5cfb3a343faab76905156b886b3644d2d40a808230d25a9152cc2c92e4fb3ac8",
    ai,
  ],
  voice: [
    "MayekVoice-AI-v0.5.0-Portable.zip",
    "ae192a7f7ba8de75386b371b6784787d12ffcd35f727fa9c56b7de21dc7a348a",
    "https://github.com/pastemedia/Mayek-Voice-AI/releases/download/v0.5.0/",
  ],
};
async function verify(file, expected) {
  const hash = crypto.createHash("sha256");
  for await (const buf of fs.createReadStream(file)) hash.update(buf);
  if (hash.digest("hex") !== expected)
    throw Error("Package checksum mismatch. Use the exact supported release.");
}
module.exports = function register(win) {
  const dir = path.join(app.getPath("userData"), "mayek65"),
    at = (n) => path.join(dir, n);
  fs.mkdirSync(dir, { recursive: true });
  const engineSession = session.fromPartition("folio-language");
  engineSession.setPermissionRequestHandler((_w, _p, answer) => answer(false));
  let hidden,
    available,
    markup = "",
    busy = false,
    controller,
    folder;
  const close = () => {
    if (hidden && !hidden.isDestroyed()) hidden.destroy();
    hidden = null;
  };
  win.on("closed", close);
  const status = () => ({
    script: fs.existsSync(at("Mayek.html")),
    model: fs.existsSync(at("model.bin")),
    voice: Object.keys(files).every((n) => fs.existsSync(at(n))),
  });
  const emit = (msg) => {
    if (!win.isDestroyed()) win.webContents.send("mayekProgress", msg);
  };
  async function install(k, local) {
    if (!Object.hasOwn(packs, k)) throw Error("Unknown pack");
    const [name, checksum, base] = packs[k];
    const tmp = fs.mkdtempSync(at("setup-"));
    try {
      const input = path.join(tmp, name);
      if (local) {
        const pick = await dialog.showOpenDialog(win, {
          title: "Choose " + name,
          properties: ["openFile"],
        });
        if (!pick.filePaths.length) return status();
        await fs.promises.copyFile(pick.filePaths[0], input);
      } else {
        const response = await fetch(base + name, {
          signal: controller.signal,
        });
        if (!response.ok)
          throw Error(
            "GitHub returned " +
              response.status +
              ". Import the official file instead.",
          );
        let total = 0,
          last = -1;
        await pipeline(
          response.body,
          async function* (chunks) {
            for await (const chunk of chunks) {
              total += chunk.length;
              const mb = Math.floor(total / 1048576);
              if (mb !== last) {
                emit("Downloading " + name + " · " + mb + " MiB");
                last = mb;
              }
              yield chunk;
            }
          },
          fs.createWriteStream(input),
        );
      }
      emit("Checking the release checksum");
      await verify(input, checksum);
      if (k === "voice") {
        for (const [n, [start, len, size, hash]] of Object.entries(files)) {
          controller.signal.throwIfAborted();
          emit("Preparing " + n);
          const out = path.join(tmp, n);
          await pipeline(
            fs.createReadStream(input, { start, end: start + len - 1 }),
            createInflateRaw(),
            fs.createWriteStream(out),
          );
          if (fs.statSync(out).size !== size)
            throw Error("Invalid speech package");
          await verify(out, hash);
        }
      }
      controller.signal.throwIfAborted();
      close();
      for (const n of k === "voice" ? Object.keys(files) : [name])
        fs.renameSync(path.join(tmp, n), at(n));
      return status();
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  const origin = "https://mayek.folio.invalid";
  engineSession.webRequest.onBeforeRequest((req, done) =>
    done({
      cancel:
        !req.url.startsWith(origin + "/") &&
        !req.url.startsWith("blob:" + origin + "/"),
    }),
  );
  engineSession.protocol.handle("https", async (req) => {
    const name = new URL(req.url).pathname.slice(1);
    const response = (data, type) =>
      new Response(data, {
        headers: {
          "Content-Type": type,
          "Cache-Control": "no-store",
          "Content-Security-Policy":
            "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; object-src 'none'",
        },
      });
    const js = (s) => response(s, "text/javascript");
    if (name === "index.html") {
      const scripts = [
        available.script ? "conversion.js" : "script.js",
        ...(available.voice
          ? ["normalize.js", "learning.js", "fit.js", "adaptation.js"]
          : []),
        "service.js",
      ];
      return response(
        '<!doctype html><meta charset="utf-8">' +
          scripts.map((n) => '<script src="' + n + '"></script>').join(""),
        "text/html",
      );
    }
    if (name === "service.js")
      return js(fs.readFileSync(path.join(__dirname, "mayek-engine.js")));
    if (name === "conversion.js" && available.script)
      return js(
        markup.slice(
          markup.indexOf("const zipMap ="),
          markup.indexOf("function updateGrammarBadge()"),
        ),
      );
    if (name === "engine.wasm" && available.script)
      return response(
        Buffer.from(
          markup.match(/<script id="engine" type="text\/plain">([^<]+)/)[1],
          "base64",
        ),
        "application/wasm",
      );
    if (name === "model.bin" && available.model) {
      await verify(at(name), packs.model[1]);
      return response(
        await fs.promises.readFile(at(name)),
        "application/octet-stream",
      );
    }
    if (available.voice && Object.hasOwn(files, name)) {
      const data = await fs.promises.readFile(at(name));
      if (
        crypto.createHash("sha256").update(data).digest("hex") !==
        files[name][3]
      )
        return new Response("", { status: 403 });
      return /\.m?js$/.test(name)
        ? js(data)
        : response(
            data,
            name.endsWith("wasm")
              ? "application/wasm"
              : "application/octet-stream",
          );
    }
    return new Response("", { status: 404 });
  });
  async function start() {
    if (hidden && !hidden.isDestroyed()) return;
    available = status();
    if (!available.script && !available.voice)
      throw Error("Install MayekScript or Voice first.");
    if (available.script) {
      await verify(at("Mayek.html"), packs.script[1]);
      markup = fs.readFileSync(at("Mayek.html"), "utf8");
    }
    controller.signal.throwIfAborted();
    hidden = new BrowserWindow({
      parent: win,
      show: false,
      webPreferences: {
        session: engineSession,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
      },
    });
    hidden.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    hidden.webContents.on("will-navigate", (e) => e.preventDefault());
    await hidden.loadURL(origin + "/index.html");
  }
  async function infer(data) {
    await start();
    const job = hidden.webContents.executeJavaScript(
      "window.runFolio(" + JSON.stringify(data) + ")",
    );
    const signal = controller.signal;
    let abort;
    try {
      return await Promise.race([
        job,
        new Promise((_, reject) => {
          abort = () => reject(Error("Cancelled"));
          signal.addEventListener("abort", abort, { once: true });
        }),
      ]);
    } finally {
      signal.removeEventListener("abort", abort);
    }
  }
  ipcMain.handle("mayek", async (e, op, data = {}) => {
    if (e.sender !== win.webContents) throw Error("Invalid caller");
    if (op === "status") return status();
    if (op === "cancel") {
      controller?.abort();
      close();
      return;
    }
    if (busy) throw Error("Wait for the current operation to finish.");
    busy = true;
    controller = new AbortController();
    try {
      if (op === "install") return await install(data.kind, data.local);
      if (op === "remove") {
        close();
        for (const n of [...Object.keys(files), "Mayek.html", "model.bin"])
          fs.rmSync(at(n), { force: true });
        return status();
      }
      if (op === "release") {
        close();
        return;
      }
      if (op === "wav") {
        const { filePath } = await dialog.showSaveDialog(win, {
          defaultPath: "Narration.wav",
          filters: [{ name: "WAV audio", extensions: ["wav"] }],
        });
        if (!filePath) return false;
        if (!filePath.toLowerCase().endsWith(".wav"))
          throw Error("Use a WAV filename");
        await fs.promises.writeFile(filePath, Buffer.from(data, "base64"));
        return true;
      }
      if (op === "edition") {
        const pick = await dialog.showOpenDialog(win, {
          properties: ["openDirectory"],
        });
        if (!pick.filePaths.length) return "";
        folder = fs.mkdtempSync(path.join(pick.filePaths[0], "Folio-audio-"));
        const tracks = [];
        for (const [i, text] of data.parts.entries()) {
          emit("Narrating track " + (i + 1) + " of " + data.parts.length);
          const file = String(i + 1).padStart(4, "0") + ".wav";
          const wav = await infer({ op: "speak", text, speaker: data.speaker });
          await fs.promises.writeFile(
            path.join(folder, file),
            Buffer.from(wav, "base64"),
          );
          tracks.push(file);
        }
        fs.writeFileSync(
          path.join(folder, "Issue.m3u8"),
          tracks.join("\n") + "\n",
        );
        return folder;
      }
      if (op === "run") return await infer(data);
      throw Error("Unknown language action");
    } catch (err) {
      close();
      throw err;
    } finally {
      busy = false;
      controller = null;
    }
  });
};
