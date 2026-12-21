const fs = require("node:fs"),
  path = require("node:path"),
  { randomUUID } = require("node:crypto");
// Keep issue backups and the cross-issue sales register separate from exported content.
module.exports = function archive(root, ipc, dialog, win) {
  const dir = path.join(root, "versions"),
    local = path.join(root, "sales.json");
  let catalog = local;
  ipc.handle("salesLocation", async (_, reset) => {
    if (reset) catalog = local;
    else {
      const choice = await dialog.showOpenDialog(win, {
        title: "Choose trusted register folder",
        properties: ["openDirectory"],
      });
      if (choice.filePaths[0])
        catalog = path.join(choice.filePaths[0], "Folio-sales.json");
    }
    return catalog === local ? "Local" : catalog;
  });
  fs.mkdirSync(dir, { recursive: true });
  function list() {
    return fs
      .readdirSync(dir)
      .filter((x) => /^\d+-[0-9a-f-]+\.json$/.test(x))
      .sort()
      .reverse()
      .flatMap((file) => {
        try {
          return [
            {
              file,
              ...JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")),
            },
          ];
        } catch {
          return [];
        }
      });
  }
  function snapshot(data, label = "Automatic") {
    const doc = JSON.parse(data),
      name = Date.now() + "-" + randomUUID(),
      base = path.join(dir, name);
    fs.writeFileSync(base + ".newspaper", data, { mode: 0o600 });
    fs.writeFileSync(
      base + ".json",
      JSON.stringify({
        title: doc.title,
        date: doc.date,
        label,
        time: Date.now(),
      }),
    );
    for (const v of list().slice(40)) {
      if (v.label !== "Automatic") continue;
      for (const f of [v.file, v.file.replace(".json", ".newspaper")])
        fs.rmSync(path.join(dir, f), { force: true });
    }
  }
  ipc.handle("history", (_, file) => {
    if (!file) return list();
    if (!list().some((v) => v.file === file))
      throw Error("Version unavailable");
    return JSON.parse(
      fs.readFileSync(
        path.join(dir, file.replace(".json", ".newspaper")),
        "utf8",
      ),
    );
  });
  ipc.handle("checkpoint", (_, data) => snapshot(data, "Manual"));
  ipc.handle("sales", (_, op, row) => {
    let fd;
    const lock = catalog + ".lock";
    if (op)
      try {
        fd = fs.openSync(lock, "wx");
      } catch {
        throw Error("Register busy or read-only. Please retry.");
      }
    try {
      const db = fs.existsSync(catalog)
        ? JSON.parse(fs.readFileSync(catalog, "utf8"))
        : { clients: [], bookings: [] };
      if (op === "client")
        db.clients = [row, ...db.clients.filter((c) => c.name !== row.name)];
      else if (op === "post")
        db.bookings = [
          ...row,
          ...db.bookings.filter(
            (b) => !row.some((r) => r.id === b.id && r.issue === b.issue),
          ),
        ];
      else if (op === "remove")
        db.clients = db.clients.filter((c) => c.name !== row);
      else return { ...db, location: catalog === local ? "Local" : catalog };
      fs.writeFileSync(catalog + ".tmp", JSON.stringify(db), { mode: 0o600 });
      fs.renameSync(catalog + ".tmp", catalog);
      return { ...db, location: catalog === local ? "Local" : catalog };
    } finally {
      if (fd !== undefined) {
        fs.closeSync(fd);
        fs.unlinkSync(lock);
      }
    }
  });
  return snapshot;
};
