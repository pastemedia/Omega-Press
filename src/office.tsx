import React, { useState as state, useEffect } from "react";
import { Issue, Frame, Booking, Page, id, serialize } from "./model";
import { rebase } from "./type";
import { fitFrame } from "./pro";
const api = (window as any).desktop;
function History({ doc, restore }: any) {
  const [rows, set] = state<any[]>([]),
    [error, err] = state("");
  const load = () =>
    api
      .history()
      .then(set)
      .catch((e: any) => err(String(e)));
  useEffect(() => {
    load();
  }, []);
  return (
    <>
      <p>
        Local snapshots across all issues. Restore opens a separate copy in a
        new tab. Up to 40 recent snapshots plus older manual checkpoints are
        retained.
      </p>
      <button
        className="primary"
        onClick={() =>
          api
            .checkpoint(serialize(doc))
            .then(load)
            .catch((e: any) => err(String(e)))
        }
      >
        Create checkpoint
      </button>
      {error}
      {rows.map((r) => (
        <button
          key={r.file}
          onClick={async () => {
            try {
              await restore(await api.history(r.file));
            } catch (e) {
              err(String(e));
            }
          }}
        >
          {r.title} · {new Date(r.time).toLocaleString()} · {r.label}
        </button>
      ))}
    </>
  );
}
function Sales({ doc, change, close }: any) {
  const [db, set] = state<any>({ clients: [], bookings: [] }),
    [name, N] = state(""),
    [contact, C] = state(""),
    [notes, O] = state(""),
    [search, F] = state(""),
    [msg, M] = state("");
  async function action(op = "", row?: any) {
    try {
      set(await api.sales(op, row));
      if (op) M("Register saved");
    } catch (e) {
      M(String(e));
    }
  }
  useEffect(() => {
    action();
  }, []);
  const matches = (v: string) => v.toLowerCase().includes(search.toLowerCase());
  const rows = db.bookings.filter((r: any) =>
    matches(r.client + " " + r.issue),
  );
  const due = (r: Booking) => r.cols * r.cm * r.rate - r.paid;
  return (
    <>
      <small>
        Register · {db.location}. Posting updates bookings by issue title,
        edition, date and booking ID. Switching folders opens a different
        register.
      </small>
      <div className="row">
        <button
          onClick={async () => {
            await api.salesLocation(false);
            action();
          }}
        >
          Choose shared folder
        </button>
        <button
          onClick={async () => {
            await api.salesLocation(true);
            action();
          }}
        >
          Local register
        </button>
      </div>
      <input
        placeholder="Find client or issue"
        value={search}
        onChange={(e) => F(e.target.value)}
      />
      <div className="pair">
        <label>
          Client name
          <input value={name} onChange={(e) => N(e.target.value)} />
        </label>
        <label>
          Contact
          <input value={contact} onChange={(e) => C(e.target.value)} />
        </label>
      </div>
      <input
        placeholder="Customer notes"
        value={notes}
        onChange={(e) => O(e.target.value)}
      />
      <button
        disabled={!name.trim()}
        onClick={() => action("client", { name: name.trim(), contact, notes })}
      >
        Save client
      </button>
      {db.clients
        .filter((c: any) => matches(c.name))
        .map((c: any) => (
          <div key={c.name} className="row">
            <button
              onClick={() => {
                N(c.name);
                C(c.contact);
                O(c.notes);
              }}
            >
              {c.name} · {c.contact}
            </button>
            <button
              onClick={() => {
                change({
                  ...doc,
                  bookings: [
                    ...(doc.bookings || []),
                    {
                      client: c.name,
                      id: id(),
                      reference: "",
                      date: new Date().toISOString().slice(0, 10),
                      cm: 10,
                      cols: 1,
                      rate: 0,
                      paid: 0,
                    },
                  ],
                });
                close();
              }}
            >
              Add to ad register
            </button>
            <button
              onClick={() => {
                if (confirm("Remove this contact? Bookings remain."))
                  action("remove", c.name);
              }}
            >
              Remove
            </button>
          </div>
        ))}
      <button
        className="primary"
        disabled={!doc.bookings?.length}
        onClick={() =>
          action(
            "post",
            doc.bookings.map((r: Booking) => ({
              ...r,
              issue: [doc.title, doc.edition, doc.date].join(" · "),
            })),
          )
        }
      >
        Post issue bookings
      </button>
      <span role="status">{msg}</span>
      <strong>
        {rows.length} bookings · ₹
        {rows.reduce((n: number, r: Booking) => n + due(r), 0).toFixed(2)}{" "}
        outstanding
      </strong>
      {rows.map((r: any, i: number) => (
        <small key={i}>
          {r.client} · {r.issue} · {r.reference} · ₹{due(r).toFixed(2)}
        </small>
      ))}
    </>
  );
}
// Declarative scripts deliberately cannot execute JS or access files or the network.
export function automate(doc: Issue, raw: string, index: number) {
  const recipe = JSON.parse(raw);
  if (!Array.isArray(recipe) || !recipe.length || recipe.length > 50)
    throw Error("Expected 1–50 steps");
  let d = doc;
  for (const step of recipe) {
    if (!["replace", "fit", "style", "label", "rotate"].includes(step.op))
      throw Error("Unknown operation");
    if (
      step.op === "replace" &&
      (!step.find ||
        typeof step.find !== "string" ||
        typeof step.with !== "string")
    )
      throw Error("Provide find and with strings");
    if (step.op === "style" && !Object.hasOwn(d.styles, step.name))
      throw Error("Unknown style");
    if (
      step.op === "rotate" &&
      (!Number.isFinite(step.degrees) || Math.abs(step.degrees) > 360)
    )
      throw Error("Invalid angle");
    if (step.op === "label" && typeof step.name !== "string")
      throw Error("Supply a label");
    let budget = 8000000;
    const pages = d.pages.map((p, i) =>
      step.scope !== "issue" && i !== index
        ? p
        : {
            ...p,
            frames: p.frames.map((a) => {
              if (
                a.locked ||
                a.masterItem ||
                (step.kind && step.kind !== a.kind) ||
                (step.label && step.label !== a.label)
              )
                return a;
              if (step.op === "label") return { ...a, label: step.name };
              if (step.op === "rotate") return { ...a, rotation: step.degrees };
              if (a.kind !== "Text") return a;
              if (step.op === "style")
                return { ...a, ...d.styles[step.name], processInk: undefined };
              if (step.op === "fit") return fitFrame(d, a);
              const count = a.text.split(step.find).length - 1;
              budget -=
                a.text.length + count * (step.with.length - step.find.length);
              if (budget < 0) throw Error("Result too large");
              const text = a.text.split(step.find).join(step.with);
              return { ...a, text, marks: rebase(a.marks, a.text, text) };
            }),
          },
    );
    d = { ...d, pages };
  }
  return d;
}
export function Office(props: any) {
  const { tab, doc, index, change, close } = props;
  const [dictionary, D] = state(doc.dictionary || ""),
    [rules, R] = state(doc.rules || ""),
    [recipe, T] = state('[\n  {"op":"fit","label":"Headline"}\n]'),
    [message, M] = state("");
  if (tab === "Versions") return <History {...props} />;
  if (tab === "Customers") return <Sales {...props} />;
  if (tab === "Language")
    return (
      <>
        <p>
          Enter approved words, one per line. Use | for optional hyphen points.
          Breaks inside grapheme clusters are skipped. Turn on hyphenation in
          Paragraph composition.
        </p>
        <label>
          House dictionary
          <textarea
            style={{ height: 130 }}
            value={dictionary}
            onChange={(e) => D(e.target.value)}
          />
        </label>
        <label>
          Correction rules · original =&gt; suggestion
          <textarea
            style={{ height: 100 }}
            value={rules}
            onChange={(e) => R(e.target.value)}
          />
        </label>
        <small>
          Use Manipuri copy check in Edit story to review the flags. This list
          belongs to the issue.
        </small>
        <button
          className="primary"
          onClick={() => {
            change({ ...doc, dictionary, rules });
            close();
          }}
        >
          Save language settings
        </button>
      </>
    );
  return (
    <>
      <small>
        Run JSON recipes on unlocked frames. Use fit, label, style, rotate or
        replace. Filter by kind or label. Scope defaults to the page. Set scope
        to issue to include every page. Ctrl+Z undoes one run.
      </small>
      <input
        type="file"
        accept=".json"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f && f.size < 65536) T(await f.text());
        }}
      />
      <textarea
        style={{ fontFamily: "monospace", height: 165 }}
        aria-label="Recipe"
        value={recipe}
        onChange={(e) => T(e.target.value)}
      />
      <span>{message}</span>
      <div className="row">
        <button
          onClick={() =>
            api.output("json", recipe).catch((e: any) => M(String(e)))
          }
        >
          Export recipe
        </button>
        <button
          className="primary"
          onClick={() => {
            try {
              change(automate(doc, recipe, index));
              close();
            } catch (e) {
              M(String(e));
            }
          }}
        >
          Run recipe
        </button>
      </div>
    </>
  );
}
