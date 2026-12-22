import React, { useState } from "react";
import { Issue, Page, Frame, frame, id } from "./model";
import { fontFor } from "./mayek";
import { compose } from "./layout";
import {
  advert,
  burst,
  inkPage,
  optimize,
  plan,
  tone,
  verified,
} from "./seven";

export function Lab(props: any) {
  const {
    doc,
    change,
    index,
    f,
    api,
    close,
    select,
    panels,
    PanelsSet,
    Float,
    floating,
    dark,
    Dark,
    spread,
    Spread,
    zoom,
    Z,
    setProfile,
    M,
  } = props as { doc: Issue; index: number; f?: Frame } & Record<string, any>;
  const [tab, T] = useState("Pages"),
    [msg, R] = useState(""),
    [busy, B] = useState(false),
    [model, L] = useState(localStorage.model7 || ""),
    [title, H] = useState(""),
    [copy, C] = useState(""),
    [accent, A] = useState("#13455b"),
    [raw, F] = useState(""),
    [points, P] = useState(9),
    [mid, G] = useState(1),
    [sharp, S] = useState(0.25),
    [name, N] = useState("Print"),
    [record, D] = useState<any>(),
    [operator, O] = useState(""),
    [note, U] = useState(""),
    [check, K] = useState<string[]>([]),
    [next, Q] = useState<Issue>(),
    [saved, V] = useState<any[]>(() =>
      JSON.parse(localStorage.layouts7 || "[]"),
    );
  const page = doc.pages[index],
    ready = (doc.queue || []).filter((s) => s.state === "Approved");
  const run = async (fn: () => any) => {
    B(true);
    R("");
    try {
      await fn();
    } catch (e) {
      R(String(e));
    } finally {
      B(false);
    }
  };
  function edit(frames: Frame[], assets = doc.assets) {
    if (page.sealed) throw Error("Unlock this page first.");
    change({
      ...doc,
      assets,
      pages: doc.pages.map((p) => (p === page ? { ...p, frames } : p)),
    });
    close();
  }
  function replace(fields: Partial<Frame>, assets = doc.assets) {
    if (!f || f.locked || f.masterItem)
      throw Error("Select an editable frame.");
    edit(
      page.frames.map((v) => (v === f ? { ...v, ...fields } : v)),
      assets,
    );
  }
  const ai = async (data: string, task: string) => {
    if (!model.trim())
      throw Error("Enter the name of an installed Ollama model.");
    localStorage.model7 = model;
    return JSON.parse(
      (await api.headlines(data, model, task)).replace(
        /^```(?:json)?\s*|\s*```$/g,
        "",
      ),
    );
  };
  function propose(issue: Issue) {
    const pages = issue.pages.slice(doc.pages.length);
    const overflow = Object.keys(compose(issue).leftovers).filter((k) =>
      pages.some((p) => p.frames.some((f) => f.id === k)),
    );
    if (overflow.length)
      throw Error("Draft has overset copy. Shorten it or use Production desk.");
    Q(issue);
    R(pages.length + " new page(s) · Check the proof before printing.");
  }
  const modelField = (
    <label>
      Local Ollama model
      <input
        value={model}
        placeholder="Installed model name"
        onChange={(e) => L(e.target.value)}
      />
    </label>
  );
  const tests = [
    "Independent PDF/X-4 report reviewed",
    "Correct trim, bleed and plate order",
    "Measured dot gain and solid density",
    "Verified registration and polarity",
    "Press proof approved",
  ];
  return (
    <div className="lab7">
      <nav>
        {["Pages", "Advertising", "Type", "Artwork", "Press", "Workspace"].map(
          (s) => (
            <button
              key={s}
              aria-pressed={s === tab}
              disabled={busy}
              onClick={() => {
                T(s);
                R("");
                Q(undefined);
              }}
            >
              {s}
            </button>
          ),
        )}
      </nav>
      <fieldset disabled={busy}>
        {tab === "Pages" && (
          <>
            <strong>Build a section from approved copy</strong>
            <small>
              Use the queue order or let a local model rank headlines and
              opening paragraphs. Folio keeps the original copy and adds linked
              pages.
            </small>
            <div className="row">
              <button onClick={() => M("Production desk")}>
                Open story queue
              </button>
              <b>{ready.length} approved</b>
            </div>
            {ready.map((s, i) => (
              <small key={s.id}>
                {i + 1} · {s.title}
              </small>
            ))}
            {modelField}
            <div className="row">
              <button
                disabled={!ready.length}
                onClick={() =>
                  run(() =>
                    propose(
                      plan(
                        doc,
                        ready.map((_, i) => i),
                      ),
                    ),
                  )
                }
              >
                Compose in order
              </button>
              <button
                className="primary"
                disabled={!ready.length}
                onClick={() =>
                  run(async () =>
                    propose(
                      plan(
                        doc,
                        await ai(
                          JSON.stringify(
                            ready.map((s, i) => [
                              i,
                              s.title,
                              s.body.slice(0, 160),
                            ]),
                          ),
                          "order",
                        ),
                      ),
                    ),
                  )
                }
              >
                Rank and compose with AI
              </button>
            </div>
          </>
        )}
        {tab === "Advertising" && (
          <>
            <strong>Editable full-page display ad</strong>
            <label>
              Advertiser or headline
              <input
                value={title}
                onChange={(e) => {
                  H(e.target.value);
                  Q(undefined);
                }}
              />
            </label>
            <label>
              Approved offer and contact details
              <textarea
                value={copy}
                onChange={(e) => {
                  C(e.target.value);
                  Q(undefined);
                }}
              />
            </label>
            <div className="row">
              <label>
                Brand colour
                <input
                  type="color"
                  value={accent}
                  onChange={(e) => {
                    A(e.target.value);
                    Q(undefined);
                  }}
                />
              </label>
              {modelField}
            </div>
            <div className="row">
              <button
                disabled={!copy.trim()}
                onClick={() =>
                  run(async () => {
                    const a = await ai(copy, "design");
                    if (
                      typeof a.headline !== "string" ||
                      !copy.includes(a.headline) ||
                      !a.headline.trim() ||
                      a.headline.length > 70 ||
                      !/^#[\da-f]{6}$/i.test(a.accent)
                    )
                      throw Error(
                        "Model proposal rejected. Choose the headline and colour manually.",
                      );
                    H(a.headline);
                    A(a.accent);
                    Q(undefined);
                    R("Review the suggested heading and colour.");
                  })
                }
              >
                Suggest design with AI
              </button>
              <button
                className="primary"
                onClick={() =>
                  run(() =>
                    propose({
                      ...doc,
                      pages: [...doc.pages, advert(doc, title, copy, accent)],
                    }),
                  )
                }
              >
                Preview ad
              </button>
            </div>
          </>
        )}
        {next && (
          <>
            <div className="proof7">
              {next.pages.slice(doc.pages.length).map((p) => (
                <svg
                  key={p.id}
                  viewBox={
                    "0 0 " + (doc.width || 1440) + " " + (doc.height || 1920)
                  }
                >
                  {p.frames.map((a) => (
                    <g key={a.id}>
                      <rect
                        x={a.x}
                        y={a.y}
                        width={a.w}
                        height={a.h}
                        stroke="#92a6b9"
                        fill={
                          a.kind === "Text" && tab === "Pages"
                            ? "#eff3f6"
                            : a.fill
                        }
                      />
                      <text
                        x={a.x + 8}
                        y={a.y + Math.min(50, a.h)}
                        fill={a.ink}
                        fontSize={40}
                      >
                        {a.text.slice(0, 35)}
                      </text>
                    </g>
                  ))}
                </svg>
              ))}
            </div>
            <button
              className="primary"
              onClick={() => {
                change(next);
                select(doc.pages.length);
              }}
            >
              Append draft pages
            </button>
          </>
        )}
        {tab === "Type" && (
          <>
            <strong>{f?.label || "Select an article on the page"}</strong>
            <small>
              Compare seven word spacing settings for justification and short
              last lines. Preserve the original text and point size.
            </small>
            <button
              disabled={!f}
              onClick={() => run(() => replace(optimize(doc, f!)))}
            >
              Optimize paragraph spacing
            </button>
            <strong>SHREE-MAN7 reference check</strong>
            <small>
              Choose a font-specific JSON mapping with approved samples for
              every key. Review the result before converting a plain, unlinked
              frame.
            </small>
            <input
              aria-label="SHREE mapping"
              type="file"
              accept=".json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                F("");
                if (file)
                  run(async () => {
                    if (file.size > 2000000) throw Error("File exceeds 2 MB");
                    const s = await file.text();
                    if (
                      !f ||
                      f.next ||
                      f.kind !== "Text" ||
                      f.marks?.length ||
                      doc.pages.some((q) =>
                        q.frames.some((a) => a.next === f.id),
                      ) ||
                      f.locked ||
                      f.masterItem ||
                      page.sealed
                    )
                      throw Error("Select a plain SHREE article.");
                    const t = verified(f.text, f.font, s);
                    F(t);
                    R("All reference pairs matched.");
                  });
              }}
            />
            {raw && (
              <>
                <textarea readOnly value={raw} />
                <button
                  onClick={() =>
                    replace({
                      text: raw,
                      font: fontFor(raw, f!.font),
                      script: /[ꯀ-꯿]/u.test(raw) ? "mni-Mtei" : "mni-Beng",
                    })
                  }
                >
                  Apply reviewed Unicode copy
                </button>
              </>
            )}
          </>
        )}
        {tab === "Artwork" && (
          <>
            <strong>Vector burst</strong>
            <label>
              Points · {points}
              <input
                type="range"
                min={4}
                max={40}
                value={points}
                onChange={(e) => P(+e.target.value)}
              />
            </label>
            <svg width="100" height="100">
              <polygon fill={accent} points={burst(points, 29).join(" ")} />
            </svg>
            <div className="row">
              <input
                type="color"
                aria-label="Burst colour"
                value={accent}
                onChange={(e) => A(e.target.value)}
              />
              <button
                disabled={page.sealed}
                onClick={() =>
                  edit([
                    ...page.frames,
                    frame("Drawing", doc.margin, doc.margin, 210, 210, {
                      label: "Burst",
                      shape: "Pen",
                      path: burst(points, 29),
                      fill: accent,
                      stroke: 0,
                    }),
                  ])
                }
              >
                Insert editable vector
              </button>
              <button
                disabled={!f?.path || f.locked || f.masterItem || page.sealed}
                onClick={() =>
                  replace({ path: f!.path!.map(([x, y]) => [100 - x, y]) })
                }
              >
                Reflect path
              </button>
            </div>
            <strong>Photograph · RGB copy</strong>
            <label>
              Midtone gamma · {mid}
              <input
                type="range"
                min=".4"
                max="2"
                step=".05"
                value={mid}
                onChange={(e) => G(+e.target.value)}
              />
            </label>
            <label>
              Edge sharpening · {sharp}
              <input
                type="range"
                min="0"
                max="2"
                step=".05"
                value={sharp}
                onChange={(e) => S(+e.target.value)}
              />
            </label>
            <button
              disabled={!f?.photo || f.directCMYK}
              onClick={() =>
                run(async () => {
                  const key = id(),
                    data = await tone(doc.assets[f!.photo], mid, sharp);
                  replace({ photo: key }, { ...doc.assets, [key]: data });
                })
              }
            >
              Apply to new image copy
            </button>
          </>
        )}
        {tab === "Press" && (
          <>
            <strong>Output profile and ink coverage</strong>
            <div className="row">
              <button
                onClick={() =>
                  run(async () => {
                    setProfile(await api.profile(false));
                    D(undefined);
                    R(JSON.stringify(await api.pressRecord(false)));
                  })
                }
              >
                Select CMYK ICC
              </button>
              <button
                onClick={() =>
                  run(async () =>
                    R(JSON.stringify(await api.pressRecord(false))),
                  )
                }
              >
                Check ICC header
              </button>
              <button
                disabled={page.sealed}
                onClick={() => edit(inkPage(page, doc.inkLimit ?? 240).frames)}
              >
                Limit page solids to {doc.inkLimit ?? 240}%
              </button>
            </div>
            <small>
              Preserves K and scales CMY for editable process swatches. Check
              images, spot inks and overlapping objects on the final
              separations.
            </small>
            <strong>Job verification</strong>
            <small>
              Attach the exported PDF and its independent validator report.
              Folio records both file hashes. A press operator must verify the
              report and physical measurements.
            </small>
            <button
              onClick={() =>
                run(async () => {
                  D(await api.pressRecord(true));
                  K([]);
                  U("");
                })
              }
            >
              Identify PDF and report
            </button>
            {record && (
              <>
                <small>
                  {record.pdf} · {record.report} · {record.internal}
                </small>
                {tests.map((s) => (
                  <label key={s} className="check">
                    <input
                      type="checkbox"
                      checked={check.includes(s)}
                      onChange={(e) =>
                        K(
                          e.target.checked
                            ? [...check, s]
                            : check.filter((x) => x !== s),
                        )
                      }
                    />
                    {s}
                  </label>
                ))}
                <input
                  placeholder="Operator"
                  value={operator}
                  onChange={(e) => O(e.target.value)}
                />
                <textarea
                  placeholder="Plate readings, press and job reference"
                  value={note}
                  onChange={(e) => U(e.target.value)}
                />
                <button
                  disabled={!operator.trim() || !note.trim()}
                  onClick={() =>
                    run(async () =>
                      R(
                        (await api.output(
                          "json",
                          JSON.stringify(
                            {
                              ...record,
                              operator,
                              note,
                              check,
                              outstanding: tests.filter(
                                (s) => !check.includes(s),
                              ),
                              date: new Date().toISOString(),
                            },
                            null,
                            2,
                          ),
                        ))
                          ? "Saved operator record"
                          : "Cancelled",
                      ),
                    )
                  }
                >
                  Save press record
                </button>
              </>
            )}
          </>
        )}
        {tab === "Workspace" && (
          <>
            <strong>Save this desk arrangement</strong>
            <small>
              Captures theme, facing pages, zoom and the docked or floating
              Properties panel position.
            </small>
            <input
              placeholder="Workspace name"
              value={name}
              onChange={(e) => N(e.target.value)}
            />
            <button
              disabled={!name.trim()}
              onClick={() =>
                run(() => {
                  const a = [
                    { name, dark, spread, zoom, panels, floating },
                    ...saved.filter((v) => v.name !== name),
                  ].slice(0, 12);
                  localStorage.layouts7 = JSON.stringify(a);
                  V(a);
                })
              }
            >
              Save workspace
            </button>
            {saved.map((v) => (
              <div className="row" key={v.name}>
                <button
                  onClick={() => {
                    Dark(v.dark);
                    Spread(v.spread);
                    Z(v.zoom);
                    PanelsSet(v.panels);
                    Float({
                      x: Math.max(0, Math.min(innerWidth - 300, v.floating.x)),
                      y: Math.max(0, Math.min(innerHeight - 100, v.floating.y)),
                    });
                    close();
                  }}
                >
                  Restore {v.name}
                </button>
                <button
                  onClick={() => {
                    const a = saved.filter((x) => x !== v);
                    localStorage.layouts7 = JSON.stringify(a);
                    V(a);
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          </>
        )}
      </fieldset>
      {(busy || msg) && <p role="status">{busy ? "Working locally…" : msg}</p>}
    </div>
  );
}
