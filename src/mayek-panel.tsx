import React, { useEffect, useState, useRef } from "react";
import { Issue, id, Frame } from "./model";
import {
  Action,
  Term,
  Target,
  audioCopy,
  house,
  legacy,
  pcmChunks,
  secondEdition,
} from "./mayek";
import { review } from "./language";
const list = ["Copy", "Voice", "Edition", "Dictionary", "Packages"];
type Memory = Term & { mode: string };
const modes: Record<Action, string> = {
  translate: "English → Manipuri",
  mayek: "Bengali → Meetei Mayek",
  bengali: "Meetei Mayek → Bengali",
  latin: "Phonetic Latin → Meetei Mayek",
};
const packNames = [
  ["script", "MayekScript and grammar", "Mayek.html · 907 KiB"],
  ["model", "IndicTrans2 200M", "model.bin · 154 MiB"],
  ["voice", "Mayek Voice 0.5.0", "Portable ZIP · 644 MiB"],
];
export type Selection = {
  original: string;
  start: number;
  end: number;
  editor: boolean;
  legacy: boolean;
};
export function MayekPanel({
  doc,
  input,
  api,
  apply,
  restore,
  change,
  close,
  shared,
}: {
  doc: Issue;
  input: Selection;
  api: any;
  apply: (s: string) => void;
  restore: (d: Issue) => Promise<void>;
  change: (d: Issue) => void;
  close: () => void;
  shared: boolean;
}) {
  const selected = input.original.slice(input.start, input.end);
  const [tab, Tab] = useState("Copy"),
    [source, A] = useState(input.legacy ? "" : selected),
    [result, B] = useState(""),
    [op, Op] = useState<Action>("translate"),
    [target, TargetSet] = useState<Target>("mayek"),
    [packs, Pack] = useState<Record<string, boolean>>({}),
    [message, Msg] = useState(""),
    [busy, Busy] = useState(false),
    [recording, Rec] = useState(false),
    [speaker, Speaker] = useState(0),
    [audio, AudioSet] = useState(""),
    [term, TermSet] = useState(""),
    [replacement, Replace] = useState(""),
    [title, Title] = useState(""),
    [report, Report] = useState(""),
    [preview, Preview] = useState<Issue | null>(null);
  const [memory, MemorySet] = useState<Memory[]>(() => {
    try {
      return JSON.parse(localStorage.folioWords65 || "[]");
    } catch {
      return [];
    }
  });
  const alive = useRef(true),
    cancelled = useRef(false),
    rec = useRef<MediaRecorder | null>(null),
    file = useRef<HTMLInputElement>(null),
    area = useRef<HTMLTextAreaElement>(null),
    [url, Url] = useState("");
  const run = (d: any) => api.mayek("run", d);
  const code = op === "translate" ? op + target : op;
  const terms = memory.filter((m) => m.mode === "term");
  function save(rows: Memory[]) {
    try {
      localStorage.folioWords65 = JSON.stringify(rows);
      MemorySet(rows);
      Msg("Saved on this computer.");
    } catch {
      Msg("Local memory full. Remove unused entries.");
    }
  }
  function remember(mode: string, from: string, to: string) {
    if (!from.trim() || !to.trim()) return;
    const rows = memory.filter((v) => v.mode !== mode || v.from !== from);
    if (mode === "term" && rows.filter((v) => v.mode === "term").length >= 400)
      return Msg("Limit of 400 terms reached.");
    save([{ mode, from, to }, ...rows]);
  }
  function stop() {
    const r = rec.current;
    if (r?.state === "recording") {
      if (alive.current) {
        Busy(true);
        Msg("Finishing recording…");
      }
      r.stop();
    }
    r?.stream.getTracks().forEach((t) => t.stop());
  }
  useEffect(() => {
    function notice(e: any) {
      Msg(e.detail);
    }
    window.addEventListener("mayek-progress", notice);
    api.mayek("status").then(Pack);
    return () => {
      alive.current = false;
      cancelled.current = true;
      stop();
      window.removeEventListener("mayek-progress", notice);
      api.mayek("cancel").catch(() => {});
    };
  }, []);
  useEffect(() => {
    if (!audio) {
      Url("");
      return;
    }
    const u = URL.createObjectURL(
      new Blob([Uint8Array.from(atob(audio), (c) => c.charCodeAt(0))], {
        type: "audio/wav",
      }),
    );
    Url(u);
    return () => URL.revokeObjectURL(u);
  }, [audio]);
  async function work(status: string, fn: () => Promise<any>) {
    Busy(true);
    cancelled.current = false;
    Msg(status);
    try {
      const m = await fn();
      if (alive.current) Msg(cancelled.current ? "Cancelled" : m || "Ready");
    } catch (e) {
      Msg(
        cancelled.current ? "Cancelled" : String(e).replace(/^.*?Error: /, ""),
      );
    } finally {
      Busy(false);
    }
  }
  const ready = packs.script || packs.voice,
    voiceOk = packs.voice;
  function convert() {
    const interval = area.current,
      lo = interval?.selectionStart || 0,
      hi = interval?.selectionEnd || 0;
    const partial = hi > lo && (!remembered || canConvert);
    const raw = partial ? source.slice(lo, hi) : source;
    work("Processing locally…", async () => {
      let response = memory.find((v) => v.mode === code && v.from === raw);
      let out = "",
        warning = "";
      if (response) out = response.to;
      else {
        const r = await run({ op, text: raw, bengali: target === "bengali" });
        out = house(r.text, terms);
        warning = r.warning || "";
      }
      if (!out.trim()) throw Error("No output. Review your source.");
      B(partial ? source.slice(0, lo) + out + source.slice(hi) : out);
      return [
        response
          ? "Matched a saved correction."
          : "Review names and figures before applying.",
        warning,
      ]
        .filter(Boolean)
        .join(" ");
    });
  }
  async function transcribe(blob: Blob) {
    await work("Decoding recording…", async () => {
      let transcript = "",
        flags: number[] = [];
      await pcmChunks(blob, async (pcm, sec, total) => {
        if (cancelled.current) throw Error("Cancelled");
        Msg("Transcribing " + sec + " / " + total + " seconds");
        const r = await run({
          op: "listen",
          pcm,
          bengali: target === "bengali",
        });
        if (r.text) {
          transcript += (transcript ? " " : "") + r.text;
          if (r.uncertain) flags.push(sec);
        }
      });
      if (cancelled.current) return;
      if (!transcript) throw Error("No speech detected.");
      B((prev) => [prev, house(transcript, terms)].filter(Boolean).join("\n"));
      return (
        "Transcript appended for review." +
        (flags.length
          ? " Check audio near " + flags.join(", ") + " seconds."
          : " Check punctuation and names.")
      );
    });
  }
  async function record() {
    let stream: MediaStream | undefined;
    try {
      cancelled.current = false;
      Busy(true);
      Msg("Waiting for microphone access…");
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current || cancelled.current) {
        if (alive.current) Msg("Cancelled");
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const r = new MediaRecorder(stream),
        chunks: Blob[] = [];
      rec.current = r;
      r.ondataavailable = (e) => chunks.push(e.data);
      const timer = setTimeout(() => stop(), 1800000);
      r.onstop = () => {
        clearTimeout(timer);
        r.stream.getTracks().forEach((t) => t.stop());
        Rec(false);
        if (!alive.current) return;
        if (cancelled.current) {
          Busy(false);
          Msg("Cancelled");
          return;
        }
        transcribe(new Blob(chunks, { type: r.mimeType }));
      };
      r.start(1000);
      Rec(true);
      Msg("Recording locally. Stop to transcribe.");
    } catch (e) {
      Rec(false);
      stream?.getTracks().forEach((t) => t.stop());
      stop();
      Msg("Microphone unavailable. Check Windows permissions or import audio.");
    } finally {
      Busy(false);
    }
  }
  const text = result || source;
  const remembered = memory.some((v) => v.mode === code && v.from === source);
  const canConvert = op === "translate" ? packs.script && packs.model : ready;
  useEffect(() => {
    AudioSet("");
  }, [text, speaker, memory]);
  useEffect(() => {
    Preview(null);
    Report("");
  }, [doc, memory, target]);

  const language = (
    <label>
      Output script
      <select
        value={target}
        onChange={(e) => {
          TargetSet(e.target.value as Target);
          Preview(null);
          Report("");
        }}
      >
        <option value="mayek">Meetei Mayek</option>
        <option value="bengali">Bengali script</option>
      </select>
    </label>
  );
  const output = (
    <label>
      Editable result
      <textarea
        aria-label="Mayek result"
        value={result}
        onChange={(e) => B(e.target.value)}
        placeholder="Review names, dates and punctuation here."
      />
    </label>
  );
  const actions = (
    <div className="row">
      {input.editor && !input.legacy ? (
        <button
          className="primary"
          disabled={recording || !result.trim()}
          onClick={() => apply(result)}
        >
          Use in story draft
        </button>
      ) : (
        <>
          <input
            value={title}
            placeholder="Story headline"
            onChange={(e) => Title(e.target.value)}
          />
          <button
            className="primary"
            disabled={recording || !title.trim() || !result.trim()}
            onClick={() => {
              change({
                ...doc,
                queue: [
                  ...(doc.queue || []),
                  {
                    id: id(),
                    author: "",
                    state: "Review",
                    title,
                    body: result,
                  },
                ],
              });
              close();
            }}
          >
            Send to review queue
          </button>
        </>
      )}
      <button
        disabled={recording || !text.trim()}
        onClick={() =>
          work("Saving…", async () =>
            (await api.output("txt", text)) ? "Text saved" : "Cancelled",
          )
        }
      >
        Save text
      </button>
    </div>
  );
  return (
    <div className="mayek65">
      <nav>
        {list.map((t) => (
          <button
            key={t}
            disabled={busy || recording}
            aria-pressed={tab === t}
            onClick={() => {
              Tab(t);
              Msg("");
            }}
          >
            {t}
          </button>
        ))}
      </nav>
      <fieldset disabled={busy}>
        {["Copy", "Voice"].includes(tab) && !input.legacy && (
          <small className="scope65">
            {input.editor
              ? input.start === 0 && input.end === input.original.length
                ? "Whole story · Review the draft before applying it to the page."
                : "Selected passage · Only the highlighted text will be replaced in the draft."
              : "New story · Add a headline to send the reviewed text to the queue."}
          </small>
        )}
        {input.legacy && (
          <small>
            Legacy SHREE and Ratha text needs Unicode conversion first. Your
            original is protected.
          </small>
        )}
        {tab === "Copy" && (
          <>
            <div className="row">
              <label>
                Task
                <select
                  value={op}
                  onChange={(e) => Op(e.target.value as Action)}
                >
                  {Object.entries(modes).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              {op === "translate" && language}
            </div>
            <div className="pair65">
              <label>
                Source
                <textarea
                  ref={area}
                  aria-label="Mayek source"
                  value={source}
                  onChange={(e) => A(e.target.value)}
                  placeholder="Paste a story or select text in the story editor."
                />
              </label>
              {output}
            </div>
            <div className="row">
              <button
                className="primary"
                disabled={!source.trim() || (!remembered && !canConvert)}
                onClick={convert}
              >
                {remembered
                  ? "Use saved correction"
                  : op === "translate"
                    ? "Translate offline"
                    : "Convert script"}
              </button>
              <button
                disabled={!result.trim()}
                onClick={() =>
                  work("Checking…", async () => {
                    const flags = review(result, doc)
                      .slice(0, 12)
                      .map(
                        (v) =>
                          v.word +
                          " · " +
                          v.reason +
                          (v.replace ? " → " + v.replace : ""),
                      );
                    if (op === "translate" && packs.script && source) {
                      const flag = await run({
                        op: "check",
                        text: source,
                        result,
                      });
                      if (flag) flags.unshift(flag);
                    }
                    return (
                      flags.join(" / ") ||
                      "No rule hits. A fluent editor should check meaning."
                    );
                  })
                }
              >
                Check copy and grammar
              </button>
              <button
                disabled={!result.trim() || !source.trim()}
                onClick={() => remember(code, source, result)}
              >
                Remember correction
              </button>
              <button disabled={!text.trim()} onClick={() => Tab("Voice")}>
                Read aloud
              </button>
            </div>
            {!ready ||
            (op === "translate" && !(packs.model && packs.script)) ? (
              <button onClick={() => Tab("Packages")}>
                Set up offline packages
              </button>
            ) : (
              <small>
                Select part of the source to convert only that passage. Saved
                corrections match the exact source and task.
              </small>
            )}
            {actions}
          </>
        )}
        {tab === "Voice" && (
          <>
            <div className="row">
              {language}
              <button disabled={!voiceOk} onClick={recording ? stop : record}>
                {recording ? "Stop and transcribe" : "Record microphone"}
              </button>
              <input
                hidden
                ref={file}
                type="file"
                accept="audio/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) transcribe(f);
                }}
              />
              <button
                disabled={!voiceOk || recording}
                onClick={() => file.current?.click()}
              >
                Import interview
              </button>
            </div>
            {!voiceOk && (
              <button onClick={() => Tab("Packages")}>
                Set up offline packages
              </button>
            )}
            <small>
              Record with permission. Use audio up to 30 minutes and 128 MB.
              Transcripts append to the result. Narration uses the result or, if
              empty, the source. Use Manipuri copy.
            </small>
            {output}
            <div className="row">
              <label>
                Built-in voice
                <select
                  value={speaker}
                  onChange={(e) => Speaker(+e.target.value)}
                >
                  <option value={0}>Voice 1</option>
                  <option value={1}>Voice 2</option>
                </select>
              </label>
              <button
                disabled={!voiceOk || recording || !text.trim()}
                onClick={() =>
                  work("Generating narration…", async () => {
                    if (text.length > 3000)
                      throw Error(
                        "Select up to 3,000 characters or export the audio issue.",
                      );
                    AudioSet(
                      await run({
                        op: "speak",
                        speaker,
                        text: house(text, terms),
                      }),
                    );
                    return "Listen before distribution.";
                  })
                }
              >
                Narrate
              </button>
              {url && audio && !recording && (
                <>
                  <audio controls src={url} />
                  <button
                    onClick={() =>
                      work("Saving WAV…", async () =>
                        (await api.mayek("wav", audio))
                          ? "WAV saved"
                          : "Cancelled",
                      )
                    }
                  >
                    Save WAV
                  </button>
                </>
              )}
            </div>
            {actions}
          </>
        )}
        {tab === "Edition" && (
          <>
            {language}
            <small>
              Convert matching Unicode text and tables in a separate draft tab.
              Pages and masters keep their geometry. Converted frames use the
              target font and lose inline styles. Review overflow and all names.
              Bookings and queue records remain unchanged.
            </small>
            <button
              disabled={!ready || shared}
              onClick={() =>
                work("Converting and checking text flow…", async () => {
                  const info = await secondEdition(
                    doc,
                    target,
                    (items) => run({ op: "batch", items, target }),
                    terms,
                  );
                  Preview(info.doc);
                  Report(
                    info.count +
                      " converted · " +
                      info.skipped +
                      " legacy skipped · " +
                      info.styled +
                      " styles cleared · " +
                      info.overset +
                      " overset stories",
                  );
                })
              }
            >
              Prepare second edition
            </button>
            {shared && (
              <small>Disconnect sharing before switching editions.</small>
            )}
            {preview && (
              <>
                <strong>{report}</strong>
                <button className="primary" onClick={() => restore(preview)}>
                  Open converted draft
                </button>
              </>
            )}
            <hr />
            <b>Audio newspaper</b>
            <small>
              Exports numbered WAV files and a playlist in page order, then top
              to bottom. Check the sequence before publishing. Uses the speaker
              from Voice. Legacy copy, master items, tables and classified ads
              are excluded.
            </small>
            <button
              disabled={!voiceOk}
              onClick={() =>
                work("Preparing the issue…", async () => {
                  const parts = audioCopy(doc).map((s) => house(s, terms));
                  if (!parts.length) throw Error("No suitable article text.");
                  if (
                    !confirm(
                      "Generate " +
                        parts.length +
                        " tracks locally? Review any English text first. This can take several minutes.",
                    )
                  )
                    return "Cancelled";
                  const path = await api.mayek("edition", { parts, speaker });
                  return path ? "Saved in " + path : "Cancelled";
                })
              }
            >
              Generate audio issue
            </button>
          </>
        )}
        {tab === "Dictionary" && (
          <>
            <small>
              Local terms replace whole words in conversion and narration.
              Remembered passages apply only to exact input. Store approved text
              only. This memory stays in your Windows user profile across
              issues.
            </small>
            <div className="row">
              <input
                placeholder="Original word"
                maxLength={100}
                value={term}
                onChange={(e) => TermSet(e.target.value)}
              />
              <input
                placeholder="House spelling"
                maxLength={100}
                value={replacement}
                onChange={(e) => Replace(e.target.value)}
              />
              <button
                disabled={!term.trim() || !replacement.trim()}
                onClick={() => {
                  remember("term", term.trim(), replacement.trim());
                  TermSet("");
                  Replace("");
                }}
              >
                Add term
              </button>
            </div>
            <button
              disabled={!memory.some((v) => v.mode === "term")}
              onClick={() => {
                change({
                  ...doc,
                  dictionary: [doc.dictionary, ...terms.map((t) => t.to)]
                    .filter(Boolean)
                    .join("\n"),
                });
                Msg("House spellings added to the issue dictionary.");
              }}
            >
              Add house spellings to issue
            </button>
            {memory.map((v, i) => (
              <div key={i} className="row">
                <small>
                  {v.mode} · {v.from.slice(0, 100)} → {v.to.slice(0, 100)}
                </small>
                <button onClick={() => save(memory.filter((m) => m !== v))}>
                  Forget
                </button>
              </div>
            ))}
          </>
        )}
        {tab === "Packages" && (
          <>
            <small>
              Downloads are optional and contact GitHub only for model files.
              You can also import the official files from disk. Review model and
              voice rights before commercial use. All story and speech
              processing runs locally.
            </small>
            {packNames.map(([kind, label, name]) => (
              <div key={kind} className="row pack65">
                <div>
                  <b>{label}</b>
                  <small>
                    {name} · {packs[kind] ? "Installed" : "Optional"}
                  </small>
                </div>
                {[false, true].map((local) => (
                  <button
                    key={String(local)}
                    aria-label={(local ? "Import " : "Download ") + kind}
                    onClick={() =>
                      work("Preparing package…", async () => {
                        Pack(await api.mayek("install", { kind, local }));
                        return "Package list updated.";
                      })
                    }
                  >
                    {local ? "Import" : "Download"}
                  </button>
                ))}
              </div>
            ))}
            <small>
              Translation needs both MayekScript and the 200M model. Voice
              includes script conversion. Import the complete Mayek Voice 0.5.0
              portable ZIP. This installer retains speech components only.
            </small>
            <button
              onClick={() => {
                if (
                  confirm(
                    "Remove downloaded Mayek files? Local corrections will remain.",
                  )
                )
                  work("Removing…", async () => {
                    Pack(await api.mayek("remove"));
                  });
              }}
            >
              Remove packages
            </button>
          </>
        )}
      </fieldset>
      {(message || busy) && (
        <div className="row">
          <p role="status">{message}</p>
          {busy && (
            <button
              onClick={() => {
                cancelled.current = true;
                api.mayek("cancel");
              }}
            >
              Cancel
            </button>
          )}
        </div>
      )}
    </div>
  );
}
