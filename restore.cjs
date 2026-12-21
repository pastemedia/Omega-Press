// Recover an issue into a separate file with the server stopped.
const fs = require("node:fs");
const [db, revision, out] = process.argv.slice(2);
if (
  !fs.existsSync(db) ||
  !out?.endsWith(".newspaper") ||
  !Number.isSafeInteger(+revision) ||
  +revision < 1
)
  throw Error("Use node restore.cjs database.sqlite revision new.newspaper");
const store = require("./app/ledger.cjs").ledger(db);
try {
  const doc = store.restore(+revision);
  fs.writeFileSync(out, JSON.stringify(doc), { flag: "wx", mode: 0o600 });
} finally {
  store.close();
}
