import { frame, id, Issue, Page, Frame, fonts } from "./model";
import { compose } from "./layout";
import { fitFrame, autoLayout } from "./pro";
import { fontFor } from "./mayek";
import { convert } from "./desk";
import { rgb } from "./production";
export function verified(text: string, font: string, raw: string) {
  const m = JSON.parse(raw);
  if (!Array.isArray(m.tests) || !m.tests.length || m.tests.length > 1000)
    throw Error("Supply approved [legacy, Unicode] test pairs in tests.");
  const seen = new Set<string>();
  const keys = Object.keys(m.pairs || {}).sort((a, b) => b.length - a.length);
  for (const test of m.tests) {
    if (
      !Array.isArray(test) ||
      test.length !== 2 ||
      test.some((v) => typeof v !== "string" || !v.trim()) ||
      convert(test[0], font, raw) !== test[1].normalize("NFC")
    )
      throw Error("Reference sample failed. Check the font and mapping.");
    for (let i = 0; i < test[0].length;) {
      const k = keys.find((k) => test[0].startsWith(k, i));
      if (k) seen.add(k);
      i += k?.length || 1;
    }
  }
  if (keys.some((k) => !seen.has(k)))
    throw Error("Cover every mapping key in the approved samples.");
  const output = convert(text, font, raw);
  if (!/[ঀ-৿ꯀ-꯿]/u.test(output)) throw Error("No Manipuri Unicode output.");
  return output;
}
export function limitInk(ch: number[], limit: number) {
  const k = Math.min(ch[3], limit),
    cmy = ch.slice(0, 3),
    sum = cmy.reduce((a, b) => a + b, 0);
  return [
    ...cmy.map((v) => Math.floor(v * Math.min(1, (limit - k) / (sum || 1)))),
    k,
  ];
}
export function inkPage(p: Page, limit: number) {
  return {
    ...p,
    frames: p.frames.map((f) => {
      if (f.locked || f.masterItem || f.spot) return f;
      const a = { ...f };
      for (const key of ["processFill", "processInk"] as const) {
        const v = f[key];
        if (v && v.reduce((a, b) => a + b, 0) > limit) {
          const next = limitInk(v, limit);
          a[key] = next;
          a[key === "processFill" ? "fill" : "ink"] = rgb(next);
        }
      }
      return a;
    }),
  };
}
export function optimize(doc: Issue, f: Frame) {
  if (
    f.kind !== "Text" ||
    !f.text.trim() ||
    f.next ||
    f.marks?.length ||
    /shree|ratha/i.test(f.font)
  )
    throw Error("Choose an unlinked, plain Unicode story.");
  const text = f.text,
    canvas = document.createElement("canvas").getContext("2d")!;
  canvas.font = (f.bold ? "bold " : "") + f.size + 'pt "' + f.font + '",serif';
  const width = (f.w - 2 * f.border - (f.cols - 1) * doc.gap) / f.cols;
  const lines = text.split("\n").map((l) =>
    l
      .trim()
      .split(/\s+/)
      .map((w) => canvas.measureText(w).width),
  );
  const gap = canvas.measureText(" ").width;
  let best = Infinity,
    choice: Frame | undefined;
  for (const wordSpace of [0, -0.25, 0.25, -0.5, 0.5, -0.75, 0.75]) {
    let cost = Math.abs(wordSpace) * 0.02;
    for (const words of lines) {
      let n = 0,
        len = 0;
      for (const w of words) {
        if (n && len + gap + wordSpace + w > width) {
          cost += Math.pow((width - len) / Math.max(1, n - 1) / gap, 2);
          n = 0;
          len = 0;
        }
        len += (n ? gap + wordSpace : 0) + w;
        n++;
      }
      if (n === 1 && words.length > 1) cost += 9;
    }
    if (cost >= best) continue;
    const a: Frame = {
      ...f,
      wordSpace,
      align: "justify",
      lastLine: "auto",
      composeMode: "pretty",
      kern: true,
      avoidSingles: true,
      strictBreak: true,
    };
    const page = doc.pages.find((p) => p.frames.includes(f))!;
    if (
      compose({
        ...doc,
        pages: [{ ...page, frames: page.frames.map((v) => (v === f ? a : v)) }],
      }).leftovers[a.id]
    )
      continue;
    best = cost;
    choice = a;
  }
  if (!choice)
    throw Error("All spacing options overflow. Enlarge or link the frame.");
  return choice;
}
export function plan(doc: Issue, order: number[]) {
  const ready = (doc.queue || []).filter((s) => s.state === "Approved");
  if (
    !ready.length ||
    order.length !== ready.length ||
    new Set(order).size !== ready.length ||
    order.some((i) => !Number.isInteger(i) || !ready[i])
  )
    throw Error("Expected each approved story number exactly once.");
  if (
    ready.some(
      (s) =>
        !s.body.trim() ||
        !s.title.trim() ||
        /^---\s*$/m.test(s.body) ||
        /[\r\n]/.test(s.title),
    )
  )
    throw Error("Check headlines and remove standalone --- separators.");
  const pages = autoLayout(
    doc,
    order.map((i) => ready[i].title + "\n" + ready[i].body).join("\n---\n"),
  );
  if (
    pages.flatMap((p) => p.frames).filter((f) => f.label === "Article")
      .length !== ready.length
  )
    throw Error("Check story boundaries.");
  return {
    ...doc,
    pages: [...doc.pages, ...pages],
    queue: doc.queue!.map((s) =>
      s.state === "Approved" ? { ...s, state: "Placed" } : s,
    ),
  };
}
export function advert(
  doc: Issue,
  title: string,
  body: string,
  accent: string,
): Page {
  if (!title.trim() || !body.trim())
    throw Error("Enter the advertiser and approved offer.");
  const luminance = [1, 3, 5]
    .map((i) => parseInt(accent.slice(i, i + 2), 16) / 255)
    .map((v) =>
      v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4),
    );
  if (
    0.2126 * luminance[0] + 0.7152 * luminance[1] + 0.0722 * luminance[2] >
    0.18
  )
    throw Error("Choose a darker colour for legible white type.");
  const m = doc.margin,
    w = (doc.width || 1440) - 2 * m,
    h = (doc.height || 1920) - 2 * m;
  const box = frame("Box", m, m, w, h, {
    fill: accent,
    wrap: false,
    label: "Ad background",
  });
  const banner = frame("Box", m + w * 0.05, m + h * 0.35, w * 0.9, h * 0.55, {
    fill: "#ffffff",
    wrap: false,
    label: "Ad panel",
  });
  const group = id();
  const frames = [
    box,
    banner,
    ...[title, body, "ADVERTISEMENT"].map((text, i) =>
      frame(
        "Text",
        m + w * 0.09,
        m + h * [0.06, 0.39, 0.925][i],
        w * 0.82,
        h * [0.24, 0.46, 0.05][i],
        {
          ...doc.styles.Headline,
          font: fontFor(text, fonts[1]),
          ink: i === 1 ? accent : "#ffffff",
          bold: i !== 1,
          wrap: false,
          text,
          label: ["Advertiser", "Offer", "Ad notice"][i],
          balance: true,
        },
      ),
    ),
  ];
  const p = { id: id(), label: "Display ad", stage: "Review", frames };
  p.frames = frames.map((f) => ({
    ...fitFrame({ ...doc, pages: [p] }, f, true),
    ...(f.label === "Ad notice"
      ? { size: Math.min(19, w / 20, h / 45), tracking: 2 }
      : {}),
    group,
  }));
  for (const a of p.frames.filter((v) => v.kind === "Text")) {
    const max = a.h;
    let lo = 1,
      hi = max;
    while (hi - lo > 2) {
      a.h = (lo + hi) / 2;
      if (compose({ ...doc, pages: [p] }).leftovers[a.id]) lo = a.h;
      else hi = a.h;
    }
    a.h = hi;
    a.y += (max - hi) / 2;
  }
  return p;
}
export function burst(points: number, inset: number) {
  return Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inset : 48,
      t = (i * Math.PI) / points;
    return [50 + r * Math.sin(t), 50 - r * Math.cos(t)];
  });
}
export async function tone(data: string, mid: number, sharp: number) {
  const img = new Image();
  img.src = data;
  await img.decode();
  const c = document.createElement("canvas"),
    w = (c.width = img.naturalWidth),
    h = (c.height = img.naturalHeight);
  if (w * h > 24000000) throw Error("Use images up to 24 megapixels.");
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, w, h),
    a = pixels.data,
    b = a.slice();
  for (let i = 0; i < b.length; i += 4)
    for (let j = i; j < i + 3; j++) {
      const edge =
        i < 4 * w ||
        i >= 4 * w * (h - 1) ||
        i % (4 * w) === 0 ||
        (i + 4) % (4 * w) === 0;
      const v =
        b[j] +
        (edge
          ? 0
          : sharp *
            (b[j] - (b[j - 4] + b[j + 4] + b[j - 4 * w] + b[j + 4 * w]) / 4));
      a[j] = 255 * Math.pow(Math.max(0, v / 255), 1 / mid);
    }
  ctx.putImageData(pixels, 0, 0);
  return c.toDataURL("image/png");
}
