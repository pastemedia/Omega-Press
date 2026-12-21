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
export function idml(d: Issue) {
  const ns =
      'xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging"',
    files: Record<string, Uint8Array> = {
      mimetype: strToU8("application/vnd.adobe.indesign-idml-package"),
    };
  const w = (d.width || 1440) * 0.75,
    h = (d.height || 1920) * 0.75;
  let n = 100,
    refs = "";
  const xml = (k: string, t: string) =>
    (files[k] = strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + t,
    ));
  xml(
    "META-INF/container.xml",
    '<container><rootfiles><rootfile full-path="designmap.xml" media-type="text/xml"/></rootfiles></container>',
  );
  const stories = new Map<string, string>();
  for (const q of d.pages)
    for (const a of q.frames)
      if (a.kind === "Text" && a.text) {
        const key = "u" + n++,
          file = "Stories/Story_" + key + ".xml";
        stories.set(a.id, key);
        xml(
          file,
          `<idPkg:Story ${ns} DOMVersion="8.0"><Story Self="${key}"><ParagraphStyleRange AppliedParagraphStyle="ParagraphStyle/$ID/[No paragraph style]"><CharacterStyleRange AppliedCharacterStyle="CharacterStyle/$ID/[No character style]" PointSize="${a.size}">${a.text
            .split("\n")
            .map((t) => "<Content>" + escape(t) + "</Content>")
            .join(
              "<Br/>",
            )}</CharacterStyleRange></ParagraphStyleRange></Story></idPkg:Story>`,
        );
        refs += '<idPkg:Story src="' + file + '"/>';
      }
  let spreads = "";
  d.pages.forEach((q, i) => {
    const key = "u" + n++,
      file = "Spreads/Spread_" + key + ".xml";
    let items = "";
    for (const a of q.frames) {
      const story = stories.get(a.id);
      if (!story) continue;
      const nodes = [
        [0, 0],
        [0, a.h],
        [a.w, a.h],
        [a.w, 0],
      ]
        .map(([x, y]) => {
          const p = x * 0.75 + " " + y * 0.75;
          return `<PathPointType Anchor="${p}" LeftDirection="${p}" RightDirection="${p}"/>`;
        })
        .join("");
      items += `<TextFrame Self="u${n++}" ParentStory="${story}" ContentType="TextType" ItemLayer="u1" PreviousTextFrame="n" NextTextFrame="n" ItemTransform="1 0 0 1 ${a.x * 0.75} ${a.y * 0.75 - h / 2}"><Properties><PathGeometry><GeometryPathType PathOpen="false"><PathPointArray>${nodes}</PathPointArray></GeometryPathType></PathGeometry></Properties></TextFrame>`;
    }
    xml(
      file,
      `<idPkg:Spread ${ns} DOMVersion="8.0"><Spread Self="${key}" PageCount="1"><Page Self="u${n++}" Name="${i + 1}" GeometricBounds="0 0 ${h} ${w}" ItemTransform="1 0 0 1 0 ${-h / 2}" AppliedMaster="n"/>${items}</Spread></idPkg:Spread>`,
    );
    spreads += '<idPkg:Spread src="' + file + '"/>';
  });
  xml(
    "designmap.xml",
    `<Document ${ns} DOMVersion="8.0" Self="d" StoryList="${[...stories.values()].join(" ")}"><Layer Self="u1" Name="Copy"/>${spreads}${refs}</Document>`,
  );
  return zipSync(files, { level: 0 });
}
export function readIDML(input: Uint8Array) {
  let size = 0;
  const parts = unzipSync(input, {
    filter: (v) => {
      if (!/^Stories\/[^/]+\.xml$/i.test(v.name)) return false;
      size += v.originalSize;
      if (size > 16e6) throw Error("Story data exceeds 16 MB");
      return true;
    },
  });
  const stories = Object.values(parts)
    .map((v) => {
      const xml = strFromU8(v);
      if (/<!DOCTYPE/i.test(xml)) throw Error("Unsupported XML");
      const tree = new DOMParser().parseFromString(xml, "application/xml");
      if (tree.querySelector("parsererror")) throw Error("Invalid IDML story");
      return Array.from(tree.querySelectorAll("Content,Br"))
        .map((t) => (t.nodeName === "Br" ? "\n" : t.textContent))
        .join("");
    })
    .filter(Boolean);
  if (!stories.length) throw Error("No stories found");
  return stories;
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
          <button onClick={() => run(() => api.output("html", paper(doc)))}>
            Export HTML edition
          </button>
        </>
      )}
      {tab === "IDML" && (
        <>
          <p>
            Experimental text exchange. Export story frames or append imported
            stories to fresh pages. Images, linked layout and styles require
            reconstruction.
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
                    const texts = readIDML(
                      new Uint8Array(await file.arrayBuffer()),
                    );
                    const pages = texts.map((t) => ({
                      id: id(),
                      label: "Imported story",
                      frames: [
                        frame(
                          "Text",
                          doc.margin,
                          doc.margin,
                          (doc.width || 1440) - 2 * doc.margin,
                          (doc.height || 1920) - 2 * doc.margin,
                          { text: t, cols: Math.min(3, doc.columns) },
                        ),
                      ],
                    }));
                    change({ ...doc, pages: [...doc.pages, ...pages] });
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
            Check the official Omega-Press releases on GitHub. Downloads require
            confirmation. Install the verified EXE manually after closing Folio.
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
