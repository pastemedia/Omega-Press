// Offline SDK for trusted Node 24 scripts. Never execute code referenced by a project.
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { randomUUID: id } = require("node:crypto");
const { isDeepStrictEqual: equal } = require("node:util");
function check(d) {
  if (
    d?.version !== 1 ||
    !Array.isArray(d.pages) ||
    !d.pages.length ||
    !d.assets ||
    !d.styles
  )
    throw Error("Invalid issue");
  const ids = new Set(),
    pages = new Set(),
    links = new Map();
  for (const p of d.pages) {
    if (!p.id || pages.has(p.id) || !Array.isArray(p.frames))
      throw Error("Invalid page");
    pages.add(p.id);
    for (const f of p.frames) {
      if (
        !f.id ||
        ids.has(f.id) ||
        typeof f.text !== "string" ||
        typeof f.font !== "string" ||
        ![f.x, f.y, f.w, f.h, f.size, f.leading].every(Number.isFinite) ||
        f.w <= 0 ||
        f.h <= 0 ||
        (f.photo && !Object.hasOwn(d.assets, f.photo))
      )
        throw Error("Invalid frame or asset");
      ids.add(f.id);
      if (f.next) links.set(f.id, f.next);
    }
  }
  for (const k of links.keys()) {
    const visit = new Set();
    for (let t = k; t; t = links.get(t)) {
      if (visit.has(t) || !ids.has(t)) throw Error("Invalid story chain");
      visit.add(t);
    }
  }
}
async function run(input, output, scripts) {
  if (
    !scripts.length ||
    ![input, output].every((p) => p?.endsWith(".newspaper"))
  )
    throw Error(
      "Use node plugin-runner.cjs input.newspaper new.newspaper trusted-plugin.mjs [...]",
    );
  let doc = JSON.parse(fs.readFileSync(input, "utf8"));
  check(doc);
  const original = structuredClone(doc);
  for (const file of scripts) {
    const mod = await import(pathToFileURL(path.resolve(file)).href);
    if (mod.apiVersion !== 1 || typeof mod.default !== "function")
      throw Error("Expected Folio plugin API 1");
    const frames = () =>
      doc.pages.flatMap((page, index) =>
        page.frames.map((frame) => ({ page, index, frame })),
      );
    const next = await mod.default({ doc, id, frames, log: console.log });
    doc = JSON.parse(JSON.stringify(next ?? doc));
    check(doc);
    if (original.pages.some((p, i) => p.sealed && !equal(p, doc.pages[i])))
      throw Error("Plugin changed a sealed page");
  }
  fs.writeFileSync(output, JSON.stringify(doc), { flag: "wx", mode: 0o600 });
}
module.exports = { run, check };
if (require.main === module)
  run(process.argv[2], process.argv[3], process.argv.slice(4)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
