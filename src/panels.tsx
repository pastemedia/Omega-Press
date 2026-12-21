import React, { useState } from "react";
import * as UTIF from "utif";
import { Issue, Page, Frame, W, H, styles, frame, id, fonts } from "./model";
import {
  convert,
  word,
  master,
  applyMaster,
  autoLayout,
  readPicture,
  rankHeadlines,
} from "./pro";
const api = (window as any).desktop;
export function Import({ onText }: { onText: (text: string) => void }) {
  return (
    <label className="upload">
      Import Word
      <input
        hidden
        type="file"
        accept=".docx,.txt"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          e.target.value = "";
          try {
            onText(await word(file));
          } catch (err) {
            alert(String(err));
          }
        }}
      />
    </label>
  );
}
export function Writer({
  text,
  set,
  font,
  unicode,
  headline,
}: {
  text: string;
  set: (s: string) => void;
  font: string;
  unicode: () => void;
  headline: (s: string) => void;
}) {
  const [panel, P] = useState(""),
    [model, M] = useState(localStorage.model || "llama3.2"),
    [results, R] = useState(""),
    [pending, B] = useState(false);
  const converted = panel === "convert" ? convert(text) : null;
  return (
    <>
      <div className="row">
        <Import onText={set} />
        <button onClick={() => P(panel === "convert" ? "" : "convert")}>
          Legacy → Unicode
        </button>
        <button
          onClick={() => {
            P(panel === "ai" ? "" : "ai");
            R(rankHeadlines(text));
          }}
        >
          AI headlines
        </button>
      </div>
      {converted && (
        <div className="probox">
          <strong>SHREE-MAN7 · review before applying</strong>
          <small>
            Experimental Bengali-script conversion for the sample character set.
            Check vowels, conjuncts and mixed English.{" "}
            {converted.unknown ? "Unmapped symbols: " + converted.unknown : ""}
          </small>
          <div className="reading">{converted.out}</div>
          <button
            onClick={() => {
              unicode();
              set(converted.out);
              P("");
            }}
          >
            Use Unicode draft
          </button>
        </div>
      )}
      {panel === "ai" && (
        <div className="probox">
          <small>
            Rank phrases offline using TextRank, or generate new headlines with
            an installed local Ollama model. Check all suggestions before use.
          </small>
          <button
            disabled={!text.trim()}
            onClick={() => R(rankHeadlines(text))}
          >
            Suggest from copy
          </button>
          <div className="row">
            <input
              aria-label="Ollama model"
              value={model}
              onChange={(e) => M(e.target.value)}
            />
            <button
              disabled={!text.trim() || pending}
              onClick={async () => {
                B(true);
                localStorage.model = model;
                try {
                  R(await api.headlines(text, model));
                } catch {
                  R("");
                  alert("Start Ollama locally and check the model name.");
                } finally {
                  B(false);
                }
              }}
            >
              {pending ? "Writing…" : "Generate"}
            </button>
          </div>
          {results
            .split("\n")
            .filter((a) => a.trim())
            .map((a, i) => (
              <button
                key={i}
                onClick={() => headline(a.replace(/^\d+[.)]\s*/, ""))}
              >
                {a}
              </button>
            ))}
          <small>
            Choose a suggestion to save the draft and add a movable headline
            above it.
          </small>
        </div>
      )}
    </>
  );
}
export function plateUrl(buf: Uint8Array) {
  const data = new Uint8Array(buf).buffer,
    page = UTIF.decode(data)[0];
  UTIF.decodeImage(data, page);
  const c = document.createElement("canvas");
  c.width = page.width;
  c.height = page.height;
  c.getContext("2d")!.putImageData(
    new ImageData(
      new Uint8ClampedArray(UTIF.toRGBA8(page)),
      page.width,
      page.height,
    ),
    0,
    0,
  );
  return c.toDataURL();
}
import { InkMap } from "./edition";
import { Ads } from "./production";
export function Panels({
  modal,
  doc,
  p,
  index,
  change,
  select,
  close,
  installed,
  plates,
}: {
  modal: string;
  doc: Issue;
  p: Page;
  index: number;
  change: (d: Issue) => void;
  select: (n: number, key?: string) => void;
  close: () => void;
  installed: string[];
  plates: string[];
}) {
  const [photos, photosSet] = useState<File[]>([]),
    [family, pick] = useState(fonts[0]),
    [busy, setBusy] = useState(false);
  const [input, T] = useState(""),
    [cols, C] = useState(Math.min(2, doc.columns)),
    [cm, D] = useState(10),
    [rate, R] = useState(100),
    [name, N] = useState(""),
    [channel, K] = useState(0);
  const W = doc.width || 1440,
    H = doc.height || 1920;
  const w = ((W - 2 * doc.margin + doc.gap) * cols) / doc.columns - doc.gap,
    h = (cm * 96) / 2.54;
  const replace = (q: Page) => {
    change({ ...doc, pages: doc.pages.map((a) => (a === p ? q : a)) });
    close();
  };
  if (modal === "Auto layout")
    return (
      <>
        <p>
          Start each story with its headline on a separate line. Put three
          hyphens (---) on a line between stories. Up to three stories share a
          page. Extra copy flows onto continuation pages.
        </p>
        <div className="row">
          <Import onText={T} />
          <label className="upload">
            {photos.length ? photos.length + " photos" : "Add photos"}
            <input
              hidden
              multiple
              type="file"
              accept="image/jpeg,image/png"
              onChange={(e) => photosSet(Array.from(e.target.files || []))}
            />
          </label>
          <select
            style={{ width: "45%" }}
            aria-label="Composition font"
            value={family}
            onChange={(e) => pick(e.target.value)}
          >
            {fonts.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
        <small>
          Optional JPEG or PNG photos are paired with stories in selection
          order, one per story.
        </small>
        <textarea
          value={input}
          placeholder={"Headline\nStory text…\n---\nNext headline\nStory text…"}
          onChange={(e) => T(e.target.value)}
        />
        <button
          className="primary"
          disabled={!input.trim() || busy}
          onClick={async () => {
            setBusy(true);
            try {
              const images = await Promise.all(photos.map(readPicture));
              if (
                images.length >
                input.split(/^---\s*$/m).filter((s) => s.trim()).length
              )
                throw Error("Select no more than one photo per story.");
              await document.fonts.load(
                '16px "' + family + '"',
                input.slice(0, 800),
              );
              const pages = autoLayout(doc, input, images, family);
              if (!pages.length) return;
              change({
                ...doc,
                assets: {
                  ...doc.assets,
                  ...Object.fromEntries(images.map((a) => [a.photo, a.url])),
                },
                pages: [...doc.pages, ...pages],
              });
              select(doc.pages.length);
            } catch (e) {
              alert(String(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Composing…" : "Append composed pages"}
        </button>
      </>
    );
  if (modal === "Ad calculator")
    return (
      <>
        <p>Use the issue grid to price and place a display advertisement.</p>
        <div className="pair">
          {[
            ["Columns", cols, C],
            ["Height (cm)", cm, D],
            ["Rate (₹ / column cm)", rate, R],
          ].map(([k, v, fn]: any) => (
            <label key={k}>
              {k}
              <input
                type="number"
                min="0"
                value={v}
                onChange={(e) => fn(+e.target.value)}
              />
            </label>
          ))}
        </div>
        <div className="paperSize">
          <strong>
            {((w / 96) * 2.54).toFixed(2)} × {cm} cm · {cols * cm} col cm · ₹
            {(rate * cm * cols).toLocaleString("en-IN", {
              maximumFractionDigits: 2,
            })}
          </strong>
        </div>
        <button
          className="primary"
          disabled={
            !Number.isInteger(cols) ||
            cols < 1 ||
            cols > doc.columns ||
            cm <= 0 ||
            h > H - 2 * doc.margin ||
            rate < 0
          }
          onClick={() => {
            const ad = frame(
              "Photo",
              W - doc.margin - w,
              H - doc.margin - h,
              w,
              h,
              {
                label: "Advertisement",
                fit: "contain",
                border: 1,
                wrapMode: "jump",
              },
            );
            replace({ ...p, frames: [...p.frames, ad] });
            select(index, ad.id);
          }}
        >
          Place ad frame at bottom right
        </button>
        <Ads {...{ doc, index, change, select, cols, h }} />
        <small>
          Double-click the new frame to place artwork. Price excludes taxes.
        </small>
      </>
    );
  if (modal === "Master pages")
    return (
      <>
        <p>
          Capture the current page’s running header, folio and locked frames.
          Applying a master places locked copies behind local content. Update
          from a source page to refresh all linked pages.
        </p>
        <div className="row">
          <input
            placeholder="Master name"
            value={name}
            onChange={(e) => N(e.target.value)}
          />
          <button
            className="primary"
            disabled={!name.trim()}
            onClick={() => {
              try {
                change(master(doc, p, name));
                N("");
              } catch (e) {
                alert(String(e));
              }
            }}
          >
            Create master
          </button>
        </div>
        {(doc.masters || []).map((m) => (
          <div key={m.id} className="row">
            <strong className="grow">
              {m.label} · {doc.pages.filter((q) => q.master === m.id).length}
            </strong>
            <button onClick={() => replace(applyMaster(p, m))}>
              Apply here
            </button>
            <button
              onClick={() => {
                try {
                  change(master(doc, p, m.label, m.id));
                } catch (e) {
                  alert(String(e));
                }
              }}
            >
              Update from page
            </button>
          </div>
        ))}
        {p.master && (
          <button onClick={() => replace(applyMaster(p))}>
            Remove master from this page
          </button>
        )}
      </>
    );
  if (modal === "Newsroom")
    return (
      <>
        <p>
          Save the issue to a shared folder. Assign pages and record review
          notes. Enable Share on each computer to work on separate frames. Close
          this dialog to resume syncing.
        </p>
        {doc.pages.map((q, i) => {
          const edit = (opts: Partial<Page>) =>
            change({
              ...doc,
              pages: doc.pages.map((a) => (a === q ? { ...a, ...opts } : a)),
            });
          return (
            <div key={q.id} className="probox">
              <div className="row">
                <button onClick={() => select(i)}>
                  {i + 1} · {q.label}
                </button>
                <input
                  placeholder="Assigned editor"
                  value={q.owner || ""}
                  onChange={(e) => edit({ owner: e.target.value })}
                />
                <select
                  aria-label="Review status"
                  value={q.stage || "Draft"}
                  onChange={(e) => edit({ stage: e.target.value })}
                >
                  {["Draft", "Editing", "Review", "Approved", "Printed"].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    ),
                  )}
                </select>
              </div>
              <input
                placeholder="Handoff notes"
                value={q.note || ""}
                onChange={(e) => edit({ note: e.target.value })}
              />
            </div>
          );
        })}
        <button className="primary" onClick={close}>
          Done
        </button>
      </>
    );
  if (modal === "SHREE proof")
    return (
      <>
        <p>
          Paste a known line of legacy copy and compare with your original. The
          installed-font check detects the family name. Review glyphs visually
          before printing.
        </p>
        <input
          aria-label="Proof text"
          value={input}
          placeholder="Paste a test line"
          onChange={(e) => T(e.target.value)}
        />
        {fonts.slice(4, 6).map((f) => (
          <div className="probox" key={f}>
            <strong>
              {f} · {installed.includes(f) ? "Detected" : "Not detected"}
            </strong>
            {installed.includes(f) && (
              <span style={{ fontFamily: f, fontSize: 23 }}>
                {input || "Òü´£¡àº"}
              </span>
            )}
          </div>
        ))}
        <small>Unicode estimate · verify spelling</small>
        <div className="reading">{convert(input || "Òü´£¡àº").out}</div>
        <button
          onClick={() => {
            const frames = fonts.slice(4, 6).flatMap((font, i) => [
              frame("Text", 72, 100 + 400 * i, 1260, 64, {
                ...styles.Headline,
                text: font,
              }),
              frame("Text", 72, 190 + 400 * i, 1260, 300, {
                font,
                text: input || "Òü´£¡àº",
                size: 28,
              }),
            ]);
            change({
              ...doc,
              pages: [...doc.pages, { id: id(), label: "Font proof", frames }],
            });
            select(doc.pages.length);
          }}
        >
          Append printable proof page
        </button>
      </>
    );
  if (modal === "Plate preview")
    return (
      <>
        <div className="row">
          {["Cyan", "Magenta", "Yellow", "Black", "Total ink"].map((c, i) => (
            <button key={c} data-active={i === channel} onClick={() => K(i)}>
              {c}
            </button>
          ))}
        </div>
        {channel === 4 ? (
          <InkMap plates={plates} limit={doc.inkLimit ?? 240} />
        ) : (
          <img className="plate" src={plates[channel]} />
        )}
        <small>
          Page {index + 1} · darker pixels indicate more ink. Preview at 72 dpi.
        </small>
      </>
    );
  return null;
}
