const { isDeepStrictEqual: equal } = require("node:util");

// Changes in different grapheme ranges can coexist. Ambiguous spans stay conflicts.
function mergeText(base, left, right, conflict) {
  if (base.includes("\n")) {
    const [b, l, r] = [base, left, right].map((s) => s.split("\n"));
    if (b.length === l.length && b.length === r.length)
      return b
        .map((v, i) =>
          l[i] === r[i] || r[i] === v
            ? l[i]
            : l[i] === v
              ? r[i]
              : mergeText(v, l[i], r[i], conflict),
        )
        .join("\n");
  }
  const split = (s) =>
    Array.from(new Intl.Segmenter("mni").segment(s), (v) => v.segment);
  const before = split(base);
  function delta(value) {
    const after = split(value);
    let a = 0,
      b = 0;
    while (a < Math.min(before.length, after.length) && before[a] === after[a])
      a++;
    while (
      b < Math.min(before.length, after.length) - a &&
      before[before.length - 1 - b] === after[after.length - 1 - b]
    )
      b++;
    return {
      start: a,
      end: before.length - b,
      text: after.slice(a, after.length - b).join(""),
    };
  }
  const [x, y] = [delta(left), delta(right)].sort((a, b) => a.start - b.start);
  if (x.end > y.start || x.start === y.start) conflict();
  return (
    before.slice(0, x.start).join("") +
    x.text +
    before.slice(x.end, y.start).join("") +
    y.text +
    before.slice(y.end).join("")
  );
}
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
    if (
      path.startsWith("frame ") &&
      b &&
      l &&
      r &&
      b.kind === "Text" &&
      [b, l, r].every(
        (f) =>
          !f.marks?.length &&
          typeof f.text === "string" &&
          f.text.length < 250000,
      )
    ) {
      const clean = ({ text, marks, ...fields }) => fields;
      if (equal(clean(b), clean(l)) && equal(clean(b), clean(r)))
        return { ...l, text: mergeText(b.text, l.text, r.text, conflict) };
    }
    if (path === "issue.queue") {
      const [old, mine, theirs] = [b || [], l || [], r || []];
      for (const list of [old, mine, theirs])
        if (
          !Array.isArray(list) ||
          list.some((x) => !x.id) ||
          new Set(list.map((x) => x.id)).size !== list.length
        )
          conflict();
      const byId = (list) => new Map(list.map((row) => [row.id, row]));
      const [o, m, t] = [old, mine, theirs].map(byId);
      const result = [];
      for (const key of new Set([...o.keys(), ...t.keys(), ...m.keys()])) {
        const [a, x, y] = [o, m, t].map((v) => v.get(key));
        if (equal(x, y) || equal(y, a)) {
          if (x) result.push(x);
        } else if (equal(x, a)) {
          if (y) result.push(y);
        } else conflict();
      }
      return result;
    }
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
