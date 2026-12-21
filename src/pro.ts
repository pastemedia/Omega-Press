import { unzipSync, strFromU8 } from "fflate";
import { Issue, Frame, Page, frame, styles, id, W, H } from "./model";
import { compose } from "./layout";

export async function word(file: File) {
  if (file.size > 64 * 1024 * 1024) throw Error("Word document exceeds 64 MB.");
  if (file.name.toLowerCase().endsWith(".txt")) return file.text();
  const key = "word/document.xml";
  const xml = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (a) => a.name === key && a.originalSize < 12e6,
  })[key];
  if (!xml)
    throw Error("Choose a .docx file with up to 12 MB of document text.");
  const d = new DOMParser().parseFromString(strFromU8(xml), "application/xml");
  const paras = Array.from(d.getElementsByTagNameNS("*", "p"));
  if (!paras.length) throw Error("No paragraphs found in the document.");
  return paras
    .map((p) =>
      Array.from(p.getElementsByTagNameNS("*", "*"))
        .map((n) =>
          n.localName === "t"
            ? n.textContent
            : n.localName === "tab"
              ? "\t"
              : ["br", "cr"].includes(n.localName)
                ? "\n"
                : "",
        )
        .join(""),
    )
    .join("\n");
}

// Character readings from the supplied SHREE-MAN7 subset. Keep unknowns visible.
const codes =
  " \"#&'()*,-.0123456789;=>@ABCEGHJKPQRUWX[\\giklotvxyz}¡¢£¤¥«¬®¯±³´µ¶¸¹ºÀÁÂÃÄÅÇÈÊÌÎÑÒÔÕ×ÙÚÛßàáãåæçèëìíîïóôõöøúûüþœšƒ–‘’‚”•‰‹™";
const values = [
  " ",
  "অ",
  "ঈ",
  "এ",
  "ঐ",
  "(",
  ")",
  "ও",
  ",",
  "-",
  ".",
  "০",
  "১",
  "২",
  "৩",
  "৪",
  "৫",
  "৬",
  "৭",
  "৮",
  "৯",
  "ৎ",
  "থ",
  "ন",
  "ন্",
  "ক",
  "ক্ক",
  "ষ্ট",
  "ক্র",
  "গ্ন",
  "ক্",
  "খ",
  "গ",
  "গু",
  "ঘ",
  "ঙ",
  "ঙ্গ",
  "চ",
  "স",
  "ি",
  "জ",
  "ঞ্জ",
  "ট",
  "ঠ",
  "ড",
  "ণ",
  "ত",
  "ন্ত",
  "ত্র",
  "ত্র",
  "ত্ত",
  "ং",
  "",
  "র্",
  "ফ",
  "ব",
  "ন্",
  "ব্",
  "ব্",
  "ভ",
  "র",
  "ত্তি",
  "ম",
  "ম্",
  "ম্ন",
  "র্ম",
  "্য",
  "র",
  "ল",
  "ল্ল",
  "ল্ড",
  "ল্",
  "্ল",
  "ন্ন",
  "শ",
  "শু",
  "ষ",
  "ষ্ট",
  "ষু",
  "স",
  "স্",
  "হ",
  "হ্",
  "হ্ম",
  "হু",
  "ল্প",
  "য",
  "ক্ষ",
  "প্র",
  "া",
  "ছ",
  "ী",
  "ু",
  "ু",
  "্ত",
  "ূ",
  "ে",
  "ে",
  "ৈ",
  "ৈ",
  "ৌ",
  "ফ",
  "্",
  "্ত",
  "ি",
  "্র",
  "।",
  "্",
  "ই",
  "্",
  "পু",
  "প",
  "দ",
  "ঃ",
  "‘",
  "’",
  "ৃ",
  "ম্",
  "ন্",
  "দ্র",
  "ধ",
  "য়",
];
export function convert(input: string) {
  if (!input.trim()) return { out: input, unknown: "" };
  let out = "",
    unmapped = new Set<string>();
  for (const ch of input) {
    const i = codes.indexOf(ch);
    if (i < 0 && !/[\s\u0980-\u09ff]/u.test(ch)) unmapped.add(ch);
    out += values[i] ?? ch;
  }
  out = out
    .replace(/([িেৈ])([ক-হড়ঢ়য়ৰৱ](?:্[ক-হড়ঢ়য়ৰৱ])*)/gu, "$2$1")
    .replace(/([ক-হড়ঢ়য়ৰৱ](?:্[ক-হড়ঢ়য়ৰৱ])*)([িীুূেৈা]?)র্(?![ক-হ])/gu, "র্$1$2")
    .replaceAll("অা", "আ")
    .replaceAll("হই", "ই")
    .replaceAll("ডই", "উ")
    .replaceAll("ো", "ো")
    .normalize("NFC");
  return { out, unknown: Array.from(unmapped).join(" ") };
}
export function fitFrame(
  d: Issue,
  f: Frame,
  headline = f.label === "Headline",
) {
  if (f.kind !== "Text" || f.locked || !f.text.trim()) return f;
  const frames = d.pages.flatMap((p) => p.frames);
  const chain = new Set([f.id]);
  let next = f.next;
  while (next && !chain.has(next)) {
    chain.add(next);
    next = frames.find((a) => a.id === next)?.next || "";
  }
  const pages = d.pages.map((p) => ({
    ...p,
    frames: p.frames.filter(
      (a) => chain.has(a.id) || a.kind !== "Text" || a.label === "Caption",
    ),
  }));
  let low = headline ? 10 : 8,
    high = headline ? 96 : Math.max(16, f.size),
    best = low;
  const check = (size: number) =>
    compose({
      ...d,
      pages: pages.map((p) => ({
        ...p,
        frames: p.frames.map((a) => (a.id === f.id ? { ...a, size } : a)),
      })),
    }).leftovers[f.id];
  if (check(low)) return { ...f, size: low };
  while (high - low >= 0) {
    const size = Math.floor((low + high) * 2) / 4;
    if (check(size)) high = size - 0.25;
    else {
      best = size;
      low = size + 0.25;
    }
  }
  return { ...f, size: best };
}
export function fitPage(d: Issue, p: Page) {
  return {
    ...p,
    frames: p.frames.map((a) =>
      ["Headline", "Article", "Text"].includes(a.label) ? fitFrame(d, a) : a,
    ),
  };
}
export async function readPicture(file: File) {
  const url = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  if (!/^data:image\/(jpeg|png);base64,/.test(url))
    throw Error("Select JPEG or PNG photos.");
  const img = new Image();
  img.src = url;
  await img.decode();
  return { url, iw: img.naturalWidth, ih: img.naturalHeight, photo: id() };
}
export function autoLayout(
  d: Issue,
  input: string,
  pictures: Awaited<ReturnType<typeof readPicture>>[] = [],
  font = styles.Body.font,
) {
  const W = d.width || 1440,
    H = d.height || 1920;
  const stories = input
    .trim()
    .split(/^---\s*$/m)
    .map((t) => t.trim())
    .filter(Boolean);
  const m = d.margin,
    g = d.gap,
    w = W - 2 * m,
    h = H - 2 * m;
  const pages: Page[] = [];
  const perPage = Math.max(1, Math.min(3, Math.floor((h - 85) / 210)));
  for (let i = 0; i < stories.length; i += perPage) {
    const list = stories.slice(i, i + perPage),
      weights = list.map((t) => Math.sqrt(Math.max(300, t.length)));
    let y = m + 85;
    const frames = [
      frame("Text", m, m, w, 55, {
        ...styles.Headline,
        label: "Running title",
        text: d.title,
        size: 24,
      }),
      frame("Text", m, m + 50, w, 25, {
        ...styles.Furniture,
        label: "Folio",
        text: "{{date}}     •     {{edition}}     •     {{page}}",
      }),
    ];
    list.forEach((s, j) => {
      const [title, ...rest] = s.split("\n"),
        row =
          200 +
          ((h - 90 - 200 * list.length) * weights[j]) /
            weights.reduce((u, v) => u + v, 0);
      frames.push(
        frame("Rule", m, y, w, 2, { fill: "#182637" }),
        frame("Text", m, y + 8, w, 76, {
          ...styles.Headline,
          label: "Headline",
          text: title,
          font,
        }),
        frame("Text", m, y + 91, w, row - 105, {
          label: "Article",
          font,
          text: rest.join("\n").trim(),
          cols: Math.min(
            d.columns,
            Math.max(
              3,
              Math.ceil(rest.join("").length / Math.max(300, (row - 105) * 2)),
            ),
          ),
          black: true,
        }),
      );
      const photo = pictures[i + j];
      if (photo) {
        const n = frames.at(-1)!.cols,
          count = Math.max(1, Math.floor(n / 2)),
          width = ((w + g) * count) / n - g;
        frames.push(
          frame(
            "Photo",
            m + w - width,
            y + 91,
            width,
            Math.min((row - 105) * 0.55, (width * photo.ih) / photo.iw),
            {
              label: "Photograph",
              photo: photo.photo,
              iw: photo.iw,
              ih: photo.ih,
              gutter: Math.min(6, g),
            },
          ),
        );
      }
      y += row;
    });
    const p = { id: id(), label: "News", frames };
    const draft = { ...d, pages: [p] };
    pages.push(fitPage(draft, p));
  }
  // Continue oversized stories onto additional pages without discarding copy.
  const result: Page[] = [];
  for (const p of pages) {
    result.push(p);
    for (const root of p.frames.filter((f) => f.label === "Article")) {
      let tail = root;
      const chain = [p];
      for (let j = 0; j < 30; j++) {
        const excess = compose({ ...d, pages: chain }).leftovers[root.id];
        if (!excess) break;
        const cont = frame("Text", m, m + 78, w, h - 78, {
          cols: d.columns,
          label: "Continuation",
          font,
          size: 12,
          black: true,
        });
        tail.next = cont.id;
        tail = cont;
        const page = {
          id: id(),
          label: "Continued",
          frames: [
            frame("Text", m, m, w, 64, {
              ...styles.Headline,
              label: "Folio",
              text: "Continued   •   {{page}}",
            }),
            cont,
          ],
        };
        result.push(page);
        chain.push(page);
      }
    }
  }
  return result;
}
export function master(d: Issue, p: Page, label: string, replace = "") {
  const selected = p.frames.filter(
    (f) =>
      !f.masterItem &&
      (f.locked ||
        [
          "Running title",
          "Masthead",
          "Folio",
          "Publication details",
          "Date",
          "Tagline",
          "Kicker",
          "Image masthead",
        ].includes(f.label)),
  );
  if (!selected.length)
    throw Error("Lock the frames you want to repeat first.");
  const item: Page = {
    id: replace || id(),
    label,
    frames: selected.map((f) => ({
      ...f,
      id: id(),
      next: "",
      locked: true,
      masterItem: true,
    })),
  };
  return {
    ...d,
    masters: [...(d.masters || []).filter((m) => m.id !== item.id), item],
    pages: d.pages.map((q) =>
      q.master === item.id ? applyMaster(q, item) : q,
    ),
  };
}
export function applyMaster(p: Page, m?: Page) {
  return {
    ...p,
    master: m?.id,
    frames: [
      ...(m?.frames || []).map((f) => ({ ...f, id: id() })),
      ...p.frames.filter((f) => !f.masterItem),
    ],
  };
}
export async function enhance(data: string) {
  const img = new Image();
  img.src = data;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, c.width, c.height),
    a = px.data,
    h = new Uint32Array(256);
  for (let i = 0; i < a.length; i += 4)
    h[Math.round(a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114)]++;
  let lo = 0,
    hi = 255,
    n = a.length / 800;
  for (let sum = 0; lo < 90 && (sum += h[lo]) < n; lo++) {}
  for (let sum = 0; hi > 165 && (sum += h[hi]) < n; hi--) {}
  for (let i = 0; i < a.length; i += 4)
    for (let k = 0; k < 3; k++) a[i + k] = ((a[i + k] - lo) * 255) / (hi - lo);
  ctx.putImageData(px, 0, 0);
  return { url: c.toDataURL("image/png"), iw: c.width, ih: c.height };
}
// Extract headline candidates with a graph of sentence similarity.
export function rankHeadlines(text: string) {
  const parts = text
    .split(/[.!?।\n]+/u)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 90);
  const terms = parts.map(
    (s) => new Set(s.toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,}/gu) || []),
  );
  const edges = terms.map((a, i) =>
    terms.map((b, j) =>
      i === j
        ? 0
        : [...a].filter((w) => b.has(w)).length /
          Math.max(1, Math.sqrt(a.size * b.size)),
    ),
  );
  const norm = edges.map((e) => e.reduce((a, b) => a + b, 0) || 1);
  let score = terms.map(() => 1);
  for (let n = 0; n < 12; n++)
    score = terms.map(
      (_, i) =>
        0.15 +
        0.85 * edges[i].reduce((v, w, j) => v + (w * score[j]) / norm[j], 0),
    );
  return [
    ...new Set(
      parts
        .map((t, i) => ({ t, rank: score[i] + 0.15 / (i + 1) }))
        .sort((a, b) => b.rank - a.rank)
        .map(({ t }) =>
          t
            .split(/[,;:–—]/)
            .sort((a, b) => b.length - a.length)[0]
            .trim()
            .split(/\s+/)
            .slice(0, 12)
            .join(" "),
        ),
    ),
  ]
    .slice(0, 3)
    .join("\n");
}
