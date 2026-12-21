const { isDeepStrictEqual: equal } = require("node:util");

// Merge only whole frames. Text, style ranges and image geometry stay together.
function merge(base, local, remote) {
  function combine(b, l, r, path) {
    if (equal(l, r) || equal(b, r)) return l;
    if (equal(b, l)) return r;
    const conflict = () => {
      throw Error(
        "Concurrent edits at " +
          path +
          ". Save a separate copy and reopen the shared issue.",
      );
    };
    if (path === "issue.pages" || path.endsWith(".frames")) {
      const maps = [b, l, r].map((rows) => {
        const m = new Map(rows.map((row) => [row.id, row]));
        if (m.size !== rows.length || [...m.keys()].some((k) => !k)) conflict();
        return m;
      });
      const [old, mine, theirs] = maps.map((m) => [...m.keys()]);
      // One editor may change stacking or page order while others edit content.
      const order = equal(old, mine)
        ? theirs
        : equal(old, theirs) || equal(mine, theirs)
          ? mine
          : conflict();
      const result = new Map();
      for (const id of new Set([...old, ...mine, ...theirs])) {
        const [a, x, y] = maps.map((m) => m.get(id));
        const row = combine(
          a,
          x,
          y,
          path === "issue.pages"
            ? "page " + (a || x || y).label
            : "frame " + (a || x || y).label,
        );
        if (row) result.set(id, row);
      }
      return order.map((id) => result.get(id));
    }
    if (
      ![
        "issue",
        "issue.assets",
        "issue.styles",
        "issue.paragraphs",
        "issue.characters",
      ].includes(path) &&
      !path.startsWith("page ")
    )
      conflict();
    if (!l || !r || !b) conflict();
    return Object.fromEntries(
      [...new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)])]
        .map((k) => [
          k,
          combine(
            b[k],
            l[k],
            r[k],
            path.startsWith("page ") ? "section." + k : path + "." + k,
          ),
        ])
        .filter(([, v]) => v !== undefined),
    );
  }
  const d = combine(base, local, remote, "issue");
  const frames = d.pages.flatMap((p) => p.frames),
    ids = new Set(frames.map((f) => f.id));
  if (
    !d.pages.length ||
    ids.size !== frames.length ||
    frames.some(
      (f) => (f.next && !ids.has(f.next)) || (f.photo && !d.assets[f.photo]),
    )
  )
    throw Error("Incompatible issue structure. Save a separate copy.");
  return d;
}
module.exports = { merge, equal };
