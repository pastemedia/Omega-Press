// Requires the local test certificate created by team-test.cjs and a private test database.
const { start } = require("./index.cjs"),
  { client } = require("../app/newsroom.cjs");
const { Pool } = require("pg"),
  crypto = require("node:crypto"),
  assert = require("node:assert/strict");
const { once } = require("node:events");
(async () => {
  if (!process.env.FOLIO_TEST_PGHOST || !process.env.NODE_EXTRA_CA_CERTS)
    throw Error("Provide the test PostgreSQL host and TLS test CA");
  const pool = new Pool({
    host: process.env.FOLIO_TEST_PGHOST,
    database: "postgres",
  });
  const editionKey = crypto.randomUUID();
  const tokens = ["chief", "reporter"].map(() =>
    crypto.randomBytes(32).toString("hex"),
  );
  const config = {
    key: "build/localhost.key",
    cert: "build/localhost.crt",
    file: "docs/Sample.newspaper",
    editionKey,
    postgres: true,
    port: 0,
    users: tokens.map((token, i) => ({
      name: "User " + i,
      role: i ? "reporter" : "chief",
      submitOnly: !!i,
      tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
    })),
  };
  const server = await start(config, pool);
  let a;
  try {
    if (!server.listening) await once(server, "listening");
    const origin = "https://127.0.0.1:" + server.address().port;
    let resolve;
    const changed = new Promise((r) => (resolve = r));
    a = client(origin, tokens[0], resolve);
    const { doc } = await a.open();
    await assert.rejects(client(origin, tokens[1]).open(), /403|Role/);
    assert(
      (await (await fetch(origin + "/report")).text()).includes("File a story"),
    );
    await new Promise((r) => setTimeout(r, 300));
    for (const file of [
      "/manifest.webmanifest",
      "/report.svg",
      "/report-sw.js",
    ])
      assert.equal((await fetch(origin + file)).status, 200);
    const result = await fetch(origin + "/submit", {
      method: "POST",
      headers: { Authorization: "Bearer " + tokens[1] },
      body: JSON.stringify({ title: "Headline", body: "Local report" }),
    });
    assert.equal(result.status, 204);
    await Promise.race([
      changed,
      new Promise((_, reject) =>
        setTimeout(() => reject(Error("No web socket event")), 3000).unref(),
      ),
    ]);
    const remote = await a.sync(JSON.stringify(doc));
    assert.equal(remote.doc.queue.at(-1).author, "User 1");
    a.ack(remote.hash);
    const revised = structuredClone(remote.doc);
    revised.queue.at(-1).state = "Approved";
    await a.sync(JSON.stringify(revised));
    const rows = await pool.query(
      "SELECT author FROM folio_history WHERE edition=$1 ORDER BY revision",
      [editionKey],
    );
    assert.deepEqual(
      rows.rows.map((v) => v.author),
      ["import", "User 1", "User 0"],
    );
    console.log(
      "Portal, reporter privacy, WSS notification, conditional merge and PostgreSQL audit passed",
    );
  } finally {
    a?.close();
    server.close();
    await pool.end();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
