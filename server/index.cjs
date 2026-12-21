// Optional enterprise entry point. One HTTPS listener and key pair per edition.
const fs = require("node:fs"),
  crypto = require("node:crypto");
const { WebSocketServer } = require("ws");
const { serve } = require("../app/newsroom.cjs");
const poolFor = () =>
  new (require("pg").Pool)({
    connectionString: process.env.FOLIO_DATABASE_URL,
  });
async function postgres(pool, edition, seed) {
  if (!edition || typeof edition !== "string")
    throw Error("Provide a unique edition key");
  await pool.query(
    "CREATE TABLE IF NOT EXISTS folio_history(edition text,revision bigint,author text NOT NULL,saved timestamptz DEFAULT now(),doc text NOT NULL,PRIMARY KEY(edition,revision))",
  );
  await pool.query(
    "INSERT INTO folio_history(edition,revision,author,doc) VALUES ($1,1,'import',$2) ON CONFLICT DO NOTHING",
    [edition, seed],
  );
  let { doc, revision } = (
    await pool.query(
      "SELECT doc,revision FROM folio_history WHERE edition=$1 ORDER BY revision DESC LIMIT 1",
      [edition],
    )
  ).rows[0];
  return {
    read: () => Buffer.from(doc),
    async save(next, author) {
      const text = JSON.stringify(next);
      const result = await pool.query(
        "INSERT INTO folio_history(edition,revision,author,doc) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING revision",
        [edition, Number(revision) + 1, author, text],
      );
      if (!result.rowCount) throw Error("Stale edition. Restart listener.");
      revision = result.rows[0].revision;
      doc = text;
    },
    close() {},
  };
}
function attach(server, users) {
  const wss = new WebSocketServer({
    server,
    path: "/events",
    maxPayload: 1024,
    perMessageDeflate: false,
  });
  wss.on("connection", (socket) => {
    const timer = setTimeout(() => socket.close(), 5000);
    socket.on("error", () => socket.terminate());
    socket.once("message", (data) => {
      const hash = crypto.createHash("sha256").update(data).digest("hex");
      clearTimeout(timer);
      if (!users.some((u) => u.tokenHash === hash)) return socket.close(1008);
      socket.active = true;
      socket.send("ready");
    });
  });
  server.on("saved", () => {
    for (const socket of wss.clients)
      if (socket.active && socket.readyState === 1) socket.send("changed");
  });
  return wss;
}
async function start(cfg, pool) {
  if (cfg.postgres && !process.env.FOLIO_DATABASE_URL && !pool)
    throw Error("Set FOLIO_DATABASE_URL");
  const store = cfg.postgres
    ? await postgres(
        pool || poolFor(),
        cfg.editionKey,
        fs.readFileSync(cfg.file, "utf8"),
      )
    : undefined;
  const server = serve({
    ...cfg,
    store,
    portal: fs.readFileSync(__dirname + "/report.html"),
  });
  attach(server, cfg.users);
  server.listen(cfg.port ?? 8443, cfg.host || "127.0.0.1");
  return server;
}
module.exports = { start, postgres, attach };
if (require.main === module)
  (async () => {
    const config = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
    const list = config.editions || [config];
    if (
      !list.length ||
      new Set(list.map((c) => c.editionKey)).size !== list.length
    )
      throw Error("Use distinct edition keys");
    for (const cfg of list) await start(cfg);
  })().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
