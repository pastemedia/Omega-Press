import React, { useRef, useState } from "react";
import { Frame, Mark, Issue, fonts, Format, W, H, frame, id } from "./model";
import { paras, chars, selected, setRun } from "./type";
import { readPicture } from "./pro";
export function rgb(ch: number[]) {
  return (
    "#" +
    ch
      .slice(0, 3)
      .map((v) =>
        Math.round(255 * (1 - v / 100) * (1 - ch[3] / 100))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
export function Colour({
  f,
  patch,
}: {
  f: Frame;
  patch: (v: Partial<Frame>) => void;
}) {
  const [fill, F] = useState(f.kind === "Box" || f.kind === "Rule");
  const key = fill ? "processFill" : "processInk",
    ch = f[key] || [0, 0, 0, 100];
  const apply = (v: number[]) =>
    patch(
      fill
        ? { processFill: v, fill: rgb(v) }
        : { processInk: v, ink: rgb(v), black: false },
    );
  return (
    <details>
      <summary>Process colour · CMYK</summary>
      <div className="probox">
        <select
          aria-label="Colour target"
          value={fill ? "fill" : "ink"}
          onChange={(e) => F(e.target.value === "fill")}
        >
          <option value="ink">Text and stroke</option>
          <option value="fill">Fill</option>
        </select>
        <div className="pair">
          {["Cyan", "Magenta", "Yellow", "Black"].map((k, i) => (
            <label key={k}>
              {k} %
              <input
                type="number"
                min={0}
                max={100}
                value={ch[i]}
                onChange={(e) =>
                  apply(
                    ch.map((a, j) =>
                      i === j ? Math.min(100, Math.max(0, +e.target.value)) : a,
                    ),
                  )
                }
              />
            </label>
          ))}
        </div>
        <div className="row">
          <span style={{ width: 38, height: 24, background: rgb(ch) }} />
          <strong>{ch.reduce((a, b) => a + b)}% total</strong>
          <button onClick={() => apply([0, 0, 0, 100])}>100 K</button>
        </div>
        <small>
          {f[key]
            ? "Process values active for press export."
            : "Edit a percentage to activate."}{" "}
          Screen colour is approximate.
        </small>
      </div>
    </details>
  );
}
export function RunTools({
  draft,
  refBox,
  marks,
  update,
  doc,
  change,
}: {
  draft: string;
  refBox: React.RefObject<HTMLTextAreaElement | null>;
  marks: Mark[];
  update: (a: Mark[]) => void;
  doc: Issue;
  change: (d: Issue) => void;
}) {
  const [type, T] = useState<Mark["type"]>("paragraph"),
    [name, N] = useState(""),
    [style, S] = useState<Format>({}),
    [message, M] = useState("");
  const field = type === "paragraph" ? "paragraphs" : "characters";
  const entries = { ...(type === "paragraph" ? paras : chars), ...doc[field] };
  function apply(key: string) {
    const box = refBox.current!;
    const area = selected(draft, box.selectionStart, box.selectionEnd, type);
    if (area.end <= area.start) return M("Select text in the story first.");
    if (/{{(date|page|edition)}}/.test(draft))
      return M("Automatic fields support frame styles only.");
    update(setRun(marks, { ...area, type, name: key }));
    box.focus();
    box.setSelectionRange(area.start, area.end);
    M((key || "Cleared style") + " · " + area.start + "–" + area.end);
  }
  return (
    <div className="probox">
      <div className="row">
        <select
          aria-label="Style category"
          value={type}
          onChange={(e) => {
            T(e.target.value as Mark["type"]);
            N("");
            S({});
          }}
        >
          <option value="paragraph">Paragraph</option>
          <option value="character">Character</option>
        </select>
        <select
          aria-label="Named style"
          value={name}
          onChange={(e) => {
            const k = e.target.value;
            N(k);
            S(entries[k] || {});
          }}
        >
          <option value="">Choose or create…</option>
          {Object.keys(entries).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <button
          disabled={!Object.hasOwn(entries, name)}
          onClick={() => apply(name)}
        >
          Apply style
        </button>
        <button onClick={() => apply("")}>Clear</button>
      </div>
      <small>
        {message ||
          "Select words or place the cursor in a paragraph, then choose and apply a style."}
      </small>
      <details>
        <summary>Define or update a named style</summary>
        <div className="pair">
          <input
            placeholder="Style name"
            value={name}
            onChange={(e) => N(e.target.value)}
          />
          <select
            aria-label="Style font"
            value={style.font || ""}
            onChange={(e) => S({ ...style, font: e.target.value })}
          >
            <option value="">Inherit font</option>
            {fonts.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          {(type === "paragraph"
            ? ["size", "tracking", "leading", "indent", "after"]
            : ["size", "tracking"]
          ).map((k) => (
            <label key={k}>
              {k}
              <input
                placeholder="Inherit"
                type="number"
                step=".1"
                value={(style as any)[k] ?? ""}
                onChange={(e) =>
                  S({
                    ...style,
                    [k]:
                      e.target.value === ""
                        ? undefined
                        : Math.max(
                            k === "tracking" ? -3 : 0,
                            Math.min(+e.target.value, 150),
                          ),
                  })
                }
              />
            </label>
          ))}
          {type === "paragraph" && (
            <select
              aria-label="Alignment"
              value={style.align || ""}
              onChange={(e) => S({ ...style, align: e.target.value })}
            >
              <option value="">Inherit alignment</option>
              {["left", "right", "center", "justify"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          )}
          {(["bold", "italic", "underline"] as const).map((k) => (
            <label key={k} className="check">
              <input
                type="checkbox"
                checked={!!style[k]}
                onChange={(e) => S({ ...style, [k]: e.target.checked })}
              />
              {k}
            </label>
          ))}
          <label>
            Text colour
            <input
              type="color"
              value={style.ink || "#000000"}
              onChange={(e) => S({ ...style, ink: e.target.value })}
            />
          </label>
          <button
            className="primary"
            disabled={!name.trim() || name in Object.prototype}
            onClick={() => {
              change({ ...doc, [field]: { ...doc[field], [name]: style } });
              M("Saved for the whole issue. Apply to a selection to use it.");
            }}
          >
            Save definition
          </button>
        </div>
      </details>
    </div>
  );
}
export function placeAd(
  doc: Issue,
  start: number,
  cols: number,
  height: number,
  info: Partial<Frame> = {},
) {
  const W = doc.width || 1440,
    H = doc.height || 1920;
  const m = doc.margin,
    g = doc.gap,
    step = (W - 2 * m + g) / doc.columns,
    w = step * cols - g;
  if (
    !Number.isInteger(cols) ||
    cols < 1 ||
    cols > doc.columns ||
    height <= 0 ||
    height > H - 2 * m
  )
    throw Error("Choose an ad that fits the printable area.");
  const pages = doc.pages.slice();
  for (let i = start; i <= doc.pages.length; i++) {
    const p = pages[i] || { id: id(), label: "Advertising", frames: [] };
    if (p.sealed) continue;
    const ys = [H - m - height, ...p.frames.map((a) => a.y - height - g)].sort(
      (a, b) => b - a,
    );
    for (const y of ys)
      for (let c = doc.columns - cols; c >= 0; c--) {
        const x = m + c * step;
        if (
          y < m ||
          y + height > H - m + 0.01 ||
          p.frames.some(
            (a) =>
              a.x < x + w + g - 0.01 &&
              a.x + a.w + g > x + 0.01 &&
              a.y < y + height + g - 0.01 &&
              a.y + a.h + g > y + 0.01,
          )
        )
          continue;
        const ad = frame("Photo", x, y, w, height, {
          label: "Advertisement",
          fit: "contain",
          wrapMode: "jump",
          ...info,
        });
        pages[i] = { ...p, frames: [...p.frames, ad] };
        return { pages, page: i, ad };
      }
  }
  throw Error("No space for ad");
}
export function Ads({
  doc,
  index,
  change,
  select,
  cols,
  h,
}: {
  doc: Issue;
  index: number;
  change: (d: Issue) => void;
  select: (i: number, key: string) => void;
  cols: number;
  h: number;
}) {
  const [files, F] = useState<File[]>([]),
    [busy, B] = useState(false);
  return (
    <div className="probox">
      <label className="upload">
        {files.length ? files.length + " ads selected" : "Choose ad artwork"}
        <input
          hidden
          type="file"
          multiple
          accept="image/png,image/jpeg"
          onChange={(e) => F(Array.from(e.target.files || []))}
        />
      </label>
      <small>
        Search from this page for empty grid positions. Add ad pages when
        needed. Each selected image uses the size above.
      </small>
      <button
        disabled={busy}
        className="primary"
        onClick={async () => {
          B(true);
          try {
            const assets = { ...doc.assets };
            let pages = doc.pages,
              first;
            for (const file of files.length ? files : [null]) {
              const picture = file ? await readPicture(file) : null;
              if (picture) assets[picture.photo] = picture.url;
              const result = placeAd(
                { ...doc, pages },
                index,
                cols,
                h,
                picture
                  ? { photo: picture.photo, iw: picture.iw, ih: picture.ih }
                  : {},
              );
              pages = result.pages;
              first ??= result;
            }
            change({ ...doc, pages, assets });
            if (first) select(first.page, first.ad.id);
          } catch (e) {
            alert(String(e));
          } finally {
            B(false);
          }
        }}
      >
        Auto place ads
      </button>
    </div>
  );
}
