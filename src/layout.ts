import { Issue, Frame } from "./model";
export function typography(f: Frame) {
  return {
    fontFamily:
      '"' +
      f.font.replace(/["\\]/g, "") +
      '", "Noto Serif Bengali", "Noto Sans Meetei Mayek", serif',
    fontSize: f.size + "pt",
    lineHeight: f.leading,
    fontWeight: f.bold ? 700 : 400,
    fontStyle: f.italic ? "italic" : "normal",
    textAlign: f.align as "left",
    letterSpacing: f.tracking + "px",
    color: f.ink,
    whiteSpace: "pre-wrap" as const,
    overflowWrap: "anywhere" as const,
  };
}
type Piece = {
  left: number;
  top: number;
  width: number;
  height: number;
  value: string;
};
const probe = document.createElement("div");
probe.className = "measure";
probe.style.cssText =
  "position:fixed;left:-5000px;top:0;visibility:hidden;box-sizing:border-box;";
document.body.append(probe);
function fit(value: string, width: number, height: number) {
  probe.style.width = width + "px";
  function fits(n: number) {
    probe.textContent = value.slice(0, n);
    return (
      probe.getBoundingClientRect().height <= height + 0.01 &&
      probe.scrollWidth <= width + 1
    );
  }
  // Avoid shaping the rest of a long story for every column.
  const pt = parseFloat(probe.style.fontSize);
  let lo = 0,
    hi = Math.min(
      value.length,
      Math.max(64, Math.ceil((width * height) / (pt * pt * 0.62))),
    );
  while (fits(hi)) {
    if (hi === value.length) return hi;
    lo = hi;
    hi = Math.min(value.length, 2 * hi);
  }
  while (hi - lo > 1) {
    const n = (hi + lo) >> 1;
    if (fits(n)) lo = n;
    else hi = n;
  }
  const cut =
    Math.max(value.lastIndexOf(" ", lo - 1), value.lastIndexOf("\n", lo - 1)) +
    1;
  if (cut && cut <= lo) return cut;
  let boundary = 0;
  for (const s of new Intl.Segmenter().segment(value)) {
    if (s.index > lo) break;
    boundary = s.index;
  }
  return boundary;
}
export function compose(d: Issue) {
  const pieces: Record<string, Piece[]> = {},
    warnings: { page: number; id: string; msg: string }[] = [],
    roots: Record<string, Frame> = {},
    leftovers: Record<string, string> = {};
  const frames = d.pages.flatMap((p, page) =>
    p.frames.map((f) => ({ f, page })),
  );
  const linked = new Set(frames.map(({ f }) => f.next));
  const byId = new Map(frames.map((x) => [x.f.id, x]));
  for (const entry of frames) {
    const root = entry.f;
    if (root.kind === "Photo") {
      if (!d.assets[root.photo]?.startsWith("data:image/"))
        warnings.push({ page: entry.page, id: root.id, msg: "Missing photo" });
      else {
        const dpi = root.photo.startsWith("sample")
          ? 72
          : (Math[root.fit === "cover" ? "min" : "max"](
              root.iw / root.w,
              root.ih / root.h,
            ) *
              96) /
            root.crop;
        if (dpi < 250)
          warnings.push({
            page: entry.page,
            id: root.id,
            msg: root.photo.startsWith("sample")
              ? root.photo === "sample9"
                ? "Check reference masthead resolution"
                : "Replace sample photo"
              : Math.round(dpi) + " dpi photo",
          });
      }
    }
    if (root.kind !== "Text" || linked.has(root.id)) continue;
    let value = root.text,
      current: typeof entry | undefined = entry;
    while (current) {
      const { f, page } = current;
      if (roots[f.id]) break;
      roots[f.id] = root;
      const out: Piece[] = (pieces[f.id] = []);
      value = value
        .replaceAll("{{page}}", String(page + 1))
        .replaceAll("{{date}}", d.date)
        .replaceAll("{{edition}}", d.edition);
      Object.assign(probe.style, typography(f));
      const width = (f.w - f.border * 2 - (f.cols - 1) * d.gap) / f.cols;
      if (width < 12)
        warnings.push({ page, id: f.id, msg: "Columns too narrow" });
      for (let i = 0; i < f.cols && value && width >= 12; i++) {
        const left = i * (width + d.gap),
          x = f.x + f.border + left;
        const bottom = f.h - 2 * f.border;
        const blocks = d.pages[page].frames.flatMap((a) => {
          if (
            a === f ||
            !a.wrap ||
            a.wrapMode === "none" ||
            !(
              a.kind === "Photo" ||
              (a.label === "Caption" && f.label !== "Caption") ||
              (a.wrapMode && ["Box", "Table"].includes(a.kind))
            )
          )
            return [];
          const pad = a.gutter ?? 6;
          const l = a.x - x - pad,
            r = l + a.w + pad * 2,
            t = a.y - f.y - f.border - pad,
            b = t + a.h + 2 * pad;
          if (l >= width - 0.1 || r <= 0.1 || t >= bottom || b <= 0) return [];
          return [
            {
              l,
              r,
              t: Math.max(t, 0),
              b: Math.min(bottom, b),
              mode: a.wrapMode || "jump",
            },
          ];
        });
        const edges = [
          ...new Set([0, bottom, ...blocks.flatMap((a) => [a.t, a.b])]),
        ].sort((a, b) => a - b);
        const runs: number[][] = [];
        for (let j = 1; j < edges.length; j++) {
          const top = edges[j - 1],
            end = edges[j];
          let lanes = [[0, width]];
          for (const a of blocks.filter((a) => a.t < end && a.b > top)) {
            if (a.mode === "jump") {
              lanes = [];
              break;
            }
            lanes = lanes
              .flatMap(([l, r]) => [
                ...(a.mode !== "right" ? [[l, Math.min(r, a.l)]] : []),
                ...(a.mode !== "left" ? [[Math.max(l, a.r), r]] : []),
              ])
              .filter(
                ([l, r]) => r - l >= Math.min(width, Math.max(32, f.size * 3)),
              );
          }
          if (!lanes.length) continue;
          const [l, r] = lanes.sort((a, b) => b[1] - b[0] - a[1] + a[0])[0];
          const prev = runs.at(-1);
          if (prev && prev[1] === top && prev[2] === l && prev[3] === r - l)
            prev[1] = end;
          else runs.push([top, end, l, r - l]);
        }
        for (const [top, end, offset, w] of runs) {
          if (!value) break;
          const n = fit(value, w, end - top);
          if (n)
            out.push({
              left: left + offset,
              top,
              width: w,
              height: end - top,
              value: value.slice(0, n),
            });
          value = value.slice(n);
        }
      }
      if (value && !byId.has(f.next)) {
        warnings.push({
          page,
          id: f.id,
          msg: f.label + " overflows (" + value.length + " characters)",
        });
        leftovers[root.id] = value;
      }
      current = byId.get(f.next);
    }
  }
  return { pieces, warnings, roots, leftovers };
}
