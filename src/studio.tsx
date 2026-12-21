import { Office } from "./office";
import React, { useState as state, useEffect, useRef } from "react";
import { Issue, Frame, Booking, id, Page, frame } from "./model";
import { compose, typography } from "./layout";
import { lang, rebase } from "./type";
import { placeAd } from "./production";
import { Exchange } from "./exchange";
import {
  GripHorizontal,
  PanelRight,
  PanelLeft,
  PanelsTopLeft,
  PenTool,
  BookOpen,
  Columns2,
  Newspaper,
  Users,
  Download,
  FileInput,
  CalendarDays,
  ScanLine,
} from "lucide-react";

export function resize(doc: Issue, width: number, height: number) {
  const x = width / (doc.width || 1440),
    y = height / (doc.height || 1920);
  const page = (q: Page) => ({
    ...q,
    frames: q.frames.map((a) => ({
      ...a,
      x: a.x * x,
      y: a.y * y,
      w: a.w * x,
      h: a.h * y,
    })),
  });
  return {
    ...doc,
    width,
    height,
    pages: doc.pages.map(page),
    masters: doc.masters?.map(page),
    margin: Math.round(doc.margin * Math.min(x, y)),
    gap: Math.round(doc.gap * x),
  };
}
function Size({ doc, change, close }: any) {
  const [w, W] = state(+(((doc.width || 1440) * 25.4) / 96).toFixed(2)),
    [h, H] = state(+(((doc.height || 1920) * 25.4) / 96).toFixed(2));
  return (
    <>
      <div className="row">
        {[
          ["Press", 381, 508],
          ["Tabloid", 279.4, 431.8],
          ["A3", 297, 420],
          ["A4", 210, 297],
          ["Letter", 215.9, 279.4],
        ].map(([s, w, h]) => (
          <button
            key={s}
            onClick={() => {
              W(+w);
              H(+h);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="pair">
        <label>
          Width (mm)
          <input type="number" value={w} onChange={(e) => W(+e.target.value)} />
        </label>
        <label>
          Height (mm)
          <input type="number" value={h} onChange={(e) => H(+e.target.value)} />
        </label>
      </div>
      <button
        onClick={() => {
          W(h);
          H(w);
        }}
      >
        Swap orientation
      </button>
      <p>
        Apply to every page and master. Frames scale with the paper. Type
        retains its point size. Review overflow and photo crops after resizing.
      </p>
      <button
        className="primary"
        disabled={[w, h].some((v) => v < 101.6 || v > 1219.2)}
        onClick={() => {
          change(resize(doc, (w * 96) / 25.4, (h * 96) / 25.4));
          close();
        }}
      >
        Resize issue
      </button>
    </>
  );
}
export function PanelHandle({ panels, PanelsSet, floating, Float }: any) {
  return (
    <div className="panelTools">
      <span
        onPointerDown={(e) => {
          if (panels !== "Floating") return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const dx = e.clientX - floating.x,
            dy = e.clientY - floating.y;
          e.currentTarget.onpointermove = (ev) => {
            if (ev.buttons)
              Float({
                x: Math.max(0, Math.min(innerWidth - 302, ev.clientX - dx)),
                y: Math.max(0, Math.min(innerHeight - 100, ev.clientY - dy)),
              });
          };
        }}
      >
        <GripHorizontal size={16} />
        {panels === "Floating" ? "Move panel" : "Workspace"}
      </span>
      {[
        [PanelLeft, "Left"],
        [PanelsTopLeft, "Floating"],
        [PanelRight, "Docked"],
      ].map(([Icon, s]: any) => (
        <button
          key={s}
          aria-label={s + " panel"}
          title={s + " panel"}
          data-active={panels === s}
          onClick={() => PanelsSet(s)}
        >
          <Icon size={15} />
        </button>
      ))}
    </div>
  );
}
export function FitReport({ doc, source, draft, draftFont, marks }: any) {
  const [rest, R] = state<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      const pages = doc.pages.map((q: Page) => ({
        ...q,
        frames: q.frames.map((a) =>
          a === source ? { ...a, text: draft, font: draftFont, marks } : a,
        ),
      }));
      R(compose({ ...doc, pages }).leftovers[source.id] || "");
    }, 130);
    return () => clearTimeout(timer);
  }, [doc, source, draft, draftFont, marks]);
  if (source.kind !== "Text") return null;
  return (
    <div role="status" className={"fitReport " + (rest ? "overset" : "")}>
      {rest === null
        ? "Measuring…"
        : rest
          ? "Overflow · " +
            Array.from(new Intl.Segmenter("mni").segment(rest)).length +
            " graphemes · " +
            rest.slice(0, 48) +
            "…"
          : "Fits linked frames"}
    </div>
  );
}
export function Inline({
  doc,
  root,
  a,
  done,
  scale,
}: {
  doc: Issue;
  root: Frame;
  a: Frame;
  scale: number;
  done: (opts?: Partial<Frame>) => void;
}) {
  const [text, T] = state(root.text),
    end = useRef(false);
  useEffect(() => {
    const api = (window as any).desktop;
    if (text !== root.text) api.dirty(true);
  }, [text]);
  const marks = React.useMemo(
    () => rebase(root.marks, root.text, text),
    [text, root],
  );
  function finish(cancel = false) {
    if (end.current) return;
    end.current = true;
    done(cancel || text === root.text ? undefined : { text, marks });
  }
  return (
    <div
      className="direct"
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <textarea
        autoFocus
        lang={lang(root)}
        aria-label="Type on page"
        spellCheck={false}
        value={text}
        onChange={(e) => T(e.target.value)}
        onBlur={() => finish()}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (
            e.key === "Escape" ||
            (e.ctrlKey && ["Enter", "s"].includes(e.key))
          ) {
            e.preventDefault();
            finish(e.key === "Escape");
          }
        }}
        style={{
          ...typography(root),
          fontSize: Math.max((root.size * 96) / 72, 14 / scale),
          color: "#17243a",
          lineHeight: 1.35,
        }}
      />
      <div className="directInfo" style={{ fontSize: 12 / scale }}>
        <FitReport
          doc={doc}
          source={root}
          draft={text}
          draftFont={root.font}
          marks={marks}
        />
        <span>Ctrl+Enter · Apply &nbsp; Esc · Cancel</span>
      </div>
    </div>
  );
}
export function FormatPanel({ f, patch, edit }: any) {
  return (
    <>
      {f.kind === "Text" && (
        <div className="probox">
          <button onClick={edit}>Type on page · F2</button>
          {f.cols > 1 && (
            <label className="check">
              <input
                type="checkbox"
                checked={!!f.balanceColumns}
                onChange={(e) => patch({ balanceColumns: e.target.checked })}
              />
              Balance column depths
            </label>
          )}
          <label>
            Word space (px)
            <input
              type="number"
              min={-2}
              max={20}
              step=".25"
              value={f.wordSpace || 0}
              onChange={(e) =>
                patch({
                  wordSpace: Math.max(-2, Math.min(20, +e.target.value)),
                })
              }
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!f.balance}
              onChange={(e) => patch({ balance: e.target.checked })}
            />
            Balance short lines
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!f.strictBreak}
              onChange={(e) => patch({ strictBreak: e.target.checked })}
            />
            Strict line breaking
          </label>
        </div>
      )}
      {["Box", "Rule"].includes(f.kind) && (
        <details>
          <summary>Spot ink and overprint</summary>
          <p>
            Set a process fill below for the alternate colour. Use a
            press-approved ink name.
          </p>
          <label>
            Spot name
            <input
              maxLength={40}
              value={f.spot || ""}
              onChange={(e) =>
                patch({ spot: e.target.value.replace(/[^a-zA-Z0-9 _-]/g, "") })
              }
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!f.overprint}
              onChange={(e) => patch({ overprint: e.target.checked })}
            />
            Overprint fill
          </label>
        </details>
      )}
    </>
  );
}

const shapes = ["Ellipse", "Triangle", "Star", "Pen", "Bézier"];
export function Art({ a, ink, paint, uid }: any) {
  const pts = a.path || [],
    gradient = "grad" + uid;
  const d =
    a.shape === "Pen"
      ? "M" + pts.map((p: number[]) => p.join(" ")).join(" L") + " Z"
      : a.shape === "Bézier"
        ? "M" + pts[0] + " C" + pts.slice(1).join(" ")
        : "";
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ display: "block" }}
    >
      <defs>
        <linearGradient id={gradient}>
          <stop stopColor={paint} />
          <stop offset="1" stopColor={a.gradient || paint} />
        </linearGradient>
      </defs>
      <g
        fill={a.gradient ? "url(#" + gradient + ")" : paint}
        stroke={ink}
        strokeWidth={a.stroke ?? 1}
      >
        {a.shape === "Ellipse" ? (
          <ellipse cx="50" cy="50" rx="48" ry="48" />
        ) : d ? (
          <path d={d} />
        ) : (
          <polygon
            points={
              a.shape === "Triangle"
                ? "50,3 97,97 3,97"
                : "50,3 62,36 97,36 69,57 81,95 50,73 19,95 31,57 3,36 38,36"
            }
          />
        )}
      </g>
    </svg>
  );
}
export function Drawing({ f, patch }: any) {
  const ref = useRef<SVGSVGElement>(null);
  return (
    <div className="probox">
      <strong>{f.shape}</strong>
      <label>
        Line weight (%)
        <input
          type="number"
          value={f.stroke ?? 1}
          onChange={(e) =>
            patch({ stroke: Math.max(0, Math.min(20, +e.target.value)) })
          }
        />
      </label>
      <label>
        Gradient end
        <input
          type="color"
          value={f.gradient || "#ffffff"}
          onChange={(e) =>
            patch({ gradient: e.target.value, processFill: undefined })
          }
        />
      </label>
      <button onClick={() => patch({ gradient: undefined })}>Solid fill</button>
      {f.path && (
        <>
          <small>
            Drag nodes to reshape. Click the grid to add pen points.
          </small>
          <svg
            ref={ref}
            viewBox="0 0 100 100"
            style={{
              background: "#e5eff5",
              width: "100%",
              touchAction: "none",
            }}
            onPointerDown={(e) => {
              if (f.shape !== "Pen" || e.target !== e.currentTarget) return;
              const b = e.currentTarget.getBoundingClientRect();
              patch({
                path: [
                  ...f.path,
                  [
                    ((e.clientX - b.left) * 100) / b.width,
                    ((e.clientY - b.top) * 100) / b.height,
                  ],
                ],
              });
            }}
          >
            <polyline
              stroke="#66798a"
              strokeWidth=".6"
              fill="none"
              pointerEvents="none"
              points={f.path.join(" ")}
            />
            {f.path.map(([x, y]: number[], i: number) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                r="3"
                fill="#007567"
                onPointerDown={(e) => {
                  const el = e.currentTarget,
                    b = ref.current!.getBoundingClientRect();
                  el.setPointerCapture(e.pointerId);
                  const point = (v: number) =>
                    Math.max(0, Math.min(100, Math.round((v * 100) / b.width)));
                  el.onpointermove = (ev) => {
                    if (ev.buttons) {
                      el.setAttribute("cx", String(point(ev.clientX - b.left)));
                      el.setAttribute("cy", String(point(ev.clientY - b.top)));
                    }
                  };
                  el.onpointerup = (ev) =>
                    patch({
                      path: f.path.map((p: number[], j: number) =>
                        i === j
                          ? [
                              point(ev.clientX - b.left),
                              point(ev.clientY - b.top),
                            ]
                          : p,
                      ),
                    });
                }}
              />
            ))}
          </svg>
          {f.shape === "Pen" && (
            <button
              disabled={f.path.length <= 3}
              onClick={() => patch({ path: f.path.slice(0, -1) })}
            >
              Remove last node
            </button>
          )}
        </>
      )}
    </div>
  );
}
function Ledger({
  doc,
  index,
  change,
  select,
  api,
}: {
  doc: Issue;
  index: number;
  change: (d: Issue) => void;
  select: (n: number, k: string) => void;
  api: any;
}) {
  const all = doc.bookings || [],
    [b, B] = state<Booking>(() => ({
      id: id(),
      client: "",
      reference: "",
      date: new Date().toISOString().slice(0, 10),
      cols: 2,
      cm: 10,
      rate: 100,
      paid: 0,
    })),
    [filter, F] = state("");
  const total = (v: Booking) => Math.round(v.cols * v.cm * v.rate * 100) / 100;
  const rows = all
    .filter((v) =>
      (v.client + " " + v.reference)
        .toLowerCase()
        .includes(filter.toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  function save(place = false) {
    try {
      const result = place
        ? placeAd(doc, index, b.cols, (b.cm * 96) / 2.54, {
            label: "Ad · " + b.client,
          })
        : null;
      const item = result ? { ...b, frame: result.ad.id } : b;
      change({
        ...doc,
        pages: result?.pages || doc.pages,
        bookings: [...all.filter((v) => v.id !== b.id), item],
      });
      if (result) select(result.page, result.ad.id);
      else B({ ...b, id: id(), reference: "", paid: 0, frame: undefined });
    } catch (e) {
      alert(String(e));
    }
  }
  const [csvStatus, CSV] = state("");
  const page = doc.pages.findIndex((q) =>
    q.frames.some((f) => f.id === b.frame),
  );
  const valid =
    b.client.trim() &&
    b.date &&
    Number.isInteger(b.cols) &&
    b.cols > 0 &&
    b.cols <= doc.columns &&
    b.cm > 0 &&
    b.rate >= 0 &&
    b.paid >= 0;
  return (
    <>
      <div className="pair">
        {(
          ["client", "reference", "date", "cols", "cm", "rate", "paid"] as const
        ).map((k, i) => (
          <label key={k}>
            {
              [
                "Client",
                "Booking reference",
                "Insertion date",
                "Columns",
                "Height (cm)",
                "Rate ₹ / col cm",
                "Paid ₹",
              ][i]
            }
            <input
              type={i < 2 ? "text" : i === 2 ? "date" : "number"}
              value={b[k]}
              onChange={(e) =>
                B({ ...b, [k]: i < 3 ? e.target.value : +e.target.value })
              }
            />
          </label>
        ))}
      </div>
      <strong>
        ₹{total(b)} before tax · ₹{(total(b) - b.paid).toFixed(2)} due
      </strong>
      <div className="row">
        <button disabled={!valid} onClick={() => save()}>
          Save booking
        </button>
        {page < 0 ? (
          <button
            className="primary"
            disabled={!valid}
            onClick={() => save(true)}
          >
            Book and place
          </button>
        ) : (
          <button onClick={() => select(page, b.frame!)}>
            Show page {page + 1}
          </button>
        )}
      </div>
      <input
        aria-label="Search bookings"
        placeholder="Client or reference"
        value={filter}
        onChange={(e) => F(e.target.value)}
      />
      {rows.map((v) => (
        <button key={v.id} onClick={() => B(v)}>
          {v.date} · {v.client} · {v.reference} · ₹{total(v)}
        </button>
      ))}
      <button
        disabled={!rows.length}
        onClick={() =>
          api
            .output(
              "csv",
              "Client,Reference,Date,Columns,Height cm,Rate,Amount,Paid,Balance\r\n" +
                rows
                  .map((v) =>
                    [
                      v.client,
                      v.reference,
                      v.date,
                      v.cols,
                      v.cm,
                      v.rate,
                      total(v),
                      v.paid,
                      (total(v) - v.paid).toFixed(2),
                    ]
                      .map(
                        (t) =>
                          '"' +
                          String(t)
                            .replace(/^[\s=+@-]/, "'$&")
                            .replaceAll('"', '""') +
                          '"',
                      )
                      .join(","),
                  )
                  .join("\r\n"),
            )
            .then((ok: boolean) => {
              if (ok) CSV("Billing CSV saved");
            })
            .catch((e: any) => alert(e))
        }
      >
        Export billing CSV
      </button>
      <small role="status">{csvStatus}</small>
      <small>
        Bookings are stored in this issue. Save before switching records.
        Amounts exclude taxes.
      </small>
    </>
  );
}

export function Studio(props: any) {
  const { modal, add, close } = props;
  const [tab, set] = state("");
  useEffect(() => set(""), [modal]);
  if (modal === "Versions") return <Office {...props} tab="Versions" />;
  if (modal !== "Studio" && modal !== "Page size") return null;
  const current = modal === "Page size" ? modal : tab;
  return !current ? (
    <>
      <div className="studioGrid">
        {[
          [Columns2, "Page size"],
          [PenTool, "Draw"],
          [CalendarDays, "Ad register"],
          [FileInput, "PDF and OCR"],
          [BookOpen, "IDML"],
          [Newspaper, "E-paper"],
          [ScanLine, "Press checks"],
          [Users, "Team server"],
          [Users, "Customers"],
          [BookOpen, "Language"],
          [PenTool, "Recipes"],
          [Download, "Updates"],
        ].map(([Icon, s]: any) => (
          <button key={s} onClick={() => set(s)}>
            <Icon size={22} />
            {s}
          </button>
        ))}
      </div>
      <small>
        F2 edits text on the page. Enter opens the story editor. F4 hides or
        restores panels.
      </small>
    </>
  ) : (
    <>
      {tab && (
        <div className="row">
          <button onClick={() => set("")}>← Studio</button>
          <strong>{tab}</strong>
        </div>
      )}
      {current === "Page size" ? (
        <Size {...props} />
      ) : current === "Draw" ? (
        <>
          {shapes.map((shape) => (
            <button
              key={shape}
              onClick={() =>
                add("Drawing", {
                  label: shape,
                  shape,
                  fill: "#0b9283",
                  ink: "#143450",
                  stroke: 1,
                  path:
                    shape === "Pen"
                      ? [
                          [10, 90],
                          [20, 12],
                          [90, 75],
                        ]
                      : shape === "Bézier"
                        ? [
                            [4, 80],
                            [20, 2],
                            [70, 5],
                            [96, 80],
                          ]
                        : undefined,
                })
              }
            >
              {shape}
            </button>
          ))}
          <p>
            Use the Properties panel to edit nodes, line weight and gradient.
          </p>
        </>
      ) : current === "Ad register" ? (
        <Ledger {...props} />
      ) : ["Customers", "Language", "Recipes"].includes(current) ? (
        <Office {...props} tab={current} />
      ) : (
        <Exchange {...props} tab={current} />
      )}
    </>
  );
}
