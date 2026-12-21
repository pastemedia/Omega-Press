import React, { useState } from "react";
import { Issue, Frame, Page, id, frame, fonts } from "./model";
import { compose } from "./layout";
import { fitFrame } from "./pro";
import { placeAd } from "./production";

export function paginate(d: Issue) {
  const queue = d.queue || [],
    pages = d.pages.slice(),
    m = d.margin,
    w = (d.width || 1440) - 2 * m,
    h = (d.height || 1920) - 2 * m;
  if (w < 240 || h < 320) throw Error("Increase printable area.");
  const ready = queue.filter((s) => s.state === "Approved");
  if (!ready.length) throw Error("Approve a story first.");
  for (const story of ready) {
    const batch: Page[] = [];
    const head = frame("Text", m, m + 44, w, 102, {
      ...d.styles.Headline,
      text: story.title,
      label: "Headline",
      balance: true,
    });
    let prev: Frame | undefined, root: Frame | undefined;
    for (let n = 0; n < 64; n++) {
      const y = n ? 48 : 158;
      const body = frame("Text", m, m + y, w, h - y, {
        ...d.styles.Body,
        label: n ? "Continuation" : "Article",
        text: n ? "" : story.body,
        cols: Math.min(d.columns, Math.max(1, Math.floor(w / 160))),
        composeMode: "pretty",
        avoidSingles: true,
        hyphenate: true,
      });
      root ??= body;
      if (prev) prev.next = body.id;
      prev = body;
      const folio = frame("Text", m, m, w, 32, {
        ...d.styles.Furniture,
        text: "{{edition}}    ·    {{date}}    ·    {{page}}",
        label: "Folio",
      });
      batch.push({
        id: id(),
        label: story.title,
        owner: story.author,
        stage: "Review",
        frames: n ? [folio, body] : [folio, head, body],
      });
      const test = { ...d, jumps: true, pages: batch };
      if (!n) Object.assign(head, fitFrame(test, head, true));
      const measured = compose(test);
      if (measured.leftovers[head.id])
        throw Error("Headline too long. Shorten it before pagination.");
      if (!measured.leftovers[root.id]) break;
      if (n === 63) throw Error("Split this story into smaller parts.");
    }
    pages.push(...batch);
  }
  return {
    ...d,
    pages,
    jumps: true,
    queue: queue.map((s) =>
      s.state === "Approved" ? { ...s, state: "Placed" } : s,
    ),
  };
}
export function convert(text: string, font: string, raw: string) {
  const map = JSON.parse(raw);
  if (
    !/^SHREE-MAN7/i.test(font) ||
    map.font !== font ||
    !map.source ||
    !map.pairs ||
    typeof map.pairs !== "object"
  )
    throw Error("Supply the matching SHREE font, mapping source and pairs.");
  const keys = Object.keys(map.pairs).sort((a, b) => b.length - a.length);
  if (
    !keys.length ||
    keys.length > 8192 ||
    keys.some((k) => !k || typeof map.pairs[k] !== "string" || !map.pairs[k])
  )
    throw Error("Invalid mapping.");
  let out = "";
  for (let i = 0; i < text.length;) {
    const key = keys.find((k) => text.startsWith(k, i));
    if (key) {
      out += map.pairs[key];
      i += key.length;
    } else if (/\s/u.test(text[i])) out += text[i++];
    else throw Error("Unmapped glyph at character " + (i + 1));
  }
  return out.normalize("NFC");
}
export function Desk({
  doc,
  index,
  change,
  select,
  api,
  warnings,
  profile,
  exportPDF,
  f,
  patch,
  restore,
  team,
}: any) {
  const d: Issue = doc,
    q = d.pages[index],
    queue = d.queue || [];
  const [tab, set] = useState("Stories"),
    [editing, Edit] = useState(""),
    [title, T] = useState(""),
    [author, A] = useState(""),
    [body, B] = useState(""),
    [edition, E] = useState(d.edition),
    [raw, R] = useState(""),
    [msg, S] = useState("");
  const save = (fields: Partial<Issue>) => change({ ...d, ...fields });
  const run = async (fn: () => any) => {
    try {
      S("");
      await fn();
    } catch (e) {
      S(String(e));
    }
  };
  const chief = !team || team === "chief";
  return (
    <div className="desk5">
      <nav>
        {["Stories", "Editions", "Composition", "Press room"].map((k) => (
          <button
            key={k}
            className={tab === k ? "primary" : ""}
            onClick={() => {
              set(k);
              S("");
            }}
          >
            {k}
          </button>
        ))}
      </nav>
      {tab === "Stories" && (
        <>
          <small>
            Submit before closing. Approve stories in reading order. Pagination
            appends a new page for each lead and links extra pages
            automatically.
          </small>
          <div>
            <input
              aria-label="Story title"
              placeholder="Headline"
              value={title}
              onChange={(e) => T(e.target.value)}
            />
            <input
              aria-label="Reporter"
              placeholder="Reporter"
              value={author}
              onChange={(e) => A(e.target.value)}
            />
          </div>
          <textarea
            aria-label="News copy"
            placeholder="Paste article text"
            value={body}
            onChange={(e) => B(e.target.value)}
          />
          <button
            disabled={!title.trim() || !body.trim()}
            onClick={() => {
              save({
                queue: editing
                  ? queue.map((a) =>
                      a.id === editing ? { ...a, title, body, author } : a,
                    )
                  : [
                      ...queue,
                      { title, body, author, state: "Review", id: id() },
                    ],
              });
              Edit("");
              T("");
              B("");
              A("");
            }}
          >
            {editing ? "Save revised story" : "Submit for review"}
          </button>
          {queue.map((s, i) => (
            <details key={s.id}>
              <summary>
                {i + 1} · {s.title} · {s.author} · {s.state}
              </summary>
              <p>{s.body}</p>
              {s.state !== "Placed" && (
                <div>
                  <button
                    disabled={!chief || !!editing}
                    onClick={() =>
                      save({
                        queue: queue.map((a) =>
                          a === s
                            ? {
                                ...a,
                                state:
                                  s.state === "Approved"
                                    ? "Review"
                                    : "Approved",
                              }
                            : a,
                        ),
                      })
                    }
                  >
                    {s.state === "Approved"
                      ? "Return to review"
                      : "Approve story"}
                  </button>
                  <button
                    disabled={
                      team === "reporter" ||
                      !!editing ||
                      !!body ||
                      !!title ||
                      s.state === "Approved"
                    }
                    onClick={() => {
                      T(s.title);
                      A(s.author);
                      B(s.body);
                      Edit(s.id);
                    }}
                  >
                    Revise story
                  </button>
                </div>
              )}
            </details>
          ))}
          <button
            className="primary"
            disabled={
              !!editing ||
              !!body ||
              !!title ||
              !chief ||
              !queue.some((s) => s.state === "Approved")
            }
            onClick={() =>
              run(() => {
                const next = paginate(d);
                change(next);
                select(d.pages.length);
              })
            }
          >
            Paginate approved stories
          </button>
        </>
      )}
      {tab === "Editions" && (
        <>
          <label>
            Edition name
            <input value={edition} onChange={(e) => E(e.target.value)} />
          </label>
          <button
            disabled={!edition.trim() || !!team}
            onClick={() =>
              restore({
                ...d,
                edition,
                pages: d.pages.map((p) => ({
                  ...p,
                  sealed: false,
                  stage: "Draft",
                })),
              })
            }
          >
            Duplicate as draft edition
          </button>
          <small>
            Save the new tab under a separate name. Check inherited bookings and
            copy before publication.
          </small>
          <div>
            Page {index + 1} · {q.stage || "Draft"}{" "}
            <button
              disabled={!chief}
              onClick={() =>
                save({
                  pages: d.pages.map((p) =>
                    p === q
                      ? {
                          ...q,
                          sealed: !q.sealed,
                          stage: q.sealed ? "Draft" : "Approved",
                        }
                      : p,
                  ),
                })
              }
            >
              {q.sealed ? "Unlock page" : "Approve and lock page"}
            </button>
          </div>
          <b>Ad schedule · {d.date}</b>
          {(d.bookings || []).map((b) => (
            <small key={b.id}>
              {b.date} · {b.client} · {b.reference} · ₹
              {(b.rate * b.cols * b.cm - b.paid).toFixed(2)} due
            </small>
          ))}
          <button
            onClick={() =>
              run(() => {
                let pages = d.pages,
                  n = 0;
                const bookings = (d.bookings || []).map((b) => {
                  if (
                    !b.date ||
                    b.date !== d.date ||
                    pages.some((p) => p.frames.some((f) => f.id === b.frame))
                  )
                    return b;
                  const r = placeAd(
                    { ...d, pages },
                    0,
                    b.cols,
                    (b.cm * 96) / 2.54,
                    { label: "Ad · " + b.reference },
                  );
                  pages = r.pages;
                  n++;
                  return { ...b, frame: r.ad.id };
                });
                if (n) save({ pages, bookings });
                S(n + " spaces reserved. Add artwork to each empty frame.");
              })
            }
          >
            Reserve unplaced ads for issue date
          </button>
        </>
      )}
      {tab === "Composition" && (
        <>
          {f?.kind === "Text" ? (
            <>
              <b>
                {f.label} · {f.font}
              </b>
              <button
                onClick={() =>
                  patch({
                    ...fitFrame(d, f, f.label === "Headline"),
                    avoidSingles: true,
                    composeMode: "pretty",
                    hyphenate: true,
                  })
                }
              >
                Fit and compose text
              </button>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!f.optical}
                  onChange={(e) => patch({ optical: e.target.checked })}
                />
                Optical opening punctuation
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!f.avoidSingles}
                  onChange={(e) => patch({ avoidSingles: e.target.checked })}
                />
                Reduce widow and orphan lines
              </label>
              <small>
                For plain SHREE-MAN7 text, paste a verified JSON mapping with
                font, source and pairs. Check the preview against the original.
              </small>
              <textarea
                aria-label="Verified mapping"
                value={raw}
                onChange={(e) => R(e.target.value)}
              />
              <button
                disabled={!!f.marks?.length || !!f.next}
                onClick={() =>
                  run(() => {
                    const text = convert(f.text, f.font, raw);
                    if (
                      confirm(
                        "Apply Unicode conversion?\n" + text.slice(0, 500),
                      )
                    )
                      patch({
                        text,
                        font: /[ꯀ-꯿]/u.test(text) ? fonts[3] : fonts[2],
                      });
                  })
                }
              >
                Preview conversion
              </button>
            </>
          ) : (
            <small>Select a text frame before opening Composition.</small>
          )}
          <label>
            Import house dictionary · UTF-8
            <input
              type="file"
              accept=".txt"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file)
                  run(async () => {
                    if (file.size > 2000000)
                      throw Error("Dictionary too large");
                    const words = new Set(
                      ((d.dictionary || "") + " " + (await file.text()))
                        .split(/\s+/)
                        .filter(Boolean),
                    );
                    save({ dictionary: [...words].join("\n") });
                    S(
                      words.size +
                        " entries. Use the story editor to review spelling.",
                    );
                  });
              }}
            />
          </label>
        </>
      )}
      {tab === "Press room" && (
        <>
          <b>
            {profile} · {d.pages.length} pages · {warnings.length} warnings
          </b>
          <small>
            Use the printer’s newsprint ICC profile in Export PDF. Review
            plates, ink coverage and trap settings with the operator. A 1-bit
            test set needs RIP approval before production.
          </small>
          <div>
            <label>
              Raster dpi
              <select
                value={d.rasterDpi || 600}
                onChange={(e) => save({ rasterDpi: +e.target.value })}
              >
                {[300, 600, 1200, 2400].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Plate trap · pixels
              <select
                value={d.trap || 0}
                onChange={(e) => save({ trap: +e.target.value })}
              >
                {[0, 1, 2, 3, 4].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
          <button
            onClick={() =>
              run(async () => {
                if (
                  await api.output(
                    "json",
                    JSON.stringify(
                      {
                        title: d.title,
                        date: d.date,
                        edition: d.edition,
                        profile,
                        inkLimit: d.inkLimit ?? 240,
                        minimumDpi: d.minimumDpi ?? 250,
                        settings: d.pressOptions,
                        pages: d.pages.map((p, i) => ({
                          number: i + 1,
                          stage: p.stage || "Draft",
                          warnings: warnings
                            .filter((w: any) => w.page === i)
                            .map((w: any) => w.msg),
                        })),
                      },
                      null,
                      2,
                    ),
                  )
                )
                  S("Report saved");
              })
            }
          >
            Save preflight report
          </button>
          <button onClick={() => exportPDF(false, "ctp")}>
            Export 1-bit TIFF plates
          </button>
          <button onClick={() => exportPDF(false, "tiff")}>
            Export CMYK TIFF sheets
          </button>
          <button onClick={() => exportPDF(true, "social")}>
            Save Instagram proof · 1080 × 1350
          </button>
        </>
      )}
      {msg && <small role="status">{msg}</small>}
    </div>
  );
}
