const { serve, client } = require("./app/newsroom.cjs"),
  fs = require("node:fs"),
  crypto = require("node:crypto"),
  assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const file = "build/team-test.newspaper",
  key = "build/localhost.key",
  cert = "build/localhost.crt";
if (!process.env.NODE_EXTRA_CA_CERTS || !process.env.FOLIO_TEST_TLS) {
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-keyout",
      key,
      "-out",
      cert,
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=IP:127.0.0.1",
    ],
    { stdio: "ignore" },
  );
  execFileSync(process.execPath, [__filename], {
    env: { ...process.env, NODE_EXTRA_CA_CERTS: cert, FOLIO_TEST_TLS: "1" },
    stdio: "inherit",
  });
  process.exit();
}
fs.copyFileSync("docs/Sample.newspaper", file);
const tokens = Array.from({ length: 3 }, () =>
  crypto.randomBytes(32).toString("hex"),
);
const database = process.env.FOLIO_SQL_TEST
  ? "build/team-" + crypto.randomUUID() + ".sqlite"
  : undefined;
const server = serve({
  portal: fs.readFileSync("server/report.html"),
  database,
  file,
  key,
  cert,
  users: tokens.map((v, i) => ({
    name: "Test " + i,
    role: i === 2 ? "reader" : "editor",
    tokenHash: crypto.createHash("sha256").update(v).digest("hex"),
  })),
});
server.listen(0, "127.0.0.1", async () => {
  try {
    const address = "https://127.0.0.1:" + server.address().port;
    for (const file of [
      "/report",
      "/manifest.webmanifest",
      "/report.svg",
      "/report-sw.js",
    ])
      assert.equal((await fetch(address + file)).status, 200);
    const [a, b, c] = tokens.map((t) => client(address, t));
    const [x, y, z] = await Promise.all(
      [a, b, c].map(async (u) => structuredClone((await u.open()).doc)),
    );
    x.pages[0].frames[0].label = "First";
    y.pages[0].frames[1].label = "Second";
    await a.sync(JSON.stringify(x));
    const r = await b.sync(JSON.stringify(y));
    b.ack(r.hash);
    assert.equal(r.doc.pages[0].frames[0].label, "First");
    assert.equal(r.doc.pages[0].frames[1].label, "Second");
    z.title = "blocked";
    await assert.rejects(c.sync(JSON.stringify(z)), /Read-only/);
    await assert.rejects(client(address, "a".repeat(64)).open(), /401/);
    x.pages[0].frames[1].label = "Conflict";
    await assert.rejects(a.sync(JSON.stringify(x)), /Concurrent/);
    console.log("TLS merge, roles and conflict checks passed");
  } finally {
    server.close(() => {
      if (!database) return;
      const store = require("./app/ledger.cjs").ledger(database);
      try {
        const latest = store.restore();
        assert.equal(latest.pages[0].frames[1].label, "Second");
        assert.equal(store.restore(2).pages[0].frames[0].label, "First");
        assert.notEqual(store.restore(2).pages[0].frames[1].label, "Second");
        console.log("SQLite restart and incremental revision replay passed");
      } finally {
        store.close();
      }
    });
  }
});
