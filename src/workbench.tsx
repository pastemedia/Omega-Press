import React, { useState as state, useEffect } from "react";
import { Frame, Page, Issue, id, frame } from "./model";
import { rebase } from "./type";
import { review } from "./language";
const number = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
const angles = [
  "Left",
  "Centre",
  "Right",
  "Top",
  "Middle",
  "Bottom",
  "Space X",
  "Space Y",
];
export function align(items: Frame[], op: string) {
  const vertical = ["Top", "Middle", "Bottom", "Space Y"].includes(op),
    axis = vertical ? "y" : "x",
    dim = vertical ? "h" : "w";
  const sorted = [...items].sort((a, b) => a[axis] - b[axis]),
    start = sorted[0][axis],
    end = Math.max(...items.map((a) => a[axis] + a[dim]));
  const gap =
    (end - start - items.reduce((s, a) => s + a[dim], 0)) / (items.length - 1);
  let cursor = start;
  return sorted.map((a) => {
    const pos = op.startsWith("Space")
      ? cursor
      : ["Left", "Top"].includes(op)
        ? start
        : ["Right", "Bottom"].includes(op)
          ? end - a[dim]
          : (start + end - a[dim]) / 2;
    cursor += a[dim] + gap;
    return { ...a, [axis]: pos };
  });
}
export function ObjectTools({ f, patch, items, apply, table }: any) {
  const group = id(),
    fx = f.imageFx || {
      light: 100,
      contrast: 100,
      saturation: 100,
      mask: "None",
      points: "10,0 100,0 95,85 0,100",
    };
  const effect = (k: string, v: any) =>
    patch({ imageFx: { ...fx, [k]: v }, directCMYK: false });
  return (
    <section className="objects4">
      <div className="row">
        <strong>Transform</strong>
        <small>{items.length} selected</small>
      </div>
      <label>
        Rotation (°)
        <input
          type="number"
          value={f.rotation || 0}
          onChange={(e) =>
            patch({ rotation: number(+e.target.value, -360, 360) })
          }
        />
      </label>
      {items.length > 1 ? (
        <>
          <div className="row">
            <button
              onClick={() => apply(items.map((a: Frame) => ({ ...a, group })))}
            >
              Group
            </button>
            <button
              onClick={() =>
                apply(items.map((a: Frame) => ({ ...a, group: undefined })))
              }
            >
              Ungroup
            </button>
          </div>
          <div className="pair">
            {angles.map((op) => (
              <button key={op} onClick={() => apply(align(items, op))}>
                {op}
              </button>
            ))}
          </div>
        </>
      ) : (
        <small>Shift-click other frames to group or align.</small>
      )}
      {f.kind === "Table" && (
        <button className="primary" onClick={table}>
          Edit cells
        </button>
      )}
      {f.kind === "Text" && (
        <details>
          <summary>Paragraph composition</summary>
          <label className="check">
            <input
              type="checkbox"
              checked={!!f.hyphenate}
              onChange={(e) => patch({ hyphenate: e.target.checked })}
            />
            Hyphenate English and approved words
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={f.composeMode === "pretty"}
              onChange={(e) =>
                patch({
                  composeMode: e.target.checked ? "pretty" : "auto",
                  balance: false,
                })
              }
            />
            Reduce short final lines
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!f.keep}
              onChange={(e) => patch({ keep: e.target.checked })}
            />
            Keep paragraphs together when possible
          </label>
          <label>
            Last line
            <select
              value={f.lastLine || "auto"}
              onChange={(e) => patch({ lastLine: e.target.value })}
            >
              <option value="auto">Automatic</option>
              <option value="center">Centre</option>
              <option value="justify">Justify</option>
            </select>
          </label>
        </details>
      )}
      {f.kind === "Photo" && (
        <details>
          <summary>Photo adjustments</summary>
          {["light", "contrast", "saturation"].map((k) => (
            <label key={k}>
              {k} · {fx[k]}%
              <input
                type="range"
                min={0}
                max={200}
                value={fx[k]}
                onChange={(e) => effect(k, +e.target.value)}
              />
            </label>
          ))}
          <label>
            Clipping path
            <select
              value={fx.mask}
              onChange={(e) => effect("mask", e.target.value)}
            >
              {["None", "Ellipse", "Rounded", "Polygon"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          {fx.mask === "Polygon" && (
            <label>
              Points in percent · x,y pairs
              <input
                value={fx.points}
                onChange={(e) => effect("points", e.target.value)}
              />
            </label>
          )}
          <small>
            Adjustments preserve the original file and use RGB rendering.
          </small>
          <button onClick={() => patch({ imageFx: undefined })}>
            Reset adjustments
          </button>
        </details>
      )}
    </section>
  );
}
export function clipping(a: Frame) {
  const fx = a.imageFx;
  if (!fx) return;
  if (fx.mask === "Ellipse") return "ellipse(50% 50%)";
  if (fx.mask === "Rounded") return "inset(0 round 8%)";
  const pts = fx.points
    .trim()
    .split(/\s+/)
    .map((v) => v.split(",").map(Number));
  if (
    fx.mask === "Polygon" &&
    pts.length >= 3 &&
    pts.every(
      (v) =>
        v.length === 2 &&
        v.every((n) => Number.isFinite(n) && n >= 0 && n <= 100),
    )
  )
    return "polygon(" + pts.map(([x, y]) => x + "% " + y + "%").join(",") + ")";
}
const gridDefault = {
  headers: 1,
  band: true,
  head: "#18334f",
  line: "#94a5b0",
  pad: 5,
  weights: [] as number[],
  align: [] as string[],
  merges: {} as Record<string, number>,
};
function matrix(f: Frame) {
  const rows = f.text.split("\n").map((t) => t.split("\t")),
    w = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => Array.from({ length: w }, (_, i) => r[i] || ""));
}
export function Cells({ f, patch, close }: any) {
  const [rows, R] = state<string[][]>(() => matrix(f)),
    [s, S] = state<typeof gridDefault>(f.gridStyle || gridDefault),
    [[y, x], pick] = state([0, 0]);
  const width = rows[0].length;
  function shape(r: number, c: number) {
    R(
      Array.from({ length: r }, (_, i) =>
        Array.from({ length: c }, (_, j) => rows[i]?.[j] || ""),
      ),
    );
    pick([0, 0]);
    S({ ...s, merges: {} });
  }
  return (
    <div className="cells4">
      <div className="row">
        <button onClick={() => shape(rows.length + 1, width)}>Add row</button>
        <button onClick={() => shape(rows.length, width + 1)}>
          Add column
        </button>
        <button
          disabled={rows.length === 1}
          onClick={() => shape(rows.length - 1, width)}
        >
          Drop last row
        </button>
        <button
          disabled={width === 1}
          onClick={() => shape(rows.length, width - 1)}
        >
          Drop last column
        </button>
      </div>
      <div style={{ overflow: "auto", maxHeight: "42vh" }}>
        {rows.map((r, i) => (
          <div className="row" key={i}>
            {r.map((v, j) => (
              <input
                key={j}
                style={{
                  minWidth: 110,
                  background: i === y && j === x ? "#cff6ef" : "",
                }}
                aria-label={"Cell " + (i + 1) + " " + (j + 1)}
                value={v}
                onFocus={() => pick([i, j])}
                onChange={(e) =>
                  R(
                    rows.map((a, k) =>
                      i === k
                        ? a.map((t, l) =>
                            j === l
                              ? e.target.value.replace(/[\t\n]/g, " ")
                              : t,
                          )
                        : a,
                    ),
                  )
                }
              />
            ))}
          </div>
        ))}
      </div>
      <div className="pair">
        <label>
          Header rows
          <input
            type="number"
            value={s.headers}
            onChange={(e) =>
              S({
                ...s,
                headers: number(Math.floor(+e.target.value), 0, rows.length),
              })
            }
          />
        </label>
        <label>
          Heading colour
          <input
            type="color"
            value={s.head}
            onChange={(e) => S({ ...s, head: e.target.value })}
          />
        </label>
        <label>
          Column {x + 1} width weight
          <input
            type="number"
            value={s.weights[x] || 1}
            onChange={(e) => {
              const weights = [...s.weights];
              weights[x] = number(+e.target.value, 0.1, 20);
              S({ ...s, weights });
            }}
          />
        </label>
        <label>
          Column alignment
          <select
            value={s.align[x] || "left"}
            onChange={(e) => {
              const align = [...s.align];
              align[x] = e.target.value;
              S({ ...s, align });
            }}
          >
            {["left", "center", "right"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={s.band}
            onChange={(e) => S({ ...s, band: e.target.checked })}
          />
          Alternate row colour
        </label>
        <label>
          Padding
          <input
            type="number"
            value={s.pad}
            onChange={(e) => S({ ...s, pad: number(+e.target.value, 0, 30) })}
          />
        </label>
      </div>
      <div className="row">
        <button
          disabled={
            x === width - 1 ||
            !!s.merges[y + "," + (x - 1)] ||
            !!s.merges[y + "," + (x + 1)]
          }
          onClick={() =>
            S({
              ...s,
              merges: {
                ...s.merges,
                [y + "," + x]: s.merges[y + "," + x] ? 0 : 2,
              },
            })
          }
        >
          {s.merges[y + "," + x] ? "Split pair" : "Merge right"}
        </button>
        <button
          className="primary"
          onClick={() => {
            patch({
              gridStyle: s,
              text: rows.map((r) => r.join("\t")).join("\n"),
            });
            close();
          }}
        >
          Apply cells
        </button>
      </div>
    </div>
  );
}
export function GridRows({ a }: { a: Frame }) {
  const s = a.gridStyle,
    rows = matrix(a);
  if (!s)
    return (
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((v, j) => (
              <td key={j}>{v}</td>
            ))}
          </tr>
        ))}
      </tbody>
    );
  const total = rows[0].reduce((v, _, j) => v + (s.weights[j] || 1), 0);
  return (
    <>
      <colgroup>
        {rows[0].map((_, j) => (
          <col
            key={j}
            style={{ width: (100 * (s.weights[j] || 1)) / total + "%" }}
          />
        ))}
      </colgroup>
      <tbody>
        {rows.map((r, i) => (
          <tr
            key={i}
            style={{
              background:
                i < s.headers
                  ? s.head
                  : s.band && (i - s.headers) % 2
                    ? "#eef3f6"
                    : "transparent",
              color: i < s.headers ? "white" : "inherit",
            }}
          >
            {r.map((v, j) =>
              s.merges[i + "," + (j - 1)] ? null : (
                <td
                  key={j}
                  colSpan={s.merges[i + "," + j] || 1}
                  style={{
                    padding: s.pad,
                    borderColor: s.line,
                    textAlign: (s.align[j] || "left") as any,
                  }}
                >
                  {v}
                  {s.merges[i + "," + j] ? " " + (r[j + 1] || "") : ""}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </>
  );
}
export function ProofCopy({ doc, draft, set, box }: any) {
  const [flags, F] = state<ReturnType<typeof review> | null>(null);
  useEffect(() => F(null), [draft]);
  return (
    <details>
      <summary>Manipuri copy check</summary>
      <small>
        Checks both scripts, repeated words, marks and your house rules. Review
        each suggestion.
      </small>
      <button onClick={() => F(review(draft, doc))}>Check copy</button>
      {flags && <p>{flags.length} items to review · up to 100</p>}
      {flags?.map((v, j) => (
        <div className="row" key={j}>
          <button
            onClick={() => {
              box.current.focus();
              box.current.setSelectionRange(v.i, v.i + v.word.length);
            }}
          >
            {v.word} · {v.reason}
          </button>
          {v.replace && (
            <button
              onClick={() =>
                set(
                  draft.slice(0, v.i) +
                    v.replace +
                    draft.slice(v.i + v.word.length),
                )
              }
            >
              Use {v.replace}
            </button>
          )}
        </div>
      ))}
    </details>
  );
}
