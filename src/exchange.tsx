import React, { useState } from "react";
import { zipSync, unzipSync, strFromU8, strToU8 } from "fflate";
import { Issue, Page, frame, id } from "./model";

const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function paper(d: Issue) {
  const content = d.pages
    .map(
      (q, i) =>
        '<section id="p' +
        (i + 1) +
        '"><small>' +
        escape(q.label) +
        " · " +
        (i + 1) +
        "</small>" +
        [...q.frames]
          .sort((a, b) => a.y - b.y || a.x - b.x)
          .map((a) => {
            if (
              a.kind === "Photo" &&
              /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(
                d.assets[a.photo],
              )
            )
              return (
                '<img loading="lazy" alt="" src="' + d.assets[a.photo] + '">'
              );
            if (!a.text) return "";
            const tag = a.size >= 19 ? "h2" : "p";
            return (
              "<" +
              tag +
              ">" +
              escape(
                a.text
                  .replaceAll("{{date}}", d.date)
                  .replaceAll("{{page}}", String(i + 1))
                  .replaceAll("{{edition}}", d.edition),
              ) +
              "</" +
              tag +
              ">"
            );
          })
          .join("") +
        "</section>",
    )
    .join("");
  return (
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src ' +
    "'none'; style-src 'unsafe-inline'; img-src data:" +
    '"><title>' +
    escape(d.title) +
    "</title><style>body{max-width:42rem;margin:auto;padding:5vw;color:#152437;font:1.17rem/1.6 Georgia,serif}h1,h2{line-height:1.2}img{max-width:100%;height:auto}nav{display:flex;gap:1em;flex-wrap:wrap}a,small{color:#006357;font:600 1rem sans-serif}section{margin:2em 0;border-top:3px solid;padding-top:1em}p{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>" +
    escape(d.title) +
    "</h1><nav>" +
    d.pages
      .map((q, i) => '<a href="#p' + (i + 1) + '">Page ' + (i + 1) + "</a>")
      .join("") +
    "</nav>" +
    content
  );
}
import { idml, readIDML } from "./interchange";
export function flip(d: Issue) {
  const html = paper(d);
  return html
    .replace(
      "</style>",
      `section{display:none;scroll-margin-top:1rem}section:target,body:not(:has(section:target)) section:first-of-type{display:block;animation:turn .27s ease-out;transform-origin:left center}@keyframes turn{from{opacity:.4;transform:perspective(1000px) rotateY(-12deg)}}@media(prefers-reduced-motion:reduce){section{animation:none!important}}@media print{section{display:block;break-before:page}}.turn{display:flex;justify-content:space-between;background:#f3f5f5;padding:1rem}</style>`,
    )
    .replace(
      /<section id="p(\d+)">/g,
      (tag, k) =>
        tag +
        '<nav class="turn">' +
        (+k > 1 ? '<a href="#p' + (+k - 1) + '">← Previous</a>' : "") +
        "<small>" +
        k +
        " / " +
        d.pages.length +
        "</small>" +
        (+k < d.pages.length ? '<a href="#p' + (+k + 1) + '">Next →</a>' : "") +
        "</nav>",
    );
}
export function Exchange({
  api,
  doc,
  tab,
  change,
  select,
  add,
  index,
  team,
  connect,
}: any) {
  const [message, M] = useState(""),
    [busy, B] = useState(false),
    [page, P] = useState(1),
    [language, L] = useState("eng"),
    [url, U] = useState(""),
    [token, T] = useState("");
  async function run(fn: () => Promise<any>) {
    B(true);
    M("Working…");
    try {
      const result = await fn();
      M(typeof result === "string" ? result : result ? "Saved" : "Cancelled");
    } catch (e) {
      M(String(e));
    } finally {
      B(false);
    }
  }
  return (
    <fieldset className="exchange" disabled={busy}>
      {tab === "E-paper" && (
        <>
          <p>
            Export a standalone mobile reading edition in page order. Linked
            stories appear in full at their first frame. Review reading order
            and convert legacy text to Unicode before distribution.
          </p>
          <button onClick={() => run(() => api.output("html", flip(doc)))}>
            Export flipbook
          </button>
          <button onClick={() => run(() => api.output("html", paper(doc)))}>
            Export HTML edition
          </button>
        </>
      )}
      {tab === "IDML" && (
        <>
          <p>
            Experimental layout exchange. Imports append pages scaled to this
            trim. Review linked frames, placed art, typography and overset.
            External links, complex effects and masters need manual review.
          </p>
          <button onClick={() => run(() => api.output("idml", idml(doc)))}>
            Export IDML
          </button>
          <label>
            Import IDML
            <input
              type="file"
              accept=".idml"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file)
                  run(async () => {
                    if (file.size > 64e6) throw Error("Maximum 64 MB");
                    const next = readIDML(
                      new Uint8Array(await file.arrayBuffer()),
                      doc,
                    );
                    change(next);
                    select(doc.pages.length);
                  });
              }}
            />
          </label>
        </>
      )}
      {tab === "PDF and OCR" && (
        <>
          <label>
            PDF page
            <input
              type="number"
              min="1"
              value={page}
              onChange={(e) => P(+e.target.value)}
            />
          </label>
          <label>
            OCR language
            <select value={language} onChange={(e) => L(e.target.value)}>
              <option value="eng">English</option>
              <option value="ben">Bengali script</option>
              <option value="ben+eng">Bengali and English</option>
            </select>
          </label>
          <small>
            Requires Ghostscript for PDFs and Tesseract with matching language
            data for OCR. Inspect recognition before using the text.
          </small>
          {["Place PDF page", "Read PDF text", "OCR scan"].map((s, i) => (
            <button
              key={s}
              onClick={() =>
                run(async () => {
                  const r = await api.importPage(i, page, language);
                  if (!r) return;
                  if (r.text)
                    add("Text", { text: r.text, label: "Imported copy" });
                  else {
                    const img = new Image();
                    img.src = r.url;
                    await img.decode();
                    const k = id(),
                      factor = Math.min(
                        ((doc.width || 1440) - 2 * doc.margin) / img.width,
                        ((doc.height || 1920) - 2 * doc.margin) / img.height,
                      );
                    add(
                      "Photo",
                      {
                        photo: k,
                        iw: img.width,
                        ih: img.height,
                        w: img.width * factor,
                        h: img.height * factor,
                        x: doc.margin,
                        y: doc.margin,
                        fit: "contain",
                      },
                      [k, r.url],
                    );
                  }
                })
              }
            >
              {s}
            </button>
          ))}
        </>
      )}
      {tab === "Press checks" && (
        <>
          <p>
            Review a finished PDF for PDF/X-4 identification, embedded output
            profile, page boxes and font files. This structural check does not
            certify ISO compliance.
          </p>
          <button onClick={() => run(() => api.inspectPDF())}>
            Inspect PDF/X-4
          </button>
        </>
      )}
      {tab === "Updates" && (
        <>
          <p>
            Check the official Omega-Press releases on GitHub. Choose manual or
            automatic downloads. Install the verified EXE manually after closing
            Folio.
          </p>
          <button onClick={() => run(() => api.updateApp(false))}>
            Check for updates
          </button>
          <button onClick={() => run(() => api.updateApp(true))}>
            Download newer installer
          </button>
          <label className="check">
            <input
              type="checkbox"
              defaultChecked={localStorage.checkUpdates === "yes"}
              onChange={(e) =>
                (localStorage.checkUpdates = e.target.checked ? "yes" : "no")
              }
            />
            Check automatically on startup
          </label>
          <label className="check">
            <input
              type="checkbox"
              defaultChecked={localStorage.stageUpdates === "yes"}
              onChange={(e) =>
                (localStorage.stageUpdates = e.target.checked ? "yes" : "no")
              }
            />
            Save verified updates to Downloads during startup checks
          </label>
        </>
      )}
      {tab === "Team server" && (
        <>
          <p>
            Connect to a trusted Folio HTTPS newsroom with your editor token.
            Save your work before joining. The shared issue will replace the
            current view.
          </p>
          {team ? (
            <button onClick={() => connect(false)}>Disconnect</button>
          ) : (
            <>
              <label>
                Server URL
                <input
                  placeholder="https://news.example.org:8443"
                  value={url}
                  onChange={(e) => U(e.target.value)}
                />
              </label>
              <label>
                Access token
                <input
                  type="password"
                  value={token}
                  onChange={(e) => T(e.target.value)}
                />
              </label>
              <button onClick={() => run(() => connect(true, url, token))}>
                Join newsroom
              </button>
            </>
          )}
        </>
      )}
      <small
        role="status"
        style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
      >
        {message}
      </small>
    </fieldset>
  );
}
