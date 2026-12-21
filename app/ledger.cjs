// One authoritative issue per database. Periodic full snapshots bound replay cost.
const { DatabaseSync } = require("node:sqlite");
const { isDeepStrictEqual: equal } = require("node:util");
function ledger(filename, seed) {
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
 CREATE TABLE IF NOT EXISTS revisions(id INTEGER PRIMARY KEY, saved TEXT DEFAULT CURRENT_TIMESTAMP, author TEXT NOT NULL, full INTEGER NOT NULL, data TEXT NOT NULL);`);
  const insert = db.prepare(
    "INSERT INTO revisions(author,full,data) VALUES(?,?,?)",
  );
  const latest = () =>
    db.prepare("SELECT coalesce(max(id),0) n FROM revisions").get().n;
  function restore(id = latest()) {
    const rows = db
      .prepare(
        "SELECT * FROM revisions WHERE id BETWEEN (SELECT max(id) FROM revisions WHERE full=1 AND id<=?) AND ? ORDER BY id",
      )
      .all(id, id);
    if (rows.at(-1)?.id !== id) throw Error("Revision unavailable");
    let d = JSON.parse(rows.shift().data);
    for (const row of rows) {
      const { fields, assets, pages, order, keys } = JSON.parse(row.data);
      const m = new Map([...d.pages, ...pages].map((p) => [p.id, p]));
      const a = { ...d.assets, ...assets };
      d = {
        ...fields,
        pages: order.map((k) => m.get(k)),
        assets: Object.fromEntries(keys.map((k) => [k, a[k]])),
      };
    }
    return d;
  }
  if (!latest()) insert.run("import", 1, JSON.stringify(seed));
  let current = restore(),
    revision = latest();
  function save(next, author) {
    const full = revision % 20 === 0;
    const { pages, assets, ...fields } = next;
    const old = new Map(current.pages.map((p) => [p.id, p]));
    const delta = {
      fields,
      order: pages.map((p) => p.id),
      pages: pages.filter((p) => !equal(old.get(p.id), p)),
      keys: Object.keys(assets),
      assets: Object.fromEntries(
        Object.entries(assets).filter(([k, v]) => current.assets[k] !== v),
      ),
    };
    db.exec("BEGIN IMMEDIATE");
    try {
      if (latest() !== revision)
        throw Error("Another server changed this database");
      insert.run(author, +full, JSON.stringify(full ? next : delta));
      db.exec("COMMIT");
      revision++;
      current = next;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  return {
    read: () => Buffer.from(JSON.stringify(current)),
    save,
    restore,
    close: () => db.close(),
  };
}
module.exports = { ledger };
