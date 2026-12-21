import { composeRun } from "./language";
import { decorate, lang } from "./type";
import { Issue, Frame } from "./model";
export function neutral(ink: string) {
  if (!/^#[0-9a-f]{6}$/i.test(ink)) return false;
  const rgb = [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16));
  return Math.max(...rgb) <= 52 && Math.max(...rgb) - Math.min(...rgb) <= 22;
}
export function spacing(f: Frame, d?: Issue) {
  if (!d?.lineGrid || !["Text", "Continuation", "Article"].includes(f.label))
    return 0;
  const step = (d.lineGrid * 96) / 72;
  return Math.ceil((f.size * 96) / 72 / step) * step;
}
export function typography(f: Frame, d?: Issue) {
  const line = spacing(f, d);
  return {
    fontFamily:
      '"' +
      f.font.replace(/["\\]/g, "") +
      '", "Noto Serif Bengali", "Noto Sans Meetei Mayek", serif',
    fontSize: f.size + "pt",
    lineHeight: line ? line + "px" : f.leading,
    fontWeight: f.bold ? 700 : 400,
    fontStyle: f.italic ? "italic" : "normal",
    textAlign: f.align as "left",
    letterSpacing: lang(f) ? "normal" : f.tracking + "px",
    fontFeatureSettings: lang(f)
      ? '"locl","ccmp","liga","clig","mark","mkmk"'
      : "normal",
    wordSpacing: (f.wordSpace || 0) + "px",
    textAlignLast: f.lastLine || ("auto" as const),
    hyphens: "manual" as const,
    textWrapStyle:
      f.composeMode === "pretty"
        ? ("pretty" as const)
        : f.balance
          ? ("balance" as const)
          : ("auto" as const),
    lineBreak: f.strictBreak ? ("strict" as const) : ("auto" as const),
    fontKerning: "normal" as const,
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
  offset: number;
};
const probe = document.createElement("div");
probe.className = "measure";
probe.style.cssText =
  "position:fixed;left:-5000px;top:0;visibility:hidden;box-sizing:border-box;";
document.body.append(probe);
function fit(
  value: string,
  width: number,
  height: number,
  offset: number,
  root: Frame,
  d: Issue,
) {
  probe.style.width = width + "px";
  function fits(n: number) {
    if (root.marks?.length) decorate(probe, value.slice(0, n), offset, root, d);
    else probe.textContent = composeRun(value.slice(0, n), root, d);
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
  // Do not start the next run with a danda, cheikhei or a combining sign.
  if (root.keep) {
    const paragraph = value.lastIndexOf("\n", lo - 1) + 1;
    if (paragraph > 0 && paragraph <= lo) return paragraph;
  }
  const orphan = /^[\p{M}।॥꯫,.:;!?%)”’]/u;
  const cut =
    Math.max(value.lastIndexOf(" ", lo - 1), value.lastIndexOf("\n", lo - 1)) +
    1;
  if (cut && cut <= lo) {
    if (!lang(root) || !orphan.test(value.slice(cut))) return cut;
    const prior = value.lastIndexOf(" ", cut - 2) + 1;
    if (prior > 0) return prior;
  }
  if (lo === 0) return 0;
  let boundary = 0;
  for (const s of new Intl.Segmenter("mni").segment(value)) {
    if (s.index > lo) break;
    if (
      lang(root) &&
      (orphan.test(s.segment) || /[্꯭\u200d]/u.test(value[s.index - 1] || ""))
    )
      continue;
    boundary = s.index;
  }
  return boundary;
}
export function compose(d: Issue) {
  const jumps: Record<string, { from?: number; to?: number }> = {};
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
        if (dpi < (d.minimumDpi ?? 250))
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
    if (lang(root) && /(^|\s)\p{M}|\uFFFD|[্꯭]\s/u.test(root.text))
      warnings.push({
        page: entry.page,
        id: root.id,
        msg: "Check detached Manipuri signs or missing characters",
      });
    let previous: number | undefined;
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
      probe.lang = lang(f);
      Object.assign(probe.style, typography(f, d));
      const dest = byId.get(f.next);
      const from =
        d.jumps && value && previous !== undefined && previous !== page
          ? previous + 1
          : undefined;
      const to =
        d.jumps && dest && dest.page !== page ? dest.page + 1 : undefined;
      const width = (f.w - f.border * 2 - (f.cols - 1) * d.gap) / f.cols;
      if (width < 12)
        warnings.push({ page, id: f.id, msg: "Columns too narrow" });
      const startValue = value;
      const fill = (reserve: boolean, limit = f.h) => {
        out.length = 0;
        value = startValue;
        for (let i = 0; i < f.cols && value && width >= 12; i++) {
          const left = i * (width + d.gap),
            x = f.x + f.border + left;
          const topInset = from ? 26 : 0;
          const bottom = Math.max(
            topInset,
            limit - 2 * f.border - (reserve ? 26 : 0),
          );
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
            if (l >= width - 0.1 || r <= 0.1 || t >= bottom || b <= topInset)
              return [];
            return [
              {
                l,
                r,
                t: Math.max(t, topInset),
                b: Math.min(bottom, b),
                mode: a.wrapMode || "jump",
              },
            ];
          });
          const edges = [
            ...new Set([
              topInset,
              bottom,
              ...blocks.flatMap((a) => [a.t, a.b]),
            ]),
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
                  ([l, r]) =>
                    r - l >= Math.min(width, Math.max(32, f.size * 3)),
                );
            }
            if (!lanes.length) continue;
            const [l, r] = lanes.sort((a, b) => b[1] - b[0] - a[1] + a[0])[0];
            const prev = runs.at(-1);
            if (prev && prev[1] === top && prev[2] === l && prev[3] === r - l)
              prev[1] = end;
            else runs.push([top, end, l, r - l]);
          }
          for (const [begin, end, inset, w] of runs) {
            const grid = spacing(f, d) ? (d.lineGrid! * 96) / 72 : 0;
            const y = f.y + f.border + begin - d.margin;
            const top = grid
              ? begin + Math.ceil(y / grid - 1e-8) * grid - y
              : begin;
            if (top >= end) continue;
            if (!value) break;
            const offset = root.text.length - value.length;
            const n = fit(value, w, end - top, offset, root, d);
            if (n)
              out.push({
                left: left + inset,
                top,
                width: w,
                height: end - top,
                value: value.slice(0, n),
                offset,
              });
            value = value.slice(n);
          }
        }
      };
      fill(false);
      if (!value && f.balanceColumns && f.cols > 1 && startValue && !from) {
        let low = 1,
          high = f.h;
        for (let n = 0; n < 11 && high - low > 0.5; n++) {
          const trial = (low + high) / 2;
          fill(false, trial);
          if (value) low = trial;
          else high = trial;
        }
        fill(false, high);
        if (value) fill(false);
      }
      if (value && to) fill(true);
      if (from || (value && to)) {
        jumps[f.id] = { from, to: value ? to : undefined };
        if (!out.length || f.w < 170)
          warnings.push({
            page,
            id: f.id,
            msg: "Check continuation label space",
          });
      }
      previous = page;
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
  return { pieces, warnings, roots, leftovers, jumps };
}
