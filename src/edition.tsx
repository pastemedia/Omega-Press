import { rebase } from "./type";
import React, { useState, useEffect } from "react";
import { Issue, Frame, Page } from "./model";

export function parsePages(value: string, count: number) {
  const pages = new Set<number>();
  for (const part of value.split(",")) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(part);
    if (!match) return [];
    const a = Number(match[1]),
      b = Number(match[2] || a);
    if (a < 1 || a > b || b > count) return [];
    for (let i = a; i <= b; i++) pages.add(i - 1);
  }
  return [...pages].sort((a, b) => a - b);
}

// Keep the complete source text on the first surviving frame of each thread.
export function removePage(doc: Issue, page: Page) {
  const all = doc.pages.flatMap((p) => p.frames);
  const removed = new Set(page.frames.map((f) => f.id));
  const map = new Map(all.map((f) => [f.id, f]));
  const incoming = new Set(all.map((f) => f.next));
  const edits = new Map<string, Frame>();
  for (const root of all) {
    if (incoming.has(root.id) || !root.next) continue;
    let f: Frame | undefined = root;
    const chain: Frame[] = [],
      seen = new Set<string>();
    while (f && !seen.has(f.id)) {
      seen.add(f.id);
      if (!removed.has(f.id)) chain.push(f);
      f = map.get(f.next);
    }
    if (chain.length !== seen.size)
      chain.forEach((a, i) =>
        edits.set(a.id, {
          ...a,
          text: i === 0 ? root.text : a.text,
          marks: i === 0 ? root.marks : a.marks,
          next: chain[i + 1]?.id || "",
        }),
      );
  }
  return {
    ...doc,
    pages: doc.pages
      .filter((p) => p !== page)
      .map((p) => ({
        ...p,
        frames: p.frames.map((a) => edits.get(a.id) || a),
      })),
  };
}
type Props = {
  doc: Issue;
  index: number;
  change: (doc: Issue) => void;
  select: (n: number, key?: string) => void;
};
export function Find({ doc, index, change, select }: Props) {
  const [term, Q] = useState(""),
    [sub, R] = useState(""),
    [exact, E] = useState(false),
    [one, O] = useState(false),
    [message, M] = useState("");
  const hits: { frame: Frame; page: number; at: number; value: string }[] = [];
  if (term) {
    const pattern = new RegExp(
      term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      exact ? "gu" : "giu",
    );
    doc.pages.forEach((page, i) => {
      if (one && i !== index) return;
      for (const frame of page.frames) {
        if (!["Text", "Table"].includes(frame.kind)) continue;
        for (const m of frame.text.matchAll(pattern)) {
          hits.push({ frame, page: i, at: m.index!, value: m[0] });
        }
      }
    });
  }
  const editable = hits.filter((h) => !h.frame.locked && !h.frame.masterItem);
  function apply(rows: typeof hits) {
    const groups = new Map<Frame, typeof hits>();
    for (const h of rows) {
      if (!groups.has(h.frame)) groups.set(h.frame, []);
      groups.get(h.frame)!.push(h);
    }
    const pages = doc.pages.map((p) => ({
      ...p,
      frames: p.frames.map((f) => {
        const items = groups.get(f);
        if (!items) return f;
        let start = 0,
          text = "";
        for (const h of items) {
          text += f.text.slice(start, h.at) + sub;
          start = h.at + h.value.length;
        }
        let marks = f.marks,
          original = f.text;
        for (const h of [...items].reverse()) {
          const next =
            original.slice(0, h.at) +
            sub +
            original.slice(h.at + h.value.length);
          marks = rebase(marks, original, next);
          original = next;
        }
        return { ...f, text: text + f.text.slice(start), marks };
      }),
    }));
    change({ ...doc, pages });
    M(
      "Replaced " +
        rows.length +
        " occurrence" +
        (rows.length === 1 ? "" : "s") +
        ". Close this window and use Ctrl+Z to undo.",
    );
  }
  return (
    <div className="find">
      <div className="pair">
        <label>
          Find
          <input
            autoFocus
            value={term}
            onChange={(e) => {
              Q(e.target.value);
              M("");
            }}
          />
        </label>
        <label>
          Replace with
          <input value={sub} onChange={(e) => R(e.target.value)} />
        </label>
      </div>
      <div className="row">
        <label className="check">
          <input type="checkbox" checked={exact} onChange={() => E(!exact)} />
          Match case
        </label>
        <label className="check">
          <input type="checkbox" checked={one} onChange={() => O(!one)} />
          Starts on this page
        </label>
        <button
          className="primary"
          disabled={!editable.length}
          onClick={() => apply(editable)}
        >
          Replace all ({editable.length})
        </button>
      </div>
      <small>
        {message ||
          "Linked stories are listed on their starting page. Locked and master text are read-only."}
      </small>
      <strong>
        {hits.length} matches {hits.length > 100 ? "· showing first 100" : ""}
      </strong>
      <div className="matches">
        {hits.slice(0, 100).map(({ frame, page, at, value }, i) => (
          <div className="hit" key={i}>
            <button onClick={() => select(page, frame.id)}>
              <small>
                Page {page + 1} · {frame.label}
              </small>
              <span>
                {frame.text.slice(Math.max(0, at - 32), at)}
                <mark>{value}</mark>
                {frame.text.slice(at + value.length, at + value.length + 44)}
              </span>
            </button>
            <button
              disabled={frame.locked || frame.masterItem}
              onClick={() => apply([hits[i]])}
            >
              {frame.locked || frame.masterItem ? "Locked" : "Replace"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function InkMap({ plates, limit }: { plates: string[]; limit: number }) {
  const [map, set] = useState({ src: "", peak: 0, percent: "", error: "" });
  useEffect(() => {
    let active = true;
    set({ src: "", peak: 0, percent: "", error: "" });
    Promise.all(
      plates.map(async (url) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return image;
      }),
    )
      .then((images) => {
        if (!active) return;
        const c = document.createElement("canvas"),
          ctx = c.getContext("2d", { willReadFrequently: true })!;
        const w = (c.width = images[0].naturalWidth),
          h = (c.height = images[0].naturalHeight);
        const total = new Uint16Array(w * h);
        for (const img of images) {
          ctx.drawImage(img, 0, 0);
          const data = ctx.getImageData(0, 0, w, h).data;
          for (let i = 0; i < total.length; i++) total[i] += 255 - data[4 * i];
        }
        const out = ctx.createImageData(w, h);
        let peak = 0,
          over = 0;
        for (let i = 0; i < total.length; i++) {
          const value = (total[i] * 100) / 255;
          peak = Math.max(peak, value);
          const red = value > limit;
          if (red) over++;
          const shade = 255 - Math.min(190, value * 1.3);
          out.data[i * 4] = red ? 235 : shade;
          out.data[i * 4 + 1] = red ? 36 : shade;
          out.data[i * 4 + 2] = red ? 49 : shade;
          out.data[i * 4 + 3] = 255;
        }
        ctx.putImageData(out, 0, 0);
        set({
          src: c.toDataURL(),
          peak: Math.round(peak),
          percent: ((100 * over) / total.length).toFixed(3),
          error: "",
        });
      })
      .catch(() => {
        if (active)
          set((v) => ({
            ...v,
            error: "Cannot read the four separation previews.",
          }));
      });
    return () => {
      active = false;
    };
  }, [plates, limit]);
  return map.src ? (
    <>
      <img className="plate" src={map.src} />
      <strong className="inkStats">
        Peak {map.peak}% · {map.percent}% of page above {limit}%
      </strong>
      <small>
        Red highlights combined C + M + Y + K above your limit. This 72 dpi
        estimate can miss small details. Verify the full-resolution PDF before
        printing.
      </small>
    </>
  ) : (
    <p>{map.error || "Measuring ink coverage…"}</p>
  );
}
