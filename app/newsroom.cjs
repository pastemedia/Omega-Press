// Optional, single-issue HTTPS service. Never started by launching the desktop editor.
const https = require("node:https"),
  fs = require("node:fs"),
  crypto = require("node:crypto");
const { merge, equal } = require("./shared.cjs");
const digest = (data) => crypto.createHash("sha256").update(data).digest("hex");
const { roles, allowed } = require("./access.cjs");
const limit = 256 * 1024 * 1024;
function valid(d) {
  if (
    d?.version !== 1 ||
    !d.pages?.length ||
    !d.assets ||
    !d.styles ||
    !Array.isArray(d.pages) ||
    new Set(d.pages.map((p) => p.id)).size !== d.pages.length ||
    d.pages.some(
      (q) =>
        !q.id ||
        !Array.isArray(q.frames) ||
        q.frames.some(
          (f) =>
            typeof f.text !== "string" ||
            typeof f.font !== "string" ||
            ![f.x, f.y, f.w, f.h, f.size, f.leading].every(Number.isFinite),
        ),
    )
  )
    throw Error("Invalid issue");
}
function serve({ cert, key, file, users, database, store: external, portal }) {
  valid(JSON.parse(fs.readFileSync(file, "utf8")));
  if (
    !users.length ||
    users.some(
      (u) =>
        !u.name ||
        !roles.includes(u.role) ||
        !/^[a-f0-9]{64}$/.test(u.tokenHash),
    )
  )
    throw Error("Configure newsroom users with token hashes");
  const store =
    external ??
    (database
      ? require("./ledger.cjs").ledger(
          database,
          JSON.parse(fs.readFileSync(file)),
        )
      : null);
  const read = () => (store ? store.read() : fs.readFileSync(file));
  let writing = false;
  async function publish(data, author, expect) {
    if (writing) return 412;
    const current = read();
    if (expect !== undefined && expect !== '"' + digest(current) + '"')
      return 412;
    const next = JSON.parse(data);
    valid(next);
    if (data.length > limit) return 413;
    if (!allowed(author.role, JSON.parse(current), next)) return 403;
    writing = true;
    try {
      if (store) await store.save(next, author.name);
      else {
        fs.writeFileSync(file + ".tmp", data, { mode: 0o600 });
        fs.copyFileSync(file, file + ".bak");
        fs.renameSync(file + ".tmp", file);
      }
      server.emit("saved");
      console.log(new Date().toISOString(), author.name, "saved");
      return 204;
    } finally {
      writing = false;
    }
  }
  const server = https.createServer(
    {
      cert: fs.readFileSync(cert),
      key: fs.readFileSync(key),
      minVersion: "TLSv1.2",
    },
    async (req, res) => {
      const send = (code, body = "") => {
        res.writeHead(code, {
          "Cache-Control": "no-store",
          "Content-Type": "application/json",
        });
        res.end(body);
      };
      try {
        if (
          portal &&
          req.method === "GET" &&
          ["/manifest.webmanifest", "/report-sw.js", "/report.svg"].includes(
            req.url,
          )
        ) {
          const type = {
            "/manifest.webmanifest": "application/manifest+json",
            "/report-sw.js": "text/javascript",
            "/report.svg": "image/svg+xml",
          }[req.url];
          res.writeHead(200, {
            "Content-Type": type,
            "Cache-Control": "no-cache",
          });
          return res.end(fs.readFileSync(__dirname + "/../server" + req.url));
        }
        if (portal && req.url === "/report" && req.method === "GET") {
          res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            "Content-Security-Policy":
              "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; img-src 'self'; frame-ancestors 'none'; form-action 'none'",
          });
          return res.end(portal);
        }
        const token = req.headers.authorization || "";
        const user = users.find(
          (u) =>
            token.startsWith("Bearer ") &&
            crypto.timingSafeEqual(
              Buffer.from(u.tokenHash),
              Buffer.from(digest(token.slice(7))),
            ),
        );
        if (!user) return send(401);
        if (
          portal &&
          req.method === "POST" &&
          req.url === "/submit" &&
          ["chief", "reporter", "editor", "sub-editor"].includes(user.role)
        ) {
          let size = 0;
          const parts = [];
          for await (const chunk of req) {
            if ((size += chunk.length) > 1000000) return send(413);
            parts.push(chunk);
          }
          const { title, body } = JSON.parse(Buffer.concat(parts));
          if (
            typeof title !== "string" ||
            !title.trim() ||
            title.length > 300 ||
            typeof body !== "string" ||
            !body.trim() ||
            body.length > 200000
          )
            return send(400);
          const next = JSON.parse(read());
          (next.queue ??= []).push({
            id: crypto.randomUUID(),
            author: user.name,
            state: "Review",
            title,
            body,
          });
          return send(await publish(Buffer.from(JSON.stringify(next)), user));
        }
        if (user.submitOnly) return send(403);
        if (req.url !== "/issue") return send(404);
        if (req.method === "GET") {
          const data = read(),
            rev = digest(data);
          res.setHeader("ETag", '"' + rev + '"');
          res.setHeader("X-Folio-Role", user.role);
          if (portal) res.setHeader("X-Folio-Events", "1");
          return req.headers["if-none-match"] === '"' + rev + '"'
            ? send(304)
            : send(200, data);
        }
        if (req.method !== "PUT" || user.role === "reader") return send(403);
        let size = 0;
        const chunks = [];
        for await (const chunk of req) {
          size += chunk.length;
          if (size > limit) return send(413);
          chunks.push(chunk);
        }
        const data = Buffer.concat(chunks);
        const next = JSON.parse(data);
        if (
          next.queue !== undefined &&
          (!Array.isArray(next.queue) ||
            next.queue.some(
              (s) =>
                !s ||
                ![s.id, s.author, s.body, s.title].every(
                  (x) => typeof x === "string",
                ) ||
                !["Review", "Approved", "Placed"].includes(s.state),
            ))
        )
          return send(400);
        if (!req.headers["if-match"]) return send(412);
        return send(await publish(data, user, req.headers["if-match"]));
      } catch {
        return send(400);
      }
    },
  );
  server.on("close", () => store?.close());
  return server;
}
function client(address, token, notify) {
  const url = new URL(address);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    !token ||
    token.length < 32
  )
    throw Error("Enter an HTTPS server origin and access token.");
  let snapshot,
    etag,
    pending,
    role,
    socket,
    retry,
    closed = false;
  function watch() {
    if (closed || !notify || !globalThis.WebSocket) return;
    socket = new WebSocket("wss://" + url.host + "/events");
    socket.onopen = () => socket.send(token);
    socket.onmessage = (e) => {
      if (e.data === "changed") notify();
    };
    socket.onerror = () => {};
    socket.onclose = () => {
      if (!closed) retry = setTimeout(watch, 10000);
    };
  }
  async function request(method, headers = {}, body = undefined) {
    const response = await fetch(url.origin + "/issue", {
      method,
      headers: { ...headers, Authorization: "Bearer " + token },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
    if (response.status === 403)
      throw Error("Role or page lock prevents saving. Ask a chief to review.");
    if (!response.ok && ![304, 412].includes(response.status))
      throw Error("Newsroom request failed (" + response.status + ")");
    return response;
  }
  return {
    base() {
      return snapshot;
    },
    close() {
      closed = true;
      clearTimeout(retry);
      socket?.close();
    },
    async open() {
      const r = await request("GET");
      role = r.headers.get("X-Folio-Role");
      etag = r.headers.get("ETag");
      snapshot = await r.json();
      valid(snapshot);
      if (!etag || !roles.includes(role))
        throw Error("Invalid newsroom response");
      if (r.headers.get("X-Folio-Events") === "1") watch();
      return { doc: snapshot, role };
    },
    async sync(data) {
      const local = JSON.parse(data);
      const r = await request("GET", { "If-None-Match": etag });
      const remote = r.status === 304 ? snapshot : await r.json();
      valid(remote);
      const merged = merge(snapshot, local, remote);
      let hash = r.headers.get("ETag") || etag;
      if (!equal(merged, remote)) {
        if (role === "reader")
          throw Error("Read-only newsroom. Save edits to a local copy.");
        const bytes = JSON.stringify(merged);
        const write = await request(
          "PUT",
          { "If-Match": hash, "Content-Type": "application/json" },
          bytes,
        );
        if (write.status === 412) return { busy: true };
        hash = '"' + digest(bytes) + '"';
      }
      if (equal(merged, local)) {
        snapshot = merged;
        etag = hash;
        return {};
      }
      pending = { hash, merged };
      return { doc: merged, hash };
    },
    ack(hash) {
      if (!pending || pending.hash !== hash)
        throw Error("Outdated newsroom response");
      snapshot = pending.merged;
      etag = hash;
      pending = null;
    },
  };
}
if (require.main === module) {
  if (process.argv[2] === "token") {
    const token = crypto.randomBytes(32).toString("hex");
    console.log(
      "Private token",
      token,
      "\nConfiguration tokenHash",
      digest(token),
    );
  } else {
    const cfg = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
    serve(cfg).listen(cfg.port || 8443, cfg.host || "127.0.0.1", () =>
      console.log("Newsroom listening"),
    );
  }
}
module.exports = { serve, client };
