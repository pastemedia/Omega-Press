const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  crypto = require("node:crypto");
const run = require("util").promisify(require("node:child_process").execFile);
const version = (s) =>
  /^v?\d+\.\d+\.\d+$/.test(s)
    ? s.replace(/^v/, "").split(".").map(Number)
    : null;
async function updates(current, download, choose) {
  const response = await fetch(
    "https://api.github.com/repos/pastemedia/Omega-Press/releases/latest",
    { signal: AbortSignal.timeout(15000) },
  );
  if (!response.ok) throw Error("GitHub update service unavailable");
  const release = await response.json(),
    v = version(release.tag_name),
    local = version(current);
  if (!v || !local) throw Error("Unknown release version");
  const k = v.findIndex((n, i) => n !== local[i]);
  if (k === -1 || v[k] < local[k])
    return "Installed " + current + " · No newer public release.";
  if (!download)
    return "Version " + v.join(".") + " is available in Studio → Updates.";
  const asset = release.assets.find((a) =>
    /^FolioPress-Pro-\d+\.\d+(\.\d+)?-x64\.exe$/.test(a.name),
  );
  if (!asset) throw Error("Installer not available");
  const file = await choose(asset.name);
  if (!file) return;
  async function get(name) {
    const r = await fetch(
      "https://github.com/pastemedia/Omega-Press/releases/download/" +
        release.tag_name +
        "/" +
        name,
      { signal: AbortSignal.timeout(180000) },
    );
    if (!r.ok) throw Error("Download failed");
    return Buffer.from(await r.arrayBuffer());
  }
  const manifest = (await get("SHA256.txt"))
    .toString()
    .split(/\r?\n/)
    .find((l) => l.endsWith("  " + asset.name));
  const data = await get(asset.name);
  if (
    !manifest ||
    crypto.createHash("sha256").update(data).digest("hex") !==
      manifest.slice(0, 64)
  )
    throw Error("Checksum mismatch. Download discarded.");
  if (download === "stage") {
    if (fs.existsSync(file)) {
      if (
        crypto
          .createHash("sha256")
          .update(fs.readFileSync(file))
          .digest("hex") !== manifest.slice(0, 64)
      )
        throw Error("Existing file differs from release");
    } else fs.writeFileSync(file, data, { flag: "wx" });
    return "Verified installer in Downloads. Close Folio before installing.";
  }
  fs.writeFileSync(file, data);
  return "Verified installer saved. Close Folio before installing.";
}
async function importPage(mode, page, language, file) {
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 10000 ||
    !["eng", "ben", "ben+eng"].includes(language) ||
    ![0, 1, 2].includes(mode)
  )
    throw Error("Invalid import options");
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "folio-import-"));
  const opts = { cwd, timeout: 90000, windowsHide: true, maxBuffer: 16e6 };
  try {
    const ext = path.extname(file).toLowerCase();
    if (
      ![".pdf", ".jpg", ".jpeg", ".png", ".tif", ".tiff"].includes(ext) ||
      (mode !== 2 && ext !== ".pdf")
    )
      throw Error("Unsupported file type");
    let input = "source" + ext;
    fs.copyFileSync(file, path.join(cwd, input));
    if (ext === ".pdf") {
      const out = mode === 1 ? "text.txt" : "page.png";
      await run(
        require("./press.cjs").ghostscript(),
        [
          "-dSAFER",
          "-dBATCH",
          "-dNOPAUSE",
          "-q",
          "-dFirstPage=" + page,
          "-dLastPage=" + page,
          "-sDEVICE=" + (mode === 1 ? "txtwrite" : "png16m"),
          "-r300",
          "-sOutputFile=" + out,
          input,
        ],
        opts,
      );
      input = out;
    }
    if (mode === 0)
      return {
        url:
          "data:image/png;base64," +
          fs.readFileSync(path.join(cwd, input), "base64"),
      };
    let text;
    if (mode === 1) text = fs.readFileSync(path.join(cwd, input), "utf8");
    else {
      const exe =
        process.platform === "win32"
          ? path.join(
              process.env.ProgramFiles,
              "Tesseract-OCR",
              "tesseract.exe",
            )
          : "/usr/bin/tesseract";
      if (!fs.existsSync(exe))
        throw Error("Install Tesseract in Program Files/Tesseract-OCR.");
      text = (await run(exe, [input, "stdout", "-l", language], opts)).stdout;
    }
    if (!text.trim())
      throw Error("No text detected. Check the page number or try OCR.");
    return { text: text.trim() };
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}
function register({ app, ipcMain, dialog }, win) {
  async function choose(defaultPath) {
    return (await dialog.showSaveDialog(win, { defaultPath })).filePath;
  }
  async function pick(extensions) {
    return (
      await dialog.showOpenDialog(win, {
        filters: [{ name: "Source file", extensions }],
      })
    ).filePaths[0];
  }
  ipcMain.handle("output", async (_, ext, data) => {
    if (!["csv", "html", "idml", "json", "txt"].includes(ext))
      throw Error("Invalid format");
    const file = await choose("Folio." + ext);
    if (file) {
      if (path.extname(file).toLowerCase() !== "." + ext)
        throw Error("Choose a ." + ext + " file");
      fs.writeFileSync(file, ext === "csv" ? "\ufeff" + data : data);
      return true;
    }
  });
  ipcMain.handle("inspectPDF", async () => {
    const file = await pick(["pdf"]);
    if (file) return require("./press.cjs").inspect(fs.readFileSync(file));
  });
  ipcMain.handle("updateApp", (_, download) =>
    updates(
      app.getVersion(),
      download,
      download === "stage"
        ? (name) => path.join(app.getPath("downloads"), name)
        : choose,
    ),
  );
  ipcMain.handle("importPage", async (_, mode, page, language) => {
    const file = await pick(
      mode === 2 ? ["pdf", "png", "jpg", "jpeg", "tif", "tiff"] : ["pdf"],
    );
    if (file) return importPage(mode, page, language, file);
  });
}
module.exports = { register, importPage };
