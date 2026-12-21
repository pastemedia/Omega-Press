import { hyphenateSync } from "hyphen/en-us";
import type { Frame, Issue } from "./model";
const cache = new WeakMap<Issue, Map<string, string>>();
const words = /[\p{L}\p{M}\u200c\u200d]+/gu;
function dictionary(d: Issue) {
  let map = cache.get(d);
  if (map) return map;
  map = new Map();
  for (const item of (d.dictionary || "").split(/\s+/).filter(Boolean)) {
    const word = item.replaceAll("|", "");
    const boundaries = new Set(
      Array.from(new Intl.Segmenter("mni").segment(word), (s) => s.index),
    );
    let i = 0,
      result = "";
    for (const c of item) {
      if (c === "|") {
        if (i && boundaries.has(i) && !/[্꯭\u200d]$/u.test(result))
          result += "\u00ad";
      } else {
        i += c.length;
        result += c;
      }
    }
    map.set(word, result);
  }
  cache.set(d, map);
  return map;
}
// Only insert discretionary breaks in display runs, never in the saved copy.
export function composeRun(s: string, f: Frame, d: Issue) {
  if (!f.hyphenate || /shree|ratha/i.test(f.font)) return s;
  const approved = dictionary(d);
  return s.replace(
    words,
    (w) =>
      approved.get(w) ?? (/^[a-zA-Z]{6,64}$/.test(w) ? hyphenateSync(w) : w),
  );
}
export function review(s: string, d: Issue) {
  const approved = dictionary(d),
    flags: { i: number; word: string; reason: string; replace?: string }[] = [];
  const add = (i: number, word: string, reason: string, replace?: string) => {
    if (flags.length < 100) flags.push({ i, word, reason, replace });
  };
  for (const m of s.matchAll(words)) {
    const w = m[0],
      i = m.index!;
    if (!/[\u0980-\u09ff\uabc0-\uabff\uaae0-\uaaff]/u.test(w)) continue;
    if (/^[\p{M}]|[্꯭]$/u.test(w)) add(i, w, "Check detached sign");
    if (/[\u0980-\u09ff]/u.test(w) && /[\uabc0-\uabff]/u.test(w))
      add(i, w, "Mixed scripts");
    if (w !== w.normalize("NFC"))
      add(i, w, "Unicode normalization", w.normalize("NFC"));
    if (approved.size && !approved.has(w))
      add(i, w, "Outside house dictionary");
  }
  for (const m of s.matchAll(/([\p{L}\p{M}]+)[ \t]+\1(?=[\s।꯫.,]|$)/gu))
    add(m.index!, m[0], "Repeated word", m[1]);
  for (const m of s.matchAll(/ +[।꯫,!?]|[।꯫]{2,}|�/gu))
    add(m.index!, m[0], "Check punctuation or missing glyph");
  for (const line of (d.rules || "").split("\n")) {
    const [a, b] = line.split("=>").map((v) => v.trim());
    if (!a || !b) continue;
    for (
      let i = s.indexOf(a);
      i >= 0 && flags.length < 100;
      i = s.indexOf(a, i + a.length)
    )
      add(i, a, "House correction", b);
  }
  return flags.sort((a, b) => a.i - b.i);
}
