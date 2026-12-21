import { Issue, Frame, fonts, Page } from "./model";
import { compose } from "./layout";
export type Target = "mayek" | "bengali";
export type Action = Target | "latin" | "translate";
export const fontFor = (s: string, old: string) =>
  /[ꯀ-꯿]/u.test(s) ? fonts[3] : /[ঀ-৿]/u.test(s) ? fonts[2] : old;
export const legacy = (s: string) => /shree|ratha/i.test(s);
const fields = /({{(?:edition|date|page)}})/g;
export function split(text: string, max = 500) {
  const parts: string[] = [];
  while (text.length > max) {
    const left = text.slice(0, max + 1);
    const end = Math.max(left.lastIndexOf("\n"), left.lastIndexOf(" "));
    if (end < 1) throw Error("Break up the long word before processing.");
    parts.push(text.slice(0, end));
    text = text.slice(end + 1);
  }
  if (text.trim()) parts.push(text);
  return parts;
}
export type Term = { from: string; to: string };
export function house(text: string, terms: Term[]) {
  const replacements = new Map(
    terms.filter((t) => t.from && t.to).map((t) => [t.from, t.to]),
  );
  if (!replacements.size) return text;
  const keys = [...replacements.keys()]
    .sort((a, b) => b.length - a.length)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text.replace(
    new RegExp(
      "(?<![\\p{L}\\p{M}\\p{N}])(?:" +
        keys.join("|") +
        ")(?![\\p{L}\\p{M}\\p{N}])",
      "gu",
    ),
    (s) => replacements.get(s)!,
  );
}
export async function secondEdition(
  d: Issue,
  target: Target,
  convert: (items: string[]) => Promise<string[]>,
  terms: Term[],
) {
  const match = target === "mayek" ? /[ঀ-৿]/u : /[ꯀ-꯿]/u;
  const items = new Set<string>();
  let skipped = 0;
  const all = [...d.pages, ...(d.masters || [])];
  const eligible = (f: Frame) =>
    ["Text", "Table"].includes(f.kind) &&
    !legacy(f.font) &&
    !f.label.startsWith("Classified") &&
    match.test(f.text);
  for (const p of all)
    for (const f of p.frames) {
      if (legacy(f.font) && f.text) skipped++;
      if (eligible(f))
        for (const s of f.text.split(fields)) if (match.test(s)) items.add(s);
    }
  if (!items.size)
    throw Error(
      "No matching Unicode copy in this issue. Check the script direction.",
    );
  const list = [...items],
    output = await convert(list);
  if (
    output.length !== list.length ||
    output.some((v, i) => !v.trim() && list[i].trim())
  )
    throw Error("Incomplete conversion");
  const lookup = new Map(list.map((s, i) => [s, house(output[i], terms)]));
  let count = 0,
    styled = 0;
  function pages(rows: Page[]) {
    const converted = new Set<string>();
    const frames = new Map(
      rows.flatMap((p) => p.frames.map((f) => [f.id, f] as const)),
    );
    for (const f of frames.values())
      if (eligible(f)) {
        let next: Frame | undefined = f;
        while (next && !converted.has(next.id)) {
          converted.add(next.id);
          next = frames.get(next.next);
        }
      }
    return rows.map((p) => ({
      ...p,
      sealed: false,
      stage: "Draft",
      frames: p.frames.map((f) => {
        if (!converted.has(f.id)) return f;
        if (f.text) count++;
        if (f.marks?.length) styled++;
        const text = f.text
          .split(fields)
          .map((s) => lookup.get(s) ?? s)
          .join("");
        return {
          ...f,
          text,
          font: fonts[target === "mayek" ? 3 : 2],
          script:
            target === "mayek" ? ("mni-Mtei" as const) : ("mni-Beng" as const),
          marks: [],
        };
      }),
    }));
  }
  const doc = {
    ...d,
    edition:
      d.edition + " · " + (target === "mayek" ? "Meetei Mayek" : "Bengali"),
    pages: pages(d.pages),
    masters: pages(d.masters || []),
  };
  const result = compose(doc);
  return {
    doc,
    count,
    styled,
    skipped,
    overset: Object.keys(result.leftovers).length,
  };
}
export function audioCopy(doc: Issue) {
  return doc.pages.flatMap((p, i) =>
    p.frames
      .filter(
        (f) =>
          f.kind === "Text" &&
          !legacy(f.font) &&
          !f.masterItem &&
          f.text.trim() &&
          !["Folio", "Publication details", "Classified", "Furniture"].includes(
            f.label,
          ),
      )
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .flatMap((f) =>
        split(
          f.text
            .replaceAll("{{date}}", doc.date)
            .replaceAll("{{page}}", String(i + 1))
            .replaceAll("{{edition}}", doc.edition),
        ),
      ),
  );
}
export async function pcmChunks(
  input: Blob,
  handle: (pcm: string, i: number, count: number) => Promise<void>,
) {
  if (input.size > 128 * 1024 * 1024)
    throw Error("Use recordings under 128 MB.");
  const ctx = new OfflineAudioContext(1, 1, 16000);
  const audio = await ctx.decodeAudioData(await input.arrayBuffer());
  if (audio.duration > 1800) throw Error("Use recordings up to 30 minutes.");
  const pcm = new Float32Array(audio.length);
  for (let n = 0; n < audio.numberOfChannels; n++) {
    const channel = audio.getChannelData(n);
    for (let i = 0; i < pcm.length; i++)
      pcm[i] += channel[i] / audio.numberOfChannels;
  }
  for (let start = 0; start < pcm.length;) {
    let end = Math.min(start + 160000, pcm.length);
    if (end < pcm.length) {
      let quiet = Infinity;
      for (let j = end - 40000; j <= start + 160000 - 800; j += 400) {
        let power = 0;
        for (let k = j; k < j + 800; k++) power += pcm[k] * pcm[k];
        if (power < quiet) {
          end = j + 400;
          quiet = power;
        }
      }
    }
    const data = new Uint8Array(pcm.buffer, start * 4, (end - start) * 4);
    let str = "";
    for (let i = 0; i < data.length; i += 24576)
      str += btoa(String.fromCharCode(...data.subarray(i, i + 24576)));
    await handle(str, Math.round(start / 16000), Math.ceil(audio.duration));
    start = end;
  }
}
