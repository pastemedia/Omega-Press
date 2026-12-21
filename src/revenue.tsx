import React, { useState } from "react";
import { Booking, Issue, frame } from "./model";
const esc = (v: any) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const round = (n: number) => Math.round(n * 100) / 100;
export function amounts(b: Booking, rate: number, inter: boolean) {
  if (!Number.isFinite(rate) || rate < 0 || rate > 100)
    throw Error("Verify the applicable GST rate");
  const base = round(b.cols * b.cm * b.rate),
    cgst = inter ? 0 : round((base * rate) / 200),
    sgst = cgst,
    igst = inter ? round((base * rate) / 100) : 0,
    total = round(base + cgst + sgst + igst);
  return {
    base,
    cgst,
    sgst,
    igst,
    total,
    paid: b.paid,
    balance: round(total - b.paid),
  };
}
const html = (title: string, rows: any[][]) =>
  '<!doctype html><meta charset="utf-8"><style>body{max-width:680px;margin:6em auto;font:16px/1.6 system-ui;color:#15304a}h1{border-top:6px solid #196757}table{width:100%;border-collapse:collapse}td{padding:9px;border-bottom:1px solid #cedadc}</style><h1>' +
  esc(title) +
  "</h1><table>" +
  rows
    .map(
      (row) =>
        "<tr>" + row.map((c) => "<td>" + esc(c) + "</td>").join("") + "</tr>",
    )
    .join("") +
  "</table>";
export function Revenue({ d, save, run, api, index }: any) {
  const doc: Issue = d,
    rows = [...(doc.bookings || [])].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
  const [date, D] = useState(""),
    [key, K] = useState(""),
    [seller, S] = useState(""),
    [buyer, B] = useState(""),
    [rate, R] = useState(""),
    [inter, I] = useState(false),
    [copy, C] = useState("");
  const days = [...new Set(rows.map((b) => b.date))],
    today = rows.filter((b) => !date || b.date === date),
    b = today.find((v) => v.id === key) || today[0];
  if (!b)
    return (
      <p>
        Create a booking in Studio first. The calendar and receivables follow
        the active edition.
      </p>
    );
  const sum = (items: Booking[]) =>
      round(items.reduce((n, b) => n + b.cols * b.cm * b.rate, 0)),
    issued = doc.pages.findIndex((p) => p.frames.some((f) => f.id === b.frame));
  const receivables = [...new Set(today.map((v) => v.client))].map((c) => {
    const items = today.filter((v) => v.client === c),
      base = sum(items),
      paid = round(items.reduce((n, b) => n + b.paid, 0));
    return [c, base, paid, round(base - paid)];
  });
  const details = [
    ["Edition", doc.edition],
    ["Issue date", doc.date],
    ["Client", b.client],
    ["Booking", b.reference],
    ["Insertion date", b.date],
  ];
  return (
    <>
      <h3>Booking calendar</h3>
      <div className="row">
        <button onClick={() => D("")}>All dates</button>
        {days.map((day) => (
          <button
            key={day}
            className={day === date ? "primary" : ""}
            onClick={() => D(day)}
          >
            {day} · {rows.filter((v) => v.date === day).length}
          </button>
        ))}
      </div>
      <strong>₹{sum(today)} booked before tax</strong>
      <table>
        <thead>
          <tr>
            {["Client", "Booked", "Paid", "Due before tax"].map((s) => (
              <th key={s}>{s}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {receivables.map((v, i) => (
            <tr key={i}>
              {v.map((s, j) => (
                <td key={j}>{s}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <button
        onClick={() =>
          run(() =>
            api.output(
              "html",
              html("Booking report · " + (date || "All dates"), [
                ["Client", "Base", "Paid", "Due before tax"],
                ...receivables,
              ]),
            ),
          )
        }
      >
        Save revenue report
      </button>
      <select
        aria-label="Insertion"
        value={b.id}
        onChange={(e) => K(e.target.value)}
      >
        {today.map((v) => (
          <option key={v.id} value={v.id}>
            {v.client} · {v.date} · {v.reference}
          </option>
        ))}
      </select>
      <small>
        {b.cols} columns × {b.cm} cm × ₹{b.rate} = ₹{sum([b])}
      </small>
      <textarea
        value={copy}
        placeholder="Classified advertisement"
        onChange={(e) => C(e.target.value)}
      />
      <button
        disabled={!copy.trim()}
        onClick={() =>
          run(() => {
            const p = doc.pages[issued];
            const a = p?.frames.find((v) => v.id === b.frame);
            if (
              !p ||
              !a ||
              a.kind !== "Photo" ||
              a.photo ||
              p.sealed ||
              a.locked
            )
              throw Error(
                "Reserve an empty frame in Production desk → Editions first.",
              );
            const ad = frame("Text", a.x, a.y, a.w, a.h, {
              id: a.id,
              text: copy,
              border: 1,
              label: "Classified",
              size: 11,
              align: "left",
              wrap: true,
              wrapMode: "jump",
            });
            save({
              pages: doc.pages.map((q) =>
                q === p
                  ? { ...q, frames: q.frames.map((f) => (f === a ? ad : f)) }
                  : q,
              ),
            });
          })
        }
      >
        Fill reserved classified
      </button>
      <button
        disabled={issued < 0 || doc.pages[issued]?.stage !== "Printed"}
        onClick={() =>
          run(() => {
            const ad = doc.pages[issued].frames.find((f) => f.id === b.frame);
            if (!ad?.photo && !ad?.text.trim()) throw Error("Empty artwork");
            return api.output(
              "html",
              html("Publication certificate · for signature", [
                ...details,
                ["Newspaper", doc.title],
                ["Page", issued + 1],
                ["Size", b.cols + " columns × " + b.cm + " cm"],
                ["Actual publication verified by", "____________________"],
              ]),
            );
          })
        }
      >
        Certificate for printed page
      </button>
      <h3>GST draft</h3>
      <small>
        Enter the verified rate and supply type for this booking. Review with
        accounts before issuing a tax invoice.
      </small>
      <input
        placeholder="Supplier, address and GSTIN"
        value={seller}
        onChange={(e) => S(e.target.value)}
      />
      <input
        placeholder="Buyer GSTIN, address and place of supply"
        value={buyer}
        onChange={(e) => B(e.target.value)}
      />
      <div className="row">
        <input
          type="number"
          min={0}
          max={100}
          placeholder="GST %"
          value={rate}
          onChange={(e) => R(e.target.value)}
        />
        <label className="check">
          <input
            type="checkbox"
            checked={inter}
            onChange={(e) => I(e.target.checked)}
          />
          Interstate
        </label>
      </div>
      <button
        disabled={!seller || !buyer || rate === ""}
        onClick={() =>
          run(() =>
            api.output(
              "html",
              html("Draft GST invoice · INR", [
                ...details,
                ["Supplier", seller],
                ["Buyer", buyer],
                ["Columns × cm × rate", [b.cols, b.cm, b.rate].join(" × ")],
                ["GST %", rate],
                ...Object.entries(amounts(b, +rate, inter)),
              ]),
            ),
          )
        }
      >
        Save invoice draft
      </button>
      <button
        onClick={() =>
          run(() =>
            api.output(
              "json",
              JSON.stringify(
                {
                  kind: "folio-booking",
                  issue: doc.title,
                  edition: doc.edition,
                  date: b.date,
                  reference: b.reference,
                  client: b.client,
                  quantity: b.cols * b.cm,
                  rate: b.rate,
                  paid: b.paid,
                },
                null,
                2,
              ),
            ),
          )
        }
      >
        Export booking for Zoho or Omega
      </button>
    </>
  );
}
