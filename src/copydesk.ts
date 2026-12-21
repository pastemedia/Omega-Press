import { Frame, Issue } from "./model";
import { setRun } from "./type";
import { rankHeadlines } from "./pro";
// Chromium shapes each candidate line with the selected typeface. Runs are never split inside a word.
export function composeLines(f: Frame, d: Issue) {
  if (f.next || f.marks?.length || f.drop || f.text.length > 50000)
    throw Error(
      "Use an unlinked plain story under 50,000 characters without drop caps.",
    );
  const width = (f.w - 2 * f.border - (f.cols - 1) * d.gap) / f.cols;
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font =
    (f.italic ? "italic " : "") +
    (f.bold ? "700 " : "400 ") +
    f.size +
    "pt " +
    JSON.stringify(f.font) +
    ', "Noto Serif Bengali", "Noto Sans Meetei Mayek", serif';
  ctx.letterSpacing = (f.tracking || 0) + "px";
  ctx.wordSpacing = (f.wordSpace || 0) + "px";
  ctx.fontKerning = f.kern === false ? "none" : "normal";
  return f.text
    .split("\n")
    .map((line) => {
      const parts = line.match(/\S+\s*/gu) || [];
      if (parts.length < 2 || /^\s/.test(line)) return line;
      const n = parts.length,
        cost = new Array(n + 1).fill(Infinity),
        cuts = new Array(n);
      cost[n] = 0;
      for (let i = n - 1; i >= 0; i--) {
        let run = "";
        for (let j = i; j < n && j < i + 70; j++) {
          run += parts[j];
          const slack = 1 - ctx.measureText(run.trimEnd()).width / width;
          if (slack < 0 && i !== j) break;
          const penalty =
            j === n - 1
              ? i === j && n > 2
                ? 0.42
                : 0
              : Math.pow(Math.max(0, slack), 2);
          if (cost[j + 1] + penalty < cost[i]) {
            cuts[i] = j + 1;
            cost[i] = cost[j + 1] + penalty;
          }
        }
      }
      const out = [];
      for (let i = 0; i < n; i = cuts[i])
        out.push(parts.slice(i, cuts[i]).join("").trimEnd());
      return out.join("\n");
    })
    .join("\n");
}
export function grepStyle(f: Frame, matches: number[][], name: string) {
  let marks = f.marks || [];
  for (const [start, end] of matches)
    marks = setRun(marks, { type: "character", name, start, end });
  return marks;
}
export function analyse(body: string) {
  const tokens = body.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  const scores = Object.entries({
    Sport: ["football", "match", "league", "team", "goal"],
    Business: ["price", "business", "market", "economy", "revenue"],
    Health: ["health", "hospital", "patient", "medical"],
    Education: ["school", "exam", "student", "college"],
    Government: ["minister", "government", "assembly", "election"],
  })
    .map(([name, list]) => ({
      name,
      hits: tokens.filter((w) => list.includes(w)).length,
    }))
    .sort((a, b) => b.hits - a.hits);
  const phrases = rankHeadlines(body).split("\n").filter(Boolean);
  const sentences = body.split(/(?<=[.!?।꯫])\s+/u);
  const summary = sentences
    .map((s, i) => ({ s, i, n: phrases.filter((p) => s.includes(p)).length }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 2)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s)
    .join(" ");
  return {
    category: scores[0].hits ? scores[0].name : "General",
    phrases,
    summary,
    key: tokens.join(" "),
  };
}
export const screenDefaults = {
  active: false,
  lpi: 60,
  angles: [15, 75, 0, 45],
  compensation: 0,
  black: 0,
  mirror: false,
  negative: false,
};
export function translate(s: string, raw: string, reverse: boolean) {
  const data = JSON.parse(raw);
  if (!data.source || !data.from || !data.to || !data.pairs)
    throw Error("Supply source, from, to and pairs.");
  const pairs = Object.entries(data.pairs)
    .map(([k, v]) => {
      if (!k || !v || typeof v !== "string") throw Error("Empty mapping");
      return reverse ? [v, k] : [k, v];
    })
    .sort((a, b) => b[0].length - a[0].length);
  if (
    new Set(pairs.map((v) => v[0])).size !== pairs.length ||
    pairs.length > 8192
  )
    throw Error("Ambiguous or oversized mapping");
  let out = "";
  for (let i = 0; i < s.length;) {
    const pair = pairs.find(([k]) => s.startsWith(k, i));
    if (pair) {
      out += pair[1];
      i += pair[0].length;
    } else if (/\s/.test(s[i])) out += s[i++];
    else throw Error("No mapping at position " + (i + 1));
  }
  return { text: out, font: reverse ? data.from : data.to };
}
// Phonetic input of isolated Meetei Mayek keys, with uppercase finals.
export function phonetic(s: string) {
  const map: Record<string, string> = {
    kh: "ꯈ",
    ng: "ꯉ",
    th: "ꯊ",
    ch: "ꯆ",
    ph: "ꯐ",
    jh: "ꯓ",
    gh: "ꯘ",
    dh: "ꯙ",
    bh: "ꯚ",
    k: "ꯀ",
    s: "ꯁ",
    l: "ꯂ",
    m: "ꯃ",
    p: "ꯄ",
    n: "ꯅ",
    t: "ꯇ",
    w: "ꯋ",
    y: "ꯌ",
    h: "ꯍ",
    u: "ꯎ",
    i: "ꯏ",
    a: "ꯑ",
    g: "ꯒ",
    r: "ꯔ",
    b: "ꯕ",
    j: "ꯖ",
    d: "ꯗ",
    K: "ꯛ",
    L: "ꯜ",
    M: "ꯝ",
    P: "ꯞ",
    N: "ꯟ",
    T: "ꯠ",
    NG: "ꯡ",
    I: "ꯢ",
    aa: "ꯥ",
    ee: "ꯤ",
    oo: "ꯨ",
    ei: "ꯩ",
    ou: "ꯧ",
    e: "ꯦ",
    o: "ꯣ",
    ".": "꯫",
  };
  return s.replace(
    /NG|kh|ng|th|ch|ph|jh|gh|dh|bh|aa|ee|oo|ei|ou|./gu,
    (k) => map[k] ?? k,
  );
}
export function missing(f: Frame) {
  const c = document.createElement("canvas").getContext("2d")!;
  function pixels(s: string) {
    c.clearRect(0, 0, 90, 80);
    c.font = "36px " + JSON.stringify(f.font);
    c.fillText(s, 2, 48);
    return c.getImageData(0, 0, 90, 80).data;
  }
  const tofu = pixels("\u{10FFFF}");
  return [...new Set(f.text)]
    .filter((s) => !/\s/u.test(s))
    .slice(0, 500)
    .filter((s) => pixels(s).every((v, i) => tofu[i] === v))
    .join(" ");
}
