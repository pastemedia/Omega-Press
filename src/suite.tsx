import React, { useState } from "react";
import { Issue, Frame, frame, id } from "./model";
import {
  analyse,
  composeLines,
  grepStyle,
  translate,
  phonetic,
  missing,
  screenDefaults,
} from "./copydesk";
import { Revenue } from "./revenue";
import { fitFrame, rankHeadlines } from "./pro";
import { rgb } from "./production";
import { flip, paper } from "./exchange";
import { chars } from "./type";
export function Suite({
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
  team,
  dark,
  Dark,
  PanelsSet,
  M,
  installed,
}: any) {
  const d: Issue = doc,
    p = d.pages[index],
    a: Frame = f,
    queue = d.queue || [],
    screen = d.screen || screenDefaults;
  const [tab, T] = useState("Overview"),
    [msg, S] = useState(""),
    [name, N] = useState(""),
    [raw, R] = useState(""),
    [pattern, P] = useState("\\d+"),
    [style, Y] = useState("Strong"),
    [note, B] = useState(""),
    [text, X] = useState(""),
    [hot, H] = useState(localStorage.suiteKey || "F6");
  const save = (v: Partial<Issue>) => change({ ...d, ...v });
  const run = async (fn: () => any) => {
    try {
      S("");
      const result = await fn();
      if (result === true) S("File saved");
    } catch (e) {
      S(String(e));
    }
  };
  const setting = (v: any) => save({ screen: { ...screen, ...v } });
  const fields = () => {
    const {
      fill,
      ink,
      opacity,
      blend,
      shadow,
      gridStyle,
      border,
      processInk,
      processFill,
    } = a;
    return {
      fill,
      ink,
      opacity,
      blend,
      shadow,
      gridStyle,
      border,
      processInk,
      processFill,
    };
  };
  const mark = () => {
    if (
      !a ||
      a.kind !== "Text" ||
      a.locked ||
      a.masterItem ||
      a.next ||
      a.marks?.length
    )
      throw Error("Select an unlocked, plain, unlinked text frame");
  };
  const scripts = [
    "Overview",
    "Workspace",
    "Typography",
    "Language",
    "Revenue",
    "Plates",
    "Publish",
  ];
  const page = (obj: Partial<typeof p>) =>
    save({ pages: d.pages.map((q) => (q === p ? { ...p, ...obj } : q)) });
  const wrap = (child: any) => <div className="pane6">{child}</div>;
  const analysis = React.useMemo(
    () => queue.map((s) => analyse(s.body.slice(0, 20000))),
    [d.queue],
  );
  const done = d.pages.filter(
    (q) => q.sealed || ["Approved", "Printed"].includes(q.stage || ""),
  ).length;
  return (
    <div className="suite6">
      <div className="rail6">
        <b>FOLIO / 06</b>
        {scripts.map((k) => (
          <button
            key={k}
            aria-pressed={tab === k}
            onClick={() => {
              T(k);
              S("");
            }}
          >
            {k}
          </button>
        ))}
      </div>
      <section>
        <small>
          {d.edition} · {d.date} · Page {index + 1}
        </small>
        <h2>{tab}</h2>
        {msg && <p role="status">{msg}</p>}
        {tab === "Overview" && (
          <>
            <strong>
              {done} of {d.pages.length} pages approved · {warnings.length}{" "}
              warnings
            </strong>
            <progress value={done} max={d.pages.length} />
            <div className="pages6">
              {d.pages.map((q, i) => (
                <button key={i} onClick={() => select(i)}>
                  {i + 1} · {q.stage || "Draft"}
                  <small>
                    {q.owner || "Unassigned"} ·{" "}
                    {warnings.filter((w: any) => w.page === i).length} alerts
                  </small>
                </button>
              ))}
            </div>
            <button className="primary" onClick={() => M("Production desk")}>
              Open story queue
            </button>
            {queue.map((story, i) => {
              const info = analysis[i],
                duplicate = queue
                  .slice(0, i)
                  .find((_, j) => analysis[j].key === info.key);
              const edit = (v: any) =>
                save({
                  queue: queue.map((s) =>
                    s === story ? { ...story, ...v } : s,
                  ),
                });
              return (
                <details key={story.id}>
                  <summary>
                    {story.title} · {story.state}{" "}
                    {duplicate ? "· Duplicate" : ""}
                  </summary>
                  <p>{info.summary}</p>
                  <small>
                    {duplicate
                      ? "Matches " + duplicate.title
                      : "Category suggestion · " + info.category}
                  </small>
                  {story.state === "Review" &&
                    team !== "reporter" &&
                    team !== "reader" && (
                      <>
                        <label>
                          Assigned reporter
                          <input
                            value={story.author}
                            onChange={(e) => edit({ author: e.target.value })}
                          />
                        </label>
                        <label>
                          Desk
                          <input
                            value={story.category ?? info.category}
                            onChange={(e) => edit({ category: e.target.value })}
                          />
                        </label>
                        <label>
                          Deadline
                          <input
                            type="datetime-local"
                            value={story.deadline || ""}
                            onChange={(e) => edit({ deadline: e.target.value })}
                          />
                        </label>
                        <small>Headline suggestions</small>
                        {info.phrases.map((k) => (
                          <button key={k} onClick={() => edit({ title: k })}>
                            {k}
                          </button>
                        ))}
                      </>
                    )}
                </details>
              );
            })}
            <button
              onClick={() =>
                run(() => {
                  const limit = d.inkLimit ?? 240;
                  page({
                    frames: p.frames.map((f) => {
                      if (f.locked || f.masterItem) return f;
                      const out = { ...f };
                      for (const [key, css] of [
                        ["processInk", "ink"],
                        ["processFill", "fill"],
                      ] as const) {
                        const c = f[key];
                        if (
                          !c ||
                          f.spot ||
                          c.reduce((x, y) => x + y, 0) <= limit
                        )
                          continue;
                        const ratio = Math.max(
                          0,
                          (limit - c[3]) / (c[0] + c[1] + c[2]),
                        );
                        out[key] = c.map((v, j) =>
                          j === 3 ? v : Math.floor(v * ratio),
                        );
                        out[css] = rgb(out[key]!);
                      }
                      return out;
                    }),
                  });
                  S("Process colours adjusted. Review plates before printing.");
                })
              }
            >
              Reduce excessive process ink on page
            </button>
          </>
        )}
        {tab === "Workspace" && (
          <>
            <div className="row">
              <button onClick={() => Dark(!dark)}>
                {dark ? "Light workspace" : "Dark workspace"}
              </button>
              <button onClick={() => PanelsSet("Floating")}>
                Float properties
              </button>
              <button onClick={() => PanelsSet("Docked")}>
                Dock properties
              </button>
            </div>
            <button
              onClick={() =>
                run(async () => {
                  if (!(await api.moveDisplay()))
                    S("Only one display detected.");
                })
              }
            >
              Move editor to next display
            </button>
            <label>
              Publisher shortcut
              <select
                value={hot}
                onChange={(e) => {
                  localStorage.suiteKey = e.target.value;
                  H(e.target.value);
                }}
              >
                {["F6", "F7", "F8", "F9"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <button onClick={() => save({ guides6: { x: [], y: [] } })}>
              Clear snapping guides
            </button>
            <small>
              Click either ruler to place a guide. Enable snapping while moving
              frames.
            </small>
            {a &&
              wrap(
                <>
                  <b>{a.label}</b>
                  <label>
                    Layer
                    <input
                      value={a.layer || ""}
                      onChange={(e) => patch({ layer: e.target.value })}
                    />
                  </label>
                  <label>
                    Opacity
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={(a.opacity ?? 1) * 100}
                      onChange={(e) =>
                        patch({ opacity: +e.target.value / 100 })
                      }
                    />
                  </label>
                  <label>
                    Blend
                    <select
                      value={a.blend || "normal"}
                      onChange={(e) => patch({ blend: e.target.value })}
                    >
                      {[
                        "normal",
                        "multiply",
                        "screen",
                        "overlay",
                        "darken",
                        "lighten",
                        "difference",
                      ].map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={!!a.shadow}
                      onChange={(e) => patch({ shadow: e.target.checked })}
                    />
                    Drop shadow
                  </label>
                  <input
                    placeholder="Object or table style name"
                    value={name}
                    onChange={(e) => N(e.target.value)}
                  />
                  <button
                    disabled={!name.trim()}
                    onClick={() =>
                      save({ presets: { ...d.presets, [name]: fields() } })
                    }
                  >
                    Save appearance
                  </button>
                  {Object.entries(d.presets || {}).map(([key, v]) => (
                    <button
                      key={key}
                      onClick={() => {
                        const {
                          fill,
                          ink,
                          opacity,
                          blend,
                          shadow,
                          gridStyle,
                          border,
                          processInk,
                          processFill,
                        } = v;
                        patch({
                          fill,
                          ink,
                          opacity,
                          blend,
                          shadow,
                          gridStyle,
                          border,
                          processInk,
                          processFill,
                        });
                      }}
                    >
                      Apply {key}
                    </button>
                  ))}
                </>,
              )}
            {[...new Set(p.frames.map((t) => t.layer || "Default"))].map(
              (layer) => {
                const match = (t: Frame) => (t.layer || "Default") === layer,
                  items = p.frames.filter(match);
                return (
                  <details key={layer}>
                    <summary>
                      {layer} · {items.length} objects
                    </summary>
                    <button
                      onClick={() =>
                        page({
                          frames: [
                            ...p.frames.filter((f) => !match(f)),
                            ...items,
                          ],
                        })
                      }
                    >
                      Raise layer
                    </button>
                    <button
                      onClick={() =>
                        page({
                          frames: p.frames.map((t) =>
                            match(t)
                              ? { ...t, locked: !items.every((f) => f.locked) }
                              : t,
                          ),
                        })
                      }
                    >
                      Toggle layer lock
                    </button>
                    {items.map((t) => (
                      <button key={t.id} onClick={() => select(index, t.id)}>
                        {t.label}
                      </button>
                    ))}
                  </details>
                );
              },
            )}
          </>
        )}
        {tab === "Typography" &&
          (a?.kind === "Text" ? (
            <>
              <b>
                {a.label} · {a.font}
              </b>
              <label className="check">
                <input
                  type="checkbox"
                  disabled={!!a.marks?.length || a.label === "Headline"}
                  checked={!!a.drop}
                  onChange={(e) => patch({ drop: e.target.checked })}
                />
                Two-line drop cap
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={a.kern !== false}
                  onChange={(e) => patch({ kern: e.target.checked })}
                />
                Use font kerning
              </label>
              <button onClick={() => patch(fitFrame(d, a))}>Fit frame</button>
              <button
                onClick={() =>
                  run(() => {
                    mark();
                    const value = composeLines(a, d);
                    if (
                      confirm("Insert fixed line breaks for this column width?")
                    )
                      patch({ text: value });
                  })
                }
              >
                Optimise line breaks
              </button>
              <small>
                For unlinked plain text. Recompose from original copy after
                resizing.
              </small>
              <label>
                GREP pattern
                <input value={pattern} onChange={(e) => P(e.target.value)} />
              </label>
              <select value={style} onChange={(e) => Y(e.target.value)}>
                {Object.keys({ ...chars, ...d.characters }).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <button
                onClick={() =>
                  run(async () =>
                    patch({
                      marks: grepStyle(
                        a,
                        await api.matches(pattern, a.text),
                        style,
                      ),
                    }),
                  )
                }
              >
                Apply character style to matches
              </button>
              <input
                placeholder="Note text"
                value={note}
                onChange={(e) => B(e.target.value)}
              />
              {["Footnote", "Endnote"].map((k) => (
                <button
                  key={k}
                  disabled={!note.trim()}
                  onClick={() =>
                    run(() => {
                      mark();
                      const all = d.pages
                          .flatMap((q) => q.frames)
                          .filter((t) => t.label === k),
                        n = all.length + 1,
                        j = k === "Footnote" ? index : d.pages.length - 1,
                        target = d.pages[j],
                        m = d.margin;
                      const y =
                        (d.height || 1920) -
                        m -
                        (target.frames.filter((t) => t.label === k).length +
                          1) *
                          48;
                      if (y < m) throw Error("No space for more notes");
                      const added = frame(
                        "Text",
                        m,
                        y,
                        (d.width || 1440) - 2 * m,
                        44,
                        {
                          text: "[" + n + "] " + note,
                          size: 10,
                          label: k,
                          align: "left",
                        },
                      );
                      save({
                        pages: d.pages.map((q, i) => ({
                          ...q,
                          frames: [
                            ...q.frames.map((t) =>
                              t === a
                                ? { ...t, text: t.text + " [" + n + "]" }
                                : t,
                            ),
                            ...(i === j ? [added] : []),
                          ],
                        })),
                      });
                      B("");
                      S("Check the new note for overlap on page " + (j + 1));
                    })
                  }
                >
                  Insert {k.toLowerCase()}
                </button>
              ))}
            </>
          ) : (
            <small>Select a text frame and reopen Publisher.</small>
          ))}
        {tab === "Language" && (
          <>
            <p>
              Meetei Mayek input · type kh, ng or ch for digraphs. Uppercase K,
              L, M, P, N and T enter finals.
            </p>
            <textarea
              aria-label="Phonetic input"
              value={text}
              onChange={(e) => X(e.target.value)}
            />
            <output>{phonetic(text)}</output>
            <button
              disabled={!text}
              onClick={() =>
                run(() => {
                  mark();
                  patch({ text: a.text + phonetic(text) });
                  X("");
                })
              }
            >
              Append to selected story
            </button>
            <button
              onClick={() =>
                run(() => {
                  mark();
                  S(
                    (installed.includes(a.font) ||
                    /^(Noto|Source Serif|IBM Plex)/.test(a.font)
                      ? ""
                      : "Check installed font. ") +
                      "Possible missing glyphs · " +
                      (missing(a) || "none detected"),
                  );
                })
              }
            >
              Check glyphs
            </button>
            <small>
              For verified SHREE or script mappings, paste JSON with source,
              from, to and pairs. Only unambiguous reverse sequences can be
              converted.
            </small>
            <textarea
              aria-label="Script mapping"
              value={raw}
              onChange={(e) => R(e.target.value)}
            />
            {[false, true].map((v) => (
              <button
                key={String(v)}
                onClick={() =>
                  run(() => {
                    mark();
                    const result = translate(a.text, raw, v);
                    if (
                      typeof result.font !== "string" ||
                      a.font !== (v ? JSON.parse(raw).to : JSON.parse(raw).from)
                    )
                      throw Error("Mapping font mismatch");
                    if (
                      confirm(
                        "Apply " +
                          result.font +
                          "?\n" +
                          result.text.slice(0, 500),
                      )
                    )
                      patch(result);
                  })
                }
              >
                {v ? "Reverse mapping" : "Forward mapping"}
              </button>
            ))}
          </>
        )}
        {tab === "Revenue" && <Revenue {...{ d, save, api, index, run }} />}
        {tab === "Plates" && (
          <>
            <b>
              {profile} · {d.rasterDpi || 600} dpi
            </b>
            <small>
              Experimental round-dot process screening. Use the press operator’s
              settings. Validate on a test strip. Custom screening uses
              temporary 8-bit sheets and needs free disk space.
            </small>
            <label className="check">
              <input
                type="checkbox"
                checked={screen.active}
                onChange={(e) => setting({ active: e.target.checked })}
              />
              Custom 1-bit screening
            </label>
            {screen.active && (
              <>
                <label>
                  Lines per inch
                  <input
                    type="number"
                    value={screen.lpi}
                    onChange={(e) => setting({ lpi: +e.target.value })}
                  />
                </label>
                <div className="row">
                  {["C", "M", "Y", "K"].map((c, i) => (
                    <label key={c}>
                      {c} angle
                      <input
                        type="number"
                        min={0}
                        max={179}
                        value={screen.angles[i]}
                        onChange={(e) =>
                          setting({
                            angles: screen.angles.map((v, j) =>
                              j === i ? +e.target.value : v,
                            ),
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
                {(["compensation", "black"] as const).map((k) => (
                  <label key={k}>
                    {k === "black"
                      ? "Gray replacement %"
                      : "Midtone dot gain compensation %"}
                    <input
                      type="number"
                      value={screen[k]}
                      onChange={(e) => setting({ [k]: +e.target.value })}
                    />
                  </label>
                ))}
                {(["mirror", "negative"] as const).map((k) => (
                  <label key={k} className="check">
                    <input
                      type="checkbox"
                      checked={screen[k]}
                      onChange={(e) => setting({ [k]: e.target.checked })}
                    />
                    {k === "mirror"
                      ? "Mirror horizontally"
                      : "Negative polarity"}
                  </label>
                ))}
              </>
            )}
            <label className="check">
              <input
                type="checkbox"
                checked={!!d.pressOptions?.controls}
                onChange={(e) =>
                  save({
                    pressOptions: {
                      book: false,
                      bleed: 0,
                      ...d.pressOptions,
                      marks: true,
                      controls: e.target.checked,
                    },
                  })
                }
              />
              Registration targets and colour strip with crop marks
            </label>
            <div className="row">
              {[4, 8, 12, 16, 24].map((n) => (
                <button
                  key={n}
                  onClick={() =>
                    save({
                      pressOptions: {
                        bleed: 0,
                        ...d.pressOptions,
                        book: true,
                        marks: true,
                        signature: n,
                      },
                    })
                  }
                >
                  {n} pp
                </button>
              ))}
            </div>
            <small>
              {d.pressOptions?.book
                ? (d.pressOptions.signature || "Single") + " section · two-up"
                : "Single pages"}
            </small>
            <button onClick={() => exportPDF(false, "ctp")}>
              Export test separations
            </button>
          </>
        )}
        {tab === "Publish" && (
          <>
            {a?.kind === "Photo" && (
              <>
                <small>
                  Caption candidates from the nearest article. Confirm the
                  association and names before use.
                </small>
                {rankHeadlines(
                  p.frames
                    .filter((t) => t.kind === "Text" && t.label === "Article")
                    .sort(
                      (x, y) =>
                        Math.hypot(x.x - a.x, x.y - a.y) -
                        Math.hypot(y.x - a.x, y.y - a.y),
                    )[0]?.text || "",
                )
                  .split("\n")
                  .filter(Boolean)
                  .map((v) => (
                    <button
                      key={v}
                      onClick={() => {
                        page({
                          frames: [
                            ...p.frames,
                            frame(
                              "Text",
                              a.x,
                              Math.min(a.y + a.h + 4, (d.height || 1920) - 45),
                              a.w,
                              45,
                              {
                                ...d.styles.Caption,
                                text: v,
                                label: "Caption",
                              },
                            ),
                          ],
                        });
                        S("Review the new caption and its position.");
                      }}
                    >
                      {v}
                    </button>
                  ))}
              </>
            )}
            <button onClick={() => run(() => api.output("html", flip(d)))}>
              Save page-turning edition
            </button>
            <button onClick={() => run(() => api.output("html", paper(d)))}>
              Save web edition
            </button>
            <button onClick={() => exportPDF(true, "social")}>
              Export social image
            </button>
            {queue
              .filter((s) => s.state === "Placed" || s.state === "Approved")
              .map((s) => (
                <button
                  key={s.id}
                  onClick={() =>
                    run(() =>
                      api.output(
                        "json",
                        JSON.stringify({
                          kind: "folio-story",
                          title: s.title,
                          content: s.body,
                          excerpt: analyse(s.body).summary,
                          status: "draft",
                        }),
                      ),
                    )
                  }
                >
                  WordPress draft · {s.title}
                </button>
              ))}
            <small>
              Files stay on this computer. Use the separate connector to submit
              approved copy as a WordPress draft.
            </small>
          </>
        )}
      </section>
    </div>
  );
}
