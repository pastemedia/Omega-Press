const { isDeepStrictEqual: equal } = require("node:util");
const roles = ["reader", "reporter", "sub-editor", "editor", "chief"];
function allowed(role, old, next) {
  if (role === "chief") return true;
  if (!roles.includes(role) || role === "reader") return false;
  const locked = (p) => p?.sealed || ["Approved", "Printed"].includes(p?.stage);
  const { pages, queue = [], ...meta } = old,
    { pages: updated, queue: incoming = [], ...after } = next;
  // Only the chief can change approved copy or release a story to pagination.
  if (
    !Array.isArray(incoming) ||
    !equal(
      queue.filter((s) => s.state !== "Review"),
      incoming.filter((s) => s.state !== "Review"),
    )
  )
    return false;
  if (role === "reporter") {
    if (!equal(queue, incoming.slice(0, queue.length))) return false;
    const linked = new Set(pages.flatMap((p) => p.frames.map((f) => f.next)));
    const expected = pages.map((p, i) =>
      locked(p)
        ? p
        : {
            ...p,
            frames: p.frames.map((f, j) =>
              f.kind === "Text" &&
              !f.locked &&
              !f.masterItem &&
              !f.marks?.length &&
              !f.next &&
              !linked.has(f.id)
                ? { ...f, text: updated[i]?.frames[j]?.text }
                : f,
            ),
          },
    );
    return equal(meta, after) && equal(expected, updated);
  }
  if (role === "sub-editor" && !equal(meta, after)) return false;
  if (pages.some(locked)) {
    if (!equal(meta, after)) return false;
    // Freeze linked stories that feed a locked continuation, including across pages.
    const byId = new Map(pages.flatMap((p) => p.frames.map((f) => [f.id, f])));
    const frozen = new Set(
      pages.filter(locked).flatMap((p) => p.frames.map((f) => f.id)),
    );
    for (const f of byId.values()) {
      let a = f;
      const seen = new Set();
      while (a && !seen.has(a.id)) {
        if (frozen.has(a.id)) {
          for (const id of seen) frozen.add(id);
          break;
        }
        seen.add(a.id);
        a = byId.get(a.next);
      }
    }
    for (const [i, p] of pages.entries())
      if (p.frames.some((f) => frozen.has(f.id)) && !equal(p, updated[i]))
        return false;
  }
  return updated.every((p, i) => !locked(p) || equal(p, pages[i]));
}
module.exports = { roles, allowed };
