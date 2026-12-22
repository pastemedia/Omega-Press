import { Lab } from "./lab";
import { MayekPanel, type Selection as MayekSelection } from "./mayek-panel";
import { fontFor, legacy } from "./mayek";
import { Colour, RunTools } from "./production";
import { decorate, rebase, lang } from "./type";
import type { Mark } from "./model";
import { Writer, Panels, plateUrl } from "./panels";
import { fitPage, fitFrame, enhance } from "./pro";
import {
  WandSparkles,
  ClipboardList,
  Printer,
  LayoutTemplate,
  Calculator,
  Languages,
  Scaling,
} from "lucide-react";
import React, { useState as state, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Newspaper,
  FilePlus2,
  FolderOpen,
  Save,
  Download,
  Undo2,
  Redo2,
  Type,
  ImagePlus,
  Minus,
  Square,
  Table2,
  Grid2x2,
  ZoomIn,
  ZoomOut,
  Maximize,
  ChevronDown,
  Plus,
  Trash2,
  Copy,
  Lock,
  Unlock,
  Layers,
  ArrowUp,
  ArrowDown,
  Settings2,
  X,
  TriangleAlert,
  CheckCircle2,
  HelpCircle,
  Eye,
  MousePointer2,
  FileText,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Italic,
  Bold,
  PanelLeft,
  BookOpen,
  Link2,
} from "lucide-react";
import * as UTIF from "utif";
import {
  Issue,
  Page,
  Frame,
  W,
  H,
  id,
  issue,
  template,
  frame,
  serialize,
  fonts,
  base,
  styles,
} from "./model";
import { compose, typography, neutral } from "./layout";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/source-serif-4/latin-700.css";
import "@fontsource/source-serif-4/latin-400-italic.css";
import "@fontsource/noto-serif-bengali/bengali-400.css";
import "@fontsource/noto-serif-bengali/bengali-700.css";
import "@fontsource/noto-sans-meetei-mayek/meetei-mayek-400.css";
import "@fontsource/noto-sans-meetei-mayek/meetei-mayek-700.css";
import "./style.css";
const api = (window as any).desktop;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b));
const round = (v: number) => Math.round(v * 1000) / 1000;
function Btn({ icon: I, label, tip, active, ...props }: any) {
  return (
    <button
      title={tip || label}
      aria-label={tip || label}
      data-active={!!active}
      {...props}
    >
      {I && <I size={17} strokeWidth={1.8} />}
      {label}
    </button>
  );
}
function Field({
  label,
  value,
  set,
  min = 0,
  max = 5000,
  step = 1,
  unit = "",
}: any) {
  const [v, V] = state(String(value));
  useEffect(() => V(String(value)), [value]);
  return (
    <label>
      {label}
      <div className="field">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={v}
          onChange={(e) => V(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          onBlur={() => {
            const n = clamp(+v, min, max);
            V(String(n));
            if (n !== value) set(n);
          }}
        />
        {unit}
      </div>
    </label>
  );
}
function Modal({ title, close, children }: any) {
  return (
    <div className="veil">
      <div className="modal">
        <header>
          <strong>{title}</strong>
          <Btn icon={X} tip="Close" onClick={close} />
        </header>
        {children}
      </div>
    </div>
  );
}
const copyPage = (p: Page) => {
  const ids = Object.fromEntries(p.frames.map((f) => [f.id, id()]));
  return {
    ...p,
    id: id(),
    frames: p.frames.map((f) => ({
      ...f,
      id: ids[f.id],
      next: ids[f.next] || "",
    })),
  };
};
import { Find, parsePages, removePage } from "./edition";
import { Search } from "lucide-react";
import {
  Studio,
  Art,
  Drawing,
  FormatPanel,
  FitReport,
  resize,
  Inline,
  PanelHandle,
} from "./studio";
import { ObjectTools, GridRows, Cells, clipping, ProofCopy } from "./workbench";
import { composeRun } from "./language";
import { Suite } from "./suite";
import { Desk } from "./desk";
function App() {
  const [dark, Dark] = state(localStorage.palette6 === "dark");
  useEffect(() => {
    document.body.classList.toggle("night6", dark);
    localStorage.palette6 = dark ? "dark" : "light";
  }, [dark]);
  const [spread, Spread] = state(false),
    [extra, Extra] = state<string[]>([]),
    [proof, Proof] = state("");
  const [tab, Tab] = state<string>(() => id()),
    [tabs, Tabs] = state<any[]>([]);
  const tabBusy = useRef(false);

  const [inline, InlineSet] = state(""),
    [panels, PanelsSet] = state<string>(localStorage.panels35 || "Docked");
  const [floating, Float] = state({
    x: Math.max(0, window.innerWidth - 340),
    y: 104,
  });
  const [focus, Focus] = state(false);

  const [marks, setMarks] = state<Mark[]>([]),
    refBox = useRef<HTMLTextAreaElement>(null);
  const [printing, printingSet] = state(false);

  useEffect(() => {
    if (localStorage.checkUpdates === "yes")
      api
        .updateApp(localStorage.stageUpdates === "yes" ? "stage" : false)
        .then((s: string) => {
          if (s?.startsWith("Version") || s?.startsWith("Verified")) alert(s);
        })
        .catch(() => {});
  }, []);
  const [range, setRange] = state("");

  const [rgbName, RGB] = state("Default RGB");
  const [profile, setProfile] = state("FOGRA39 coated"),
    [plates, setPlates] = state<string[]>([]),
    [mode, setMode] = state("rgb");

  const [doc, D] = state(() => issue(true)),
    [pi, P] = state(0),
    [sel, S] = state(""),
    [zoom, Z] = state(0),
    [fit, F] = state(0.4),
    [grid, G] = state(false),
    [snap, N] = state(true),
    [modal, M] = state(""),
    [draft, T] = state(""),
    [draftFont, pickFont] = state(""),
    [name, A] = state(""),
    [status, U] = state("Example issue"),
    [dirty, Q] = state(false),
    [preview, V] = state(false),
    [ready, R] = state(0),
    [installed, I] = state<string[]>([]),
    [printPages, B] = state<number[]>([]),
    [layers, L] = state(false);
  const undo = useRef<Issue[]>([]),
    redo = useRef<Issue[]>([]),
    area = useRef<HTMLDivElement>(null),
    picker = useRef<HTMLInputElement>(null),
    saveAs = useRef(true),
    target = useRef(""),
    last = useRef(doc);
  last.current = doc;
  const W = doc.width || 1440,
    H = doc.height || 1920,
    thumbScale = Math.min(103.68 / W, 138.24 / H);
  const units = +(W / 96).toFixed(3) + " × " + +(H / 96).toFixed(3) + " in";
  useEffect(() => {
    localStorage.panels35 = panels;
  }, [panels]);

  const [team, Team] = state("");
  async function connect(join: boolean, url?: string, token?: string) {
    if (!join) {
      Live(false);
      Team("");
      await api.team("");
      U("Team disconnected");
      M("");
      return;
    }
    if (!(await api.discard())) return;
    const result = await api.team(url, token);
    reset(result.doc, "Team connected");
    if (result.resumed) {
      Q(true);
      api.dirty(true);
    }
    Team(result.role);
    Live(true);
  }
  const [storySync, StorySync] = state(false);
  const streaming = storySync && modal === "Edit story";
  const [live, Live] = state(false),
    dragging = useRef(false);
  useEffect(() => {
    if (!live || (modal && !streaming) || inline) return;
    let cancelled = false,
      running = false;
    const tick = async () => {
      if (
        running ||
        dragging.current ||
        (!streaming && document.activeElement?.matches("input,textarea,select"))
      )
        return;
      running = true;
      try {
        const result = await (team ? api.teamSync : api.sync)(serialize(doc));
        if (
          cancelled ||
          last.current !== doc ||
          dragging.current ||
          (!streaming &&
            document.activeElement?.matches("input,textarea,select"))
        )
          return;
        if (result.busy) {
          U("Shared issue busy · retrying");
          return;
        }
        if (result.doc) {
          validate(result.doc);
          const pos = result.doc.pages.findIndex((q: Page) => q.id === p.id);
          undo.current = [];
          redo.current = [];
          if (streaming) {
            const remote = result.doc.pages
              .flatMap((q: Page) => q.frames)
              .find((a: Frame) => a.id === source?.id);
            if (!remote || remote.marks?.length || remote.font !== draftFont)
              throw Error(
                "Story formatting changed. Save a copy before rejoining.",
              );
            if (remote.text !== draft) {
              const el = refBox.current,
                start = el?.selectionStart || 0,
                end = el?.selectionEnd || 0;
              const shift = remote.text.length - draft.length;
              T(remote.text);
              requestAnimationFrame(() =>
                el?.setSelectionRange(
                  Math.max(0, start + shift),
                  Math.max(0, end + shift),
                ),
              );
            }
          }
          D(result.doc);
          P(Math.max(0, pos));
          await (team ? api.teamAck : api.ack)(result.hash);
        }
        if (last.current === doc || last.current === result.doc) {
          Q(false);
          api.dirty(false);
          U("Shared issue synced");
        }
      } catch (e) {
        if (!cancelled) {
          if (team && /fetch failed|timeout|network|aborted/i.test(String(e))) {
            U("Offline · retrying automatically");
            return;
          }
          Live(false);
          StorySync(false);
          if (team) {
            Team("");
            api.team("");
          }
          saveAs.current = true;
          U("Sync paused");
          alert("Sync paused. " + String(e));
        }
      } finally {
        running = false;
      }
    };
    const timer = setInterval(tick, streaming ? 850 : team ? 1100 : 1600);
    if (team) window.addEventListener("folio-revision", tick);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("folio-revision", tick);
    };
  }, [live, modal, doc, pi, inline, team, streaming]);
  const index = Math.min(pi, doc.pages.length - 1),
    p = doc.pages[index],
    f = p.frames.find((a) => a.id === sel),
    scale = zoom || fit;
  const pressOptions = doc.pressOptions ?? {
    bleed: 0,
    marks: false,
    book: false,
  };
  const [pressView, setPressView] = state(false);
  const inkMap: Record<string, any> = {};
  const inkCodes = new Map<string, string>();
  const reserved = new Set(
    doc.pages
      .flatMap((q) => q.frames.flatMap((a) => [a.ink, a.fill]))
      .map((a) => a.toLowerCase()),
  );
  for (const style of [
    ...Object.values(doc.characters || {}),
    ...Object.values(doc.paragraphs || {}),
  ])
    if (style.ink) reserved.add(style.ink.toLowerCase());
  let serial = 0x05b501;
  function processColour(
    ch: number[] | undefined,
    fallback: string,
    output: boolean,
    special?: Frame,
  ) {
    if (!ch || !output || !pressView) return fallback;
    const spot = special?.spot?.trim(),
      overprint = !!special?.overprint;
    const id = JSON.stringify([ch, spot, overprint]);
    if (!inkCodes.has(id)) {
      while (reserved.has("#" + serial.toString(16).padStart(6, "0"))) serial++;
      const code = serial++;
      inkMap[[code >> 16, (code >> 8) & 255, code & 255].join(",")] =
        spot || overprint ? { channels: ch, spot, overprint } : ch;
      inkCodes.set(id, "#" + code.toString(16).padStart(6, "0"));
    }
    return inkCodes.get(id)!;
  }
  function jpegMarker(a: Frame) {
    const code = processColour([0, 0, 0, 0], "", true, { ...a, spot: a.id });
    const key = [1, 3, 5]
      .map((i) => parseInt(code.slice(i, i + 2), 16))
      .join(",");
    inkMap[key] = {
      image: doc.assets[a.photo],
      gain: a.gain,
      fit: a.fit,
      px: a.px,
      py: a.py,
      crop: a.crop,
    };
    return code;
  }
  const inkRef = useRef(inkMap);
  inkRef.current = inkMap;
  const selectedPages = parsePages(range, doc.pages.length);
  const layout = useMemo(() => compose(doc), [doc, ready]);
  const source = f && (layout.roots[f.id] || f);
  const warnings = [...layout.warnings];
  for (const [page, q] of doc.pages.entries())
    for (const a of q.frames) {
      if (
        [a.processFill, a.processInk].some(
          (v) => v && v.reduce((x, y) => x + y, 0) > (doc.inkLimit ?? 240),
        )
      )
        warnings.push({
          page,
          id: a.id,
          msg: "Process colour exceeds ink limit",
        });
      if (
        a.x < -0.01 ||
        a.y < -0.01 ||
        a.w <= 0 ||
        a.h <= 0 ||
        a.x + a.w > W + 0.1 ||
        a.y + a.h > H + 0.1
      )
        warnings.push({ page, id: a.id, msg: "Check frame bounds" });
      if (
        ["Text", "Table"].includes(a.kind) &&
        !fonts.slice(0, 4).includes(a.font) &&
        !installed.includes(a.font)
      )
        warnings.push({ page, id: a.id, msg: "Check font • " + a.font });
    }
  const chosen = f
    ? p.frames.filter(
        (a) =>
          !a.locked &&
          (a.id === sel ||
            extra.includes(a.id) ||
            (f.group && a.group === f.group)),
      )
    : [];
  const facing = spread && doc.pages.length > 1;
  const mate = facing ? doc.pages[index % 2 ? index - 1 : index + 1] : null;
  const viewScale =
    mate && !zoom
      ? Math.min(scale, (area.current?.clientWidth || 900) / (2 * W + 220))
      : scale;
  useEffect(() => Extra([]), [index, sel, tab]);
  async function switchIssue(next: string, drop = false, recovered?: Issue) {
    if (live || team) {
      alert("Disconnect sharing before switching issues.");
      return;
    }
    if (tabBusy.current || next === tab) return;
    if (
      drop &&
      dirty &&
      !confirm("Close this tab and discard its unsaved changes?")
    )
      return;
    if (recovered) validate(recovered);
    tabBusy.current = true;
    try {
      const target = tabs.find((t) => t.id === next);
      const open = tabs.filter((t) => t.id !== next);
      if (!drop)
        open.push({
          id: tab,
          doc,
          index,
          dirty,
          undo: undo.current,
          redo: redo.current,
          as: saveAs.current,
        });
      await api.switchTab(tab, next, drop);
      Tabs(open);
      Tab(next);
      reset(
        target?.doc || recovered || issue(false),
        recovered ? "Recovered to a new tab" : "Ready",
      );
      P(target?.index || 0);
      undo.current = target?.undo || [];
      redo.current = target?.redo || [];
      saveAs.current = target?.as ?? true;
      Q(!!target?.dirty || !!recovered);
      api.dirty(!!target?.dirty || !!recovered);
      Z(0);
    } finally {
      tabBusy.current = false;
    }
  }
  const applyObjects = (objects: Frame[]) =>
    update(p.frames.map((v) => objects.find((o) => o.id === v.id) || v));
  useEffect(() => {
    if (streaming && source && draft !== source.text) {
      const pages = doc.pages.map((q) => ({
        ...q,
        frames: q.frames.map((a) => (a === source ? { ...a, text: draft } : a)),
      }));
      change({ ...doc, pages }, false);
    }
  }, [streaming, draft]);
  function blocked(ids: number[]) {
    return !!doc.strict && warnings.some((w) => ids.includes(w.page));
  }
  function movePage(offset: number) {
    const pages = [...doc.pages];
    pages.splice(index, 1);
    pages.splice(index + offset, 0, p);
    change({ ...doc, pages });
    select(index + offset);
  }
  function change(d: Issue, record = true) {
    if (
      doc.pages.some(
        (old, i) =>
          old.sealed &&
          old !== d.pages[i] &&
          JSON.stringify(old) !== JSON.stringify(d.pages[i]) &&
          !(
            d.pages[i]?.sealed === false &&
            JSON.stringify({ ...old, sealed: false, stage: "Draft" }) ===
              JSON.stringify(d.pages[i])
          ),
      )
    ) {
      alert("Unlock the approved page in Production desk before editing.");
      return;
    }
    if (record) {
      undo.current.push(doc);
      if (undo.current.length > 45) undo.current.shift();
      redo.current = [];
    }
    D(d);
    Q(true);
    U("Unsaved changes");
    api.dirty(true);
  }
  function history(back = true) {
    const stack = back ? undo : redo,
      other = back ? redo : undo;
    if (!stack.current.length) return;
    other.current.push(doc);
    change(stack.current.pop()!, false);
  }
  function update(frames: Frame[], extra: Partial<Issue> = {}) {
    change({
      ...doc,
      pages: doc.pages.map((a) => (a === p ? { ...p, frames } : a)),
      ...extra,
    });
  }
  function patch(opts: Partial<Frame>, which = f) {
    if (
      which === f &&
      which &&
      chosen.length > 1 &&
      opts.w === undefined &&
      opts.h === undefined &&
      (opts.x !== undefined || opts.y !== undefined)
    ) {
      const dx = clamp(
        (opts.x ?? which.x) - which.x,
        -Math.min(...chosen.map((a) => a.x)),
        W - Math.max(...chosen.map((a) => a.x + a.w)),
      );
      const dy = clamp(
        (opts.y ?? which.y) - which.y,
        -Math.min(...chosen.map((a) => a.y)),
        H - Math.max(...chosen.map((a) => a.y + a.h)),
      );
      applyObjects(chosen.map((a) => ({ ...a, x: a.x + dx, y: a.y + dy })));
      return;
    }
    if (!which || which.masterItem || (which.locked && opts.locked !== false))
      return;
    change({
      ...doc,
      pages: doc.pages.map((q) => ({
        ...q,
        frames: q.frames.map((a) => (a === which ? { ...a, ...opts } : a)),
      })),
    });
  }
  function select(i: number, key = "") {
    P(i);
    S(key);
    M("");
    if (area.current) area.current.scrollTop = 0;
    if (key)
      requestAnimationFrame(() =>
        area.current
          ?.querySelector(".selected")
          ?.scrollIntoView({ block: "center", inline: "center" }),
      );
  }
  function validate(d: Issue) {
    if (
      [d.width ?? 1440, d.height ?? 1920].some(
        (v) => !Number.isFinite(v) || v < 384 || v > 4608,
      )
    )
      throw Error("Invalid trim size");
    if (
      d.version !== 1 ||
      !d.pages?.length ||
      !d.assets ||
      !d.styles ||
      d.pages.some(
        (q) =>
          !Array.isArray(q.frames) ||
          q.frames.some(
            (a) =>
              typeof a.text !== "string" ||
              typeof a.font !== "string" ||
              !(a.cols > 0 && a.cols <= 20),
          ),
      )
    )
      throw Error("Invalid project");
    if (
      (d.queue !== undefined &&
        (!Array.isArray(d.queue) ||
          d.queue.some(
            (s) =>
              !s ||
              ![s.id, s.title, s.body, s.author, s.state].every(
                (x) => typeof x === "string",
              ),
          ))) ||
      ![d.title, d.edition, d.date].every((v) => typeof v === "string") ||
      !Number.isInteger(d.columns) ||
      d.columns < 1 ||
      d.columns > 12 ||
      !Object.values(d.assets).every(
        (v) =>
          typeof v === "string" && /^data:image\/(jpeg|png);base64,/.test(v),
      )
    )
      throw Error("Invalid issue settings or picture");
    const ids = new Set<string>();
    for (const q of d.pages)
      for (const a of q.frames) {
        if (
          ids.has(a.id) ||
          typeof a.id !== "string" ||
          a.id in Object.prototype ||
          typeof a.label !== "string" ||
          !Number.isInteger(a.cols) ||
          ![a.x, a.y, a.w, a.h, a.size, a.leading].every(Number.isFinite)
        )
          throw Error("Invalid frame");
        ids.add(a.id);
      }
    compose(d);
  }
  function reset(d: Issue, msg: string) {
    validate(d);
    if (team) api.team("");
    Team("");
    InlineSet("");
    Live(false);
    saveAs.current = true;
    undo.current = [];
    redo.current = [];
    D(d);
    select(0);
    U(msg);
    Q(false);
    api.dirty(false);
    V(false);
  }
  async function load(kind: string) {
    try {
      if (!(await api.discard())) return;
      const d =
        kind === "open"
          ? await api.open()
          : kind === "recover"
            ? await api.recover()
            : issue(kind === "sample");
      if (d) {
        reset(d, kind === "recover" ? "Recovered copy" : "Ready");
        if (kind === "open") {
          await api.accept();
          saveAs.current = false;
        }
      } else if (kind === "recover") alert("No recovery file yet.");
    } catch (e) {
      alert(String(e));
    }
  }
  const filename =
    doc.title
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .slice(0, 90)
      .trim() || "Issue";
  async function save(as = false) {
    if (live && !as) {
      U("Live sync saves automatically");
      return;
    }
    if (team) await connect(false);
    Live(false);
    try {
      if (await api.save(serialize(doc), as || saveAs.current, filename)) {
        saveAs.current = false;
        if (last.current === doc) {
          Q(false);
          api.dirty(false);
          U("Saved");
        }
      }
    } catch (e) {
      alert(String(e));
    }
  }
  async function exportPDF(
    single: boolean,
    output = mode,
    rangePages: number[] = [],
  ) {
    if (
      output !== "rgb" &&
      doc.pages.some((q) =>
        q.frames.some((a) => (a.spot?.trim() || a.overprint) && !a.processFill),
      )
    )
      return alert("Set a process fill for every spot or overprint object.");
    const isPreview = ["plates", "soft", "social"].includes(output);
    const subset = single ? [index] : rangePages;
    if (
      !isPreview &&
      blocked(subset.length ? subset : doc.pages.map((_, i) => i))
    )
      return alert("Resolve preflight warnings before export.");
    let after = "";
    printingSet(!isPreview && !!pressOptions.bleed);
    setPressView(output !== "rgb");
    document.body.classList.toggle("press", output !== "rgb");
    B(subset);
    M("Exporting PDF");
    try {
      await new Promise((r) => setTimeout(r, 150));
      await document.fonts.ready;
      await Promise.all(
        Array.from(
          document.querySelectorAll<HTMLImageElement>(".print img"),
        ).map((a) => a.decode()),
      );
      const result = await api.pdf(
        filename +
          (single
            ? "-page-" + (index + 1)
            : rangePages.length
              ? "-selection"
              : "") +
          (output === "press"
            ? "-CMYK"
            : output === "x4"
              ? "-X4"
              : output === "x1"
                ? "-X1a"
                : ""),
        output,
        {
          ...(isPreview ? {} : pressOptions),
          screen: doc.screen,
          dpi: doc.rasterDpi,
          trap: doc.trap,
          bpc: doc.bpc,
          width: W * 0.75,
          height: H * 0.75,
          intent: doc.intent,
          inks: inkRef.current,
        },
      );
      if (output === "soft") {
        Proof(result);
        after = "Soft proof";
      } else if (output === "plates") {
        setPlates(result.map(plateUrl));
        after = "Plate preview";
      } else if (result)
        U(
          typeof result === "string"
            ? "Sheets saved · " + result
            : output === "social"
              ? "PNG saved"
              : "PDF exported",
        );
    } catch (e) {
      alert(String(e));
    } finally {
      B([]);
      setPressView(false);
      printingSet(false);
      document.body.classList.remove("press");
      M(after);
    }
  }
  useEffect(() => {
    const el = area.current!;
    Promise.all(
      fonts.slice(4).map(async (name) => {
        try {
          await new FontFace("Check", 'local("' + name + '")').load();
          return name;
        } catch {
          return "";
        }
      }),
    ).then((names) =>
      I((prev) => [...new Set([...prev, ...names.filter(Boolean)])]),
    );
    const ro = new ResizeObserver(() =>
      F(Math.min((el.clientWidth - 88) / W, (el.clientHeight - 68) / H)),
    );
    ro.observe(el);
    document.fonts.onloadingdone = () => R((x) => x + 1);
    document.fonts.ready.then(() => R((x) => x + 1));
    (window as any)
      .queryLocalFonts?.()
      .then((r: any[]) =>
        I((prev) =>
          Array.from(
            new Set<string>([...prev, ...r.map((a) => a.family)]),
          ).sort(),
        ),
      )
      .catch(() => {});
    return () => ro.disconnect();
  }, [W, H, panels, focus]);
  useEffect(() => {
    if (!dirty) return;
    const handle = setTimeout(
      () =>
        api
          .autosave(serialize(doc))
          .then(() => {
            if (doc === last.current) U("Recovery saved");
          })
          .catch(() => U("Recovery failed")),
      1200,
    );
    return () => clearTimeout(handle);
  }, [doc, dirty]);
  function edit(a: Frame) {
    const t = layout.roots[a.id] || a;
    if (t.locked) return;
    S(a.id);
    StorySync(false);
    T(t.text);
    setMarks(t.marks || []);
    pickFont(t.font);
    M("Edit story");
  }
  function add(
    kind: string,
    opts: Partial<Frame> = {},
    asset?: [string, string],
  ) {
    const a = frame(
      kind,
      Math.min(doc.margin + step, W * 0.3),
      Math.min(doc.margin + 180, H * 0.3),
      460,
      kind === "Rule" ? 3 : 260,
      {
        text: "",
        ...(kind === "Rule"
          ? { fill: "#172136" }
          : kind === "Box"
            ? { border: 2 }
            : {}),
        ...opts,
      },
    );
    const ratio = Math.min(1, (W - a.x) / a.w, (H - a.y) / a.h);
    if (ratio > 0 && ratio < 1) {
      a.w *= ratio;
      a.h *= ratio;
    }
    update(
      [...p.frames, a],
      asset ? { assets: { ...doc.assets, [asset[0]]: asset[1] } } : {},
    );
    S(a.id);
    M("");
    V(false);
  }
  function remove() {
    if (!f || f.locked) return;
    change({
      ...doc,
      pages: doc.pages.map((q) => ({
        ...q,
        frames: q.frames
          .filter((a) => a !== f)
          .map((a) =>
            a.next === f.id
              ? { ...a, next: f.next }
              : a.id === f.next && source === f
                ? { ...a, text: f.text, marks: f.marks }
                : a,
          ),
      })),
    });
  }
  function file(key = "") {
    target.current = key;
    picker.current!.click();
  }
  async function photo(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    input.value = "";
    try {
      let url: string;
      if (/\.tiff?$/i.test(file.name)) {
        const buf = await file.arrayBuffer(),
          pages = UTIF.decode(buf),
          a = pages[0];
        UTIF.decodeImage(buf, a);
        const can = document.createElement("canvas");
        can.width = a.width;
        can.height = a.height;
        can
          .getContext("2d")!
          .putImageData(
            new ImageData(
              new Uint8ClampedArray(UTIF.toRGBA8(a)),
              a.width,
              a.height,
            ),
            0,
            0,
          );
        url = can.toDataURL();
      } else
        url = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result));
          r.onerror = reject;
          r.readAsDataURL(file);
        });
      if (!/^data:image\/(png|jpeg);base64,/.test(url)) throw Error();
      const im = new Image();
      im.src = url;
      await im.decode();
      const key = id(),
        info = {
          photo: key,
          iw: im.naturalWidth,
          ih: im.naturalHeight,
          crop: 1,
          px: 50,
          py: 50,
          label: file.name,
          directCMYK: false,
          gain: undefined,
        };
      if (target.current)
        update(
          p.frames.map((a) =>
            a.id === target.current ? { ...a, ...info } : a,
          ),
          { assets: { ...doc.assets, [key]: url } },
        );
      else
        add(
          "Photo",
          { ...info, h: clamp((460 * info.ih) / info.iw, 50, 900) },
          [key, url],
        );
    } catch {
      alert("Unable to read this image. Choose a JPEG, PNG or TIFF file.");
    }
  }
  const step = (W - doc.margin * 2 + doc.gap) / doc.columns;
  function drag(e: React.PointerEvent, a: Frame, handle = "") {
    if (preview) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.shiftKey && f && !a.locked && !f.locked && !handle) {
      Extra((old) =>
        old.includes(a.id) ? old.filter((k) => k !== a.id) : [...old, a.id],
      );
      return;
    }
    if (!handle) Extra([]);
    S(a.id);
    if (a.locked || p.sealed) return;
    dragging.current = true;
    const sx = e.clientX,
      sy = e.clientY,
      el = e.currentTarget as HTMLElement;
    let pos: Partial<Frame> | undefined;
    const guides = [
      ...(doc.guides6?.x || []),
      ...p.frames.filter((b) => b !== a).flatMap((b) => [b.x, b.x + b.w]),
      doc.margin,
      W - doc.margin,
      ...Array.from({ length: doc.columns }, (_, i) => [
        doc.margin + i * step,
        doc.margin + (i + 1) * step - doc.gap,
      ]).flat(),
    ];
    const ys = [
      ...(doc.guides6?.y || []),
      doc.margin,
      H - doc.margin,
      ...p.frames.filter((b) => b !== a).flatMap((b) => [b.y, b.y + b.h]),
    ];
    const align = (v: number, list: number[], size = 0) =>
      snap
        ? list
            .flatMap((l) => [l - v, l - size - v])
            .reduce((n, k) => (Math.abs(k) < Math.abs(n) ? k : n), 5 / scale)
        : 0;
    const shift = (n: number, l: number[], size = 0) => {
      const delta = align(n, l, size);
      return n + (Math.abs(delta) < 5 / scale ? delta : 0);
    };
    function move(ev: PointerEvent) {
      const dx = (ev.clientX - sx) / viewScale,
        dy = (ev.clientY - sy) / viewScale;
      if (!pos && Math.abs(dx) + Math.abs(dy) < 3) return;
      let { x, y, w, h } = a;
      if (!handle) {
        x = clamp(shift(x + dx, guides, w), 0, W - w);
        y = clamp(shift(y + dy, ys, h), 0, H - h);
      }
      if (handle.includes("e"))
        w = clamp(shift(x + w + dx, guides) - x, 2, W - x);
      if (handle.includes("s")) h = clamp(shift(y + h + dy, ys) - y, 1, H - y);
      if (handle.includes("w")) {
        const l = clamp(shift(x + dx, guides), 0, x + w - 2);
        w += x - l;
        x = l;
      }
      if (handle.includes("n")) {
        const t = clamp(shift(y + dy, ys), 0, y + h - 1);
        h += y - t;
        y = t;
      }
      pos = { x, y, w, h };
      const dom = (handle ? el.parentElement : el)!;
      Object.assign(dom.style, {
        left: x + "px",
        top: y + "px",
        width: w + "px",
        height: h + "px",
      });
    }
    function end() {
      dragging.current = false;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      if (pos && !handle && a.group) {
        const members = p.frames.filter(
          (m) => m.group === a.group && !m.locked,
        );
        const dx = clamp(
          pos.x! - a.x,
          -Math.min(...members.map((m) => m.x)),
          W - Math.max(...members.map((m) => m.x + m.w)),
        );
        const dy = clamp(
          pos.y! - a.y,
          -Math.min(...members.map((m) => m.y)),
          H - Math.max(...members.map((m) => m.y + m.h)),
        );
        el.style.left = a.x + dx + "px";
        el.style.top = a.y + dy + "px";
        applyObjects(members.map((m) => ({ ...m, x: m.x + dx, y: m.y + dy })));
      } else if (pos) patch(pos, a);
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (inline) return;
      if (!modal && e.key === (localStorage.suiteKey || "F6")) {
        e.preventDefault();
        M("Publisher");
        return;
      }
      if (!modal && e.key === "F4") {
        e.preventDefault();
        Focus((v) => !v);
        return;
      }
      if (
        !modal &&
        e.key === "F2" &&
        f?.kind === "Text" &&
        !f.locked &&
        !source?.locked
      ) {
        e.preventDefault();
        InlineSet(f.id);
        V(false);
        return;
      }

      if (e.key === "Escape") {
        if (modal !== "Exporting PDF") close();
        V(false);
        return;
      }
      if (
        modal ||
        /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)
      )
        return;
      const k = e.key.toLowerCase();
      if (e.ctrlKey) {
        const action: Record<string, () => unknown> = {
          z: () => history(!e.shiftKey),
          y: () => history(false),
          s: () => save(e.shiftKey),
          o: () => load("open"),
          n: () => load("new"),
          p: () => M("Export PDF"),
          d: () => f && duplicate(),
          g: () => G(!grid),
          f: () => M("Find and replace"),
          h: () => M("Find and replace"),
        };
        if (action[k]) {
          e.preventDefault();
          action[k]();
        }
      } else if (!preview && f) {
        if (k === "delete") remove();
        if (k === "enter" && f.kind === "Text") edit(f);
        if (k.startsWith("arrow")) {
          e.preventDefault();
          const n = e.shiftKey ? 10 : 1;
          patch({
            x: clamp(
              f.x + (k === "arrowleft" ? -n : k === "arrowright" ? n : 0),
              0,
              W - f.w,
            ),
            y: clamp(
              f.y + (k === "arrowup" ? -n : k === "arrowdown" ? n : 0),
              0,
              H - f.h,
            ),
          });
        }
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function duplicate() {
    if (f)
      add(f.kind, {
        ...f,
        id: id(),
        next: "",
        group: undefined,
        locked: false,
        x: Math.min(W - f.w, f.x + 20),
        y: Math.min(H - f.h, f.y + 20),
      });
  }
  function paper(q: Page, mode: string, z = 1) {
    const editing = mode === "main" && !preview;
    return (
      <div
        className={"sheet " + mode}
        style={
          {
            width: W,
            height: H,
            transform: "scale(" + z + ")",
            "--s": 1 / z,
          } as any
        }
        onPointerDown={editing ? () => S("") : undefined}
      >
        {editing &&
          (["x", "y"] as const).flatMap(
            (axis) =>
              doc.guides6?.[axis].map((n, i) => (
                <i
                  className="line6"
                  key={axis + i}
                  style={
                    axis === "x"
                      ? { left: n, height: H, width: 1 }
                      : { top: n, width: W, height: 1 }
                  }
                />
              )) || [],
          )}
        {q.frames.map((a) => {
          const selected = editing && a === f;
          const print = mode === "output";
          const ink = processColour(a.processInk, a.ink, print),
            paint = processColour(
              a.gradient ? undefined : a.processFill,
              a.fill,
              print,
              a,
            );
          const extend =
            print && printing && ["Box", "Photo", "Rule"].includes(a.kind);
          const l = extend && a.x <= 0.01 ? 24 : 0,
            t = extend && a.y <= 0.01 ? 24 : 0;
          const r = extend && a.x + a.w >= W - 0.01 ? 24 : 0,
            b = extend && a.y + a.h >= H - 0.01 ? 24 : 0;
          return (
            <div
              key={a.id}
              className={
                "frame " +
                (a.kind === "Rule" &&
                !a.processFill &&
                doc.blackNeutrals &&
                neutral(a.fill)
                  ? "krule "
                  : "") +
                (editing ? "live " : "") +
                (selected
                  ? "selected"
                  : editing && chosen.includes(a)
                    ? "alsoSelected"
                    : "")
              }
              title={editing ? a.label : undefined}
              onPointerDown={editing ? (e) => drag(e, a) : undefined}
              onDoubleClick={
                editing
                  ? () => {
                      if (!a.locked) {
                        if (a.kind === "Text" && !layout.roots[a.id]?.locked) {
                          S(a.id);
                          InlineSet(a.id);
                        } else if (a.kind === "Table") edit(a);
                        if (a.kind === "Photo") file(a.id);
                      }
                    }
                  : undefined
              }
              style={{
                opacity: a.opacity ?? 1,
                mixBlendMode: (a.blend || "normal") as any,
                boxShadow: a.shadow ? "3px 4px 9px #0005" : undefined,
                transform: a.rotation
                  ? "rotate(" + a.rotation + "deg)"
                  : undefined,
                left: a.x - l,
                top: a.y - t,
                width: a.w + l + r,
                height: a.h + t + b,
                background: a.shape ? "transparent" : paint,
                border: a.shape ? "none" : a.border + "px solid " + ink,
              }}
            >
              {editing && inline === a.id && (
                <Inline
                  {...{ doc, a, scale }}
                  root={layout.roots[a.id] || a}
                  done={(opts) => {
                    InlineSet("");
                    if (opts) patch(opts, layout.roots[a.id] || a);
                    else api.dirty(dirty);
                  }}
                />
              )}
              <div
                className="clip"
                style={{
                  clipPath: clipping(a),
                  overflow:
                    a.optical && a.kind === "Text" ? "visible" : undefined,
                  visibility: editing && inline === a.id ? "hidden" : undefined,
                }}
              >
                {a.shape && <Art {...{ a, ink, paint }} uid={mode + a.id} />}
                {a.kind === "Photo" &&
                  (print && pressView && a.directCMYK && doc.assets[a.photo] ? (
                    <div
                      style={{
                        width: "100%",
                        height: "100%",
                        background: jpegMarker(a),
                      }}
                    />
                  ) : doc.assets[a.photo]?.startsWith("data:image/") ? (
                    <img
                      draggable={false}
                      src={doc.assets[a.photo]}
                      style={{
                        width: a.crop * 100 + "%",
                        height: a.crop * 100 + "%",
                        left: (1 - a.crop) * a.px + "%",
                        top: (1 - a.crop) * a.py + "%",
                        filter: a.imageFx
                          ? `brightness(${a.imageFx.light}%) contrast(${a.imageFx.contrast}%) saturate(${a.imageFx.saturation}%)`
                          : undefined,
                        objectFit: a.fit as any,
                        objectPosition: a.px + "% " + a.py + "%",
                      }}
                    />
                  ) : editing ? (
                    <div className="empty">
                      <ImagePlus size={38} />
                      Double-click to place photo
                    </div>
                  ) : null)}
                {a.kind === "Table" && (
                  <table style={{ ...typography(a), color: ink }}>
                    <GridRows a={a} />
                  </table>
                )}
                {layout.jumps[a.id]?.from && (
                  <div className="jump kbody">
                    From page {layout.jumps[a.id].from}
                  </div>
                )}
                {layout.jumps[a.id]?.to && (
                  <div className="jump to kbody">
                    Continued on page {layout.jumps[a.id].to}
                  </div>
                )}
                {editing &&
                  a.kind === "Text" &&
                  !a.text &&
                  layout.roots[a.id] === a && (
                    <div className="empty">Double-click to type</div>
                  )}
                {layout.pieces[a.id]?.map(({ value, offset, ...pos }, i) => (
                  <div
                    key={i}
                    lang={lang(a)}
                    className={
                      (layout.roots[a.id]?.drop && !offset ? "drop6 " : "") +
                      ((a.black ??
                      ((["Article", "Text", "Continuation"].includes(a.label) &&
                        a.ink === base.ink) ||
                        (doc.blackNeutrals && neutral(a.ink))))
                        ? "kbody"
                        : "")
                    }
                    style={{
                      ...typography(a, doc),
                      color: ink,
                      ...pos,
                      position: "absolute",
                      overflow: "hidden",
                    }}
                  >
                    {layout.roots[a.id]?.marks?.length ? (
                      <span
                        style={{ display: "contents" }}
                        ref={(el) => {
                          if (el)
                            decorate(
                              el,
                              value,
                              offset,
                              layout.roots[a.id],
                              doc,
                            );
                        }}
                      />
                    ) : (
                      composeRun(value, layout.roots[a.id] || a, doc)
                    )}
                  </div>
                ))}
              </div>
              {editing && layout.leftovers[a.id] && (
                <b className="overflow">+</b>
              )}
              {selected &&
                !a.locked &&
                ["nw", "ne", "sw", "se", "n", "s", "w", "e"].map((h) => (
                  <i
                    key={h}
                    style={{
                      left: h.includes("w")
                        ? 0
                        : h.includes("e")
                          ? "100%"
                          : "50%",
                      top: h.includes("n")
                        ? 0
                        : h.includes("s")
                          ? "100%"
                          : "50%",
                      cursor: h + "-resize",
                    }}
                    onPointerDown={(e) => drag(e, a, h)}
                  />
                ))}
            </div>
          );
        })}
        {editing && grid && !!doc.lineGrid && (
          <div
            className="lineguide"
            style={{
              inset: doc.margin,
              backgroundSize: "100% " + (doc.lineGrid * 96) / 72 + "px",
            }}
          />
        )}
        {editing &&
          grid &&
          Array.from({ length: doc.columns }, (_, i) => (
            <div
              key={i}
              className="guide"
              style={{
                left: doc.margin + i * step,
                width: step - doc.gap,
                top: doc.margin,
                bottom: doc.margin,
              }}
            />
          ))}
      </div>
    );
  }
  function addPage(q: Page) {
    const pages = [...doc.pages];
    pages.splice(index + 1, 0, q);
    change({ ...doc, pages });
    select(index + 1);
  }
  function layer(front: boolean) {
    if (!f) return;
    const rest = p.frames.filter((a) => a !== f);
    update(front ? [...rest, f] : [f, ...rest]);
  }
  const inputs = (names: string[], obj: any, fn: any, unit = "") =>
    names.map((n) => (
      <Field
        key={n}
        label={n}
        unit={unit}
        value={round(obj[n] / (unit === "in" ? 96 : 1))}
        min={
          n === "tracking"
            ? -6
            : n === "leading"
              ? 0.6
              : n === "size"
                ? 4
                : n === "cols" || n === "columns" || n === "crop"
                  ? 1
                  : 0
        }
        max={
          (
            {
              size: 300,
              tracking: 20,
              leading: 4,
              cols: 12,
              columns: 12,
              gap: 52,
              margin: 180,
              border: 30,
              px: 100,
              py: 100,
              crop: 10,
              x: W / 96 - (f?.w || 0) / 96,
              y: H / 96 - (f?.h || 0) / 96,
              w: W / 96 - (f?.x || 0) / 96,
              h: H / 96 - (f?.y || 0) / 96,
            } as any
          )[n]
        }
        step={
          unit === "in"
            ? 0.01
            : ["leading", "tracking", "crop"].includes(n)
              ? 0.05
              : 1
        }
        set={(v: number) =>
          fn({
            [n]: ["cols", "columns"].includes(n)
              ? Math.round(v)
              : ["w", "h"].includes(n)
                ? Math.max(1, v * 96)
                : v * (unit === "in" ? 96 : 1),
          })
        }
      />
    ));
  function fontSelect(a: Frame) {
    return (
      <select
        aria-label="Font"
        value={modal === "Edit story" ? draftFont : a.font}
        onChange={(e) =>
          modal === "Edit story"
            ? pickFont(e.target.value)
            : patch({ font: e.target.value }, a)
        }
      >
        {[...new Set([...fonts, ...installed, a.font])].map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    );
  }
  const [mayek, Mayek] = state<MayekSelection | null>(null);
  const close = () =>
    M(modal === "Mayek AI" && mayek?.editor ? "Edit story" : "");
  function openMayek(inStory = false) {
    const editor = !!(
      source &&
      source.kind === "Text" &&
      !source.locked &&
      !source.masterItem &&
      !p.sealed &&
      !doc.pages.some(
        (q) => q.sealed && q.frames.some((a) => a.id === source.id),
      )
    );
    if (editor && !inStory) edit(f!);
    const original = editor ? (inStory ? draft : source!.text) : "";
    const box = inStory ? refBox.current : null;
    const range =
      box && box.selectionEnd > box.selectionStart
        ? [box.selectionStart, box.selectionEnd]
        : [0, original.length];
    Mayek({
      original,
      start: range[0],
      end: range[1],
      editor,
      legacy: editor && legacy(inStory ? draftFont : source!.font),
    });
    M("Mayek AI");
  }
  const tools = (
    <>
      <Btn icon={Type} label="Text" onClick={() => add("Text")} />
      <Btn icon={ImagePlus} label="Photo" onClick={() => file()} />
      <Btn icon={Minus} label="Rule" onClick={() => add("Rule")} />
      <Btn icon={Square} label="Box" onClick={() => add("Box")} />
      <Btn
        icon={Table2}
        label="Table"
        onClick={() =>
          add("Table", {
            text: "Area\tReport\tTotal\nNorth\tMorning\t12\nSouth\tEvening\t15",
            align: "left",
          })
        }
      />
    </>
  );
  return (
    <>
      <main className={focus ? "focus" : ""}>
        <nav>
          <div className="brand">
            <Newspaper size={23} /> Folio Press <em>PRO 7.0</em>
          </div>
          <Btn
            icon={FilePlus2}
            tip="New issue (Ctrl+N)"
            onClick={() => load("new")}
          />
          <Btn
            icon={FolderOpen}
            tip="Open (Ctrl+O)"
            onClick={() => load("open")}
          />
          <Btn icon={Save} label="Save" onClick={() => save()} />
          <Btn
            icon={ChevronDown}
            tip="More file options"
            onClick={() => M("File")}
          />
          <Btn
            label={team ? "Team · " + team : live ? "Live sync" : "Share"}
            active={live}
            onClick={() => {
              if (team) {
                connect(false);
                return;
              }
              if (live) {
                Live(false);
                U("Sync off");
                return;
              }
              if (saveAs.current)
                return alert(
                  "Save a .newspaper issue in a shared folder first.",
                );
              if (
                confirm(
                  "Automatically save changes and receive other editors’ updates? Open the same file on each computer and enable Share. Work on separate frames. Sync pauses while dialogs are open.",
                )
              ) {
                Live(true);
                U("Connecting…");
              }
            }}
          />
          <span className="title">
            {doc.title}
            {dirty ? " •" : ""}
          </span>
          <Btn icon={HelpCircle} tip="Help" onClick={() => M("Quick guide")} />
          <Btn
            icon={Eye}
            label={preview ? "Edit" : "Preview"}
            active={preview}
            onClick={() => V(!preview)}
          />
          <Btn
            className="primary"
            label="Export PDF"
            icon={Download}
            onClick={() => M("Export PDF")}
          />
        </nav>
        <div className="tabs4">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => switchIssue(t.id)}>
              {t.doc.title}
              {t.dirty ? " •" : ""}
            </button>
          ))}
          <b>
            {doc.title}
            {dirty ? " •" : ""}
          </b>
          <button
            aria-label="Close tab"
            onClick={() => switchIssue(tabs.at(-1)?.id || id(), true)}
          >
            ×
          </button>
          <button onClick={() => switchIssue(id())}>＋ New tab</button>
          <span className="grow" />
          <button onClick={() => M("Edition lab")}>Edition lab</button>
          <button onClick={() => openMayek()}>Mayek AI</button>
          <button onClick={() => M("Publisher")}>Publisher</button>
          <button onClick={() => M("Production desk")}>Production desk</button>
          <button onClick={() => M("Versions")}>Versions</button>
          <button
            data-active={spread}
            onClick={() => {
              Z(0);
              Spread(!spread);
            }}
          >
            Facing pages
          </button>
          <button onClick={() => exportPDF(true, "soft")}>Soft proof</button>
        </div>
        <div className="commands">
          <Btn label="Studio" icon={Settings2} onClick={() => M("Studio")} />
          <Btn
            label={focus ? "Restore" : "Focus"}
            tip="Focus mode (F4)"
            active={focus}
            onClick={() => Focus(!focus)}
          />
          <Btn
            icon={Search}
            label="Find"
            tip="Find and replace (Ctrl+F)"
            onClick={() => M("Find and replace")}
          />
          <Btn
            icon={WandSparkles}
            label="Auto layout"
            onClick={() => M("Auto layout")}
          />
          <Btn
            icon={Scaling}
            label="Fit page copy"
            onClick={() => {
              update(fitPage(doc, p).frames);
              S("");
            }}
          />
          <Btn
            icon={LayoutTemplate}
            label="Master pages"
            onClick={() => M("Master pages")}
          />
          <Btn
            icon={Calculator}
            label="Ad calculator"
            onClick={() => M("Ad calculator")}
          />
          <Btn
            icon={ClipboardList}
            label="Newsroom"
            onClick={() => M("Newsroom")}
          />
          <Btn
            icon={Languages}
            label="SHREE proof"
            onClick={() => M("SHREE proof")}
          />
          <span className="grow" />
          <Btn
            icon={Printer}
            label="Plate preview"
            onClick={() => exportPDF(true, "plates")}
          />
        </div>
        <div className="bar">
          <Btn
            icon={Undo2}
            tip="Undo"
            disabled={!undo.current.length}
            onClick={() => history()}
          />
          <Btn
            icon={Redo2}
            tip="Redo"
            disabled={!redo.current.length}
            onClick={() => history(false)}
          />
          <hr />
          <Btn
            icon={MousePointer2}
            tip="Select"
            active={!preview}
            onClick={() => V(false)}
          />
          {f && !preview ? (
            <fieldset disabled={f.locked} className="controlstrip">
              {inputs(["x", "y", "w", "h"], f, patch, "in")}
            </fieldset>
          ) : (
            tools
          )}
          <hr />
          <Btn
            icon={Grid2x2}
            label="Guides"
            active={grid}
            onClick={() => {
              G(!grid);
              V(false);
            }}
          />
          <label className="check">
            <input type="checkbox" checked={snap} onChange={() => N(!snap)} />
            Snap
          </label>
          <span className="grow" />
          <Btn
            icon={ZoomOut}
            tip="Zoom out"
            onClick={() => Z(Math.max(0.15, scale / 1.2))}
          />
          <b>{Math.round(viewScale * 100)}%</b>
          <Btn
            icon={ZoomIn}
            tip="Zoom in"
            onClick={() => Z(Math.min(3, scale * 1.2))}
          />
          <Btn icon={Maximize} tip="Fit page" onClick={() => Z(0)} />
        </div>
        <div className="work">
          <div className="palette">
            <Btn
              icon={MousePointer2}
              active={!preview}
              tip="Pointer"
              onClick={() => {
                V(false);
                S("");
              }}
            />
            {tools}
            <hr />
            <Btn
              icon={ZoomIn}
              tip="Enlarge"
              onClick={() => Z(Math.min(3, scale * 1.3))}
            />
            <Btn icon={Maximize} tip="Whole page" onClick={() => Z(0)} />
          </div>
          <aside className="pages">
            <header>
              Pages{" "}
              <Btn icon={Plus} tip="Add page" onClick={() => M("Add page")} />
            </header>
            <div className="row order">
              <Btn
                tip="Move page earlier"
                icon={ArrowUp}
                disabled={!index}
                onClick={() => movePage(-1)}
              />
              <small>
                {index + 1} / {doc.pages.length}
              </small>
              <Btn
                tip="Move page later"
                icon={ArrowDown}
                disabled={index === doc.pages.length - 1}
                onClick={() => movePage(1)}
              />
            </div>
            {doc.pages.map((q, i) => (
              <button
                key={q.id}
                className="thumb"
                data-active={i === index}
                onClick={() => select(i)}
              >
                <div style={{ width: W * thumbScale, height: H * thumbScale }}>
                  {paper(q, "mini", thumbScale)}
                </div>
                <span>
                  {i + 1} &nbsp; {q.label}
                  {q.stage && <small> · {q.stage}</small>}
                </span>
              </button>
            ))}
            <Btn icon={Plus} label="Add page" onClick={() => M("Add page")} />
            <Btn
              icon={Copy}
              label="Duplicate"
              onClick={() => addPage(copyPage(p))}
            />
            <Btn
              icon={Trash2}
              label="Delete"
              disabled={doc.pages.length < 2}
              onClick={() => {
                if (confirm("Remove this page?")) {
                  change(removePage(doc, p));
                  select(Math.max(0, index - 1));
                }
              }}
            />
          </aside>
          <div className="workspace" ref={area} onPointerDown={() => S("")}>
            <div
              className="mat"
              style={{
                width: W * viewScale * (mate ? 2 : 1),
                height: H * viewScale,
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {!preview &&
                [Math.ceil((W * (mate ? 2 : 1)) / 96), Math.ceil(H / 96)].map(
                  (n, i) => (
                    <div
                      className={"ruler r" + i}
                      key={i}
                      title="Click to add a snapping guide"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect(),
                          axis = i ? "y" : "x",
                          g = doc.guides6 || { x: [], y: [] };
                        const n = Math.round(
                          (i ? e.clientY - rect.top : e.clientX - rect.left) /
                            viewScale,
                        );
                        change({
                          ...doc,
                          guides6: {
                            ...g,
                            [axis]: [...g[axis], n % (i ? H : W)],
                          },
                        });
                      }}
                    >
                      {Array.from({ length: n }, (_, j) => (
                        <span key={j}>{j}</span>
                      ))}
                    </div>
                  ),
                )}
              <div
                className="viewport"
                style={{
                  left: mate && index % 2 ? W * viewScale - 8 : -8,
                  width: W * viewScale + 16,
                }}
              >
                {paper(p, "main", viewScale)}
              </div>
              {mate && (
                <div
                  className="facing"
                  title="Activate facing page"
                  style={{
                    width: W * viewScale,
                    left: index % 2 ? 0 : W * viewScale,
                  }}
                  onClick={() => select(doc.pages.indexOf(mate))}
                >
                  {paper(mate, "mini", viewScale)}
                </div>
              )}
            </div>
          </div>
          <aside
            className={"properties " + panels}
            style={
              panels === "Floating"
                ? { left: floating.x, top: floating.y }
                : undefined
            }
          >
            <PanelHandle {...{ panels, PanelsSet, floating, Float }} />
            <header>
              <Btn
                icon={Settings2}
                label="Properties"
                active={!layers}
                onClick={() => L(false)}
              />
              <Btn
                icon={Layers}
                label="Layers"
                active={layers}
                onClick={() => L(true)}
              />
            </header>
            {layers ? (
              <section>
                {[...p.frames].reverse().map((a) => (
                  <Btn
                    className="layer"
                    key={a.id}
                    active={a === f}
                    icon={
                      a.locked
                        ? Lock
                        : a.kind === "Text"
                          ? Type
                          : a.kind === "Photo"
                            ? ImagePlus
                            : Square
                    }
                    label={a.label}
                    onClick={() => {
                      S(a.id);
                      L(false);
                      V(false);
                    }}
                  />
                ))}
              </section>
            ) : !f || preview ? (
              <>
                <section>
                  <h3>Issue details</h3>
                  {(["title", "edition", "date"] as const).map((k) => (
                    <label key={k}>
                      {k}
                      <input
                        value={doc[k]}
                        onChange={(e) =>
                          change({ ...doc, [k]: e.target.value })
                        }
                      />
                    </label>
                  ))}
                </section>
                <section>
                  <h3>Page setup</h3>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={!!doc.jumps}
                      onChange={(e) =>
                        change({ ...doc, jumps: e.target.checked })
                      }
                    />
                    Show continuation labels
                  </label>
                  <label>
                    Article line grid
                    <select
                      value={doc.lineGrid || 0}
                      onChange={(e) =>
                        change({ ...doc, lineGrid: +e.target.value })
                      }
                    >
                      <option value={0}>Off · use frame leading</option>
                      {[12, 13, 14, 15, 16, 18, 20].map((n) => (
                        <option key={n} value={n}>
                          {n} pt
                        </option>
                      ))}
                    </select>
                  </label>
                  <button onClick={() => M("Page size")}>
                    Change page size
                  </button>
                  <div className="paperSize">
                    <FileText size={23} />
                    <div>
                      <strong>{units}</strong>
                      <br />
                      {+((W * 25.4) / 96).toFixed(2)} ×{" "}
                      {+((H * 25.4) / 96).toFixed(2)} mm
                    </div>
                  </div>
                  <div className="pair">
                    {inputs(["columns", "gap", "margin"], doc, (o: any) =>
                      change({ ...doc, ...o }),
                    )}
                  </div>
                  <small>
                    Grid spacing and margins in px (96 px/in). Changing guides
                    leaves frames in place.
                  </small>
                  <Btn
                    icon={Grid2x2}
                    label="Align frames to grid"
                    onClick={() => {
                      const nearest = (v: number) =>
                        Math.round((v - doc.margin) / step);
                      update(
                        p.frames.map((a) => {
                          if (a.locked) return a;
                          const l = clamp(nearest(a.x), 0, doc.columns - 1),
                            n = clamp(
                              nearest(a.x + a.w + doc.gap) - l,
                              1,
                              doc.columns - l,
                            );
                          return {
                            ...a,
                            x: doc.margin + l * step,
                            w: n * step - doc.gap,
                            cols: a.cols > 1 ? n : a.cols,
                          };
                        }),
                      );
                    }}
                  />
                </section>
                <section>
                  <h3>Templates</h3>
                  <Btn
                    icon={BookOpen}
                    label="Save as template"
                    onClick={() => {
                      A(p.label);
                      M("Save template");
                    }}
                  />
                  <Btn
                    icon={Plus}
                    label="Use template"
                    onClick={() => M("Add page")}
                  />
                </section>
              </>
            ) : (
              <>
                <section>
                  <div className="row">
                    <strong className="grow">{f.label}</strong>
                    <Btn
                      icon={f.locked ? Lock : Unlock}
                      tip="Toggle lock"
                      disabled={f.masterItem}
                      onClick={() => patch({ locked: !f.locked })}
                    />
                    <Btn
                      icon={Copy}
                      tip="Duplicate frame"
                      onClick={duplicate}
                    />
                    <Btn
                      icon={Trash2}
                      tip="Delete frame"
                      disabled={f.locked}
                      onClick={remove}
                    />
                  </div>
                  <fieldset disabled={f.locked}>
                    <div className="pair">
                      {inputs(["x", "y", "w", "h"], f, patch, "in")}
                    </div>
                    <div className="row">
                      <Btn
                        icon={ArrowUp}
                        label="To front"
                        onClick={() => layer(true)}
                      />
                      <Btn
                        icon={ArrowDown}
                        label="To back"
                        onClick={() => layer(false)}
                      />
                    </div>
                  </fieldset>
                </section>
                <fieldset disabled={f.locked}>
                  <ObjectTools
                    f={f}
                    patch={patch}
                    items={chosen}
                    apply={applyObjects}
                    table={() => M("Table cells")}
                  />
                  {f.kind === "Table" && (
                    <section>
                      <Btn label="Edit table" onClick={() => edit(f)} />
                      {fontSelect(f)}
                      {inputs(["size"], f, patch)}
                      <small>
                        Paste tab-separated columns, one row per line.
                      </small>
                    </section>
                  )}
                  {f.kind === "Rule" && (
                    <section>
                      <Btn
                        label="Switch orientation"
                        onClick={() =>
                          patch({
                            w: Math.min(f.h, W - f.x),
                            h: Math.min(f.w, H - f.y),
                          })
                        }
                      />
                    </section>
                  )}
                  {f.kind === "Text" && (
                    <section>
                      <h3>Typography</h3>
                      <label>
                        Script shaping
                        <select
                          aria-label="Script shaping"
                          value={f.script || "auto"}
                          onChange={(e) => {
                            const script = e.target.value as Frame["script"];
                            patch(
                              script === "auto"
                                ? { script }
                                : {
                                    script,
                                    font:
                                      script === "mni-Beng"
                                        ? fonts[2]
                                        : fonts[3],
                                    tracking: 0,
                                    leading: Math.max(f.leading, 1.48),
                                  },
                            );
                          }}
                        >
                          <option value="auto">Font default</option>
                          <option value="mni-Beng">
                            Manipuri · Bengali script
                          </option>
                          <option value="mni-Mtei">
                            Manipuri · Meetei Mayek
                          </option>
                        </select>
                      </label>
                      <div className="row">
                        <Btn
                          label="Fit article"
                          disabled={!f.text}
                          onClick={() => patch(fitFrame(doc, f, false))}
                        />
                        <Btn
                          label="Fit headline"
                          disabled={!f.text}
                          onClick={() => patch(fitFrame(doc, f, true))}
                        />
                      </div>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={
                            f.black ??
                            ((["Article", "Text", "Continuation"].includes(
                              f.label,
                            ) &&
                              f.ink === base.ink) ||
                              (!!doc.blackNeutrals && neutral(f.ink)))
                          }
                          onChange={(e) =>
                            patch({
                              black: e.target.checked,
                              ...(e.target.checked
                                ? { processInk: undefined }
                                : {}),
                            })
                          }
                        />
                        Black plate only in press PDF
                      </label>
                      <Btn
                        icon={Type}
                        label="Edit story"
                        className="primary"
                        onClick={() => edit(f)}
                      />
                      <div className="row">
                        <select
                          value=""
                          aria-label="Apply style"
                          onChange={(e) =>
                            patch({
                              ...doc.styles[e.target.value],
                              processInk: undefined,
                            })
                          }
                        >
                          <option disabled value="">
                            Apply style…
                          </option>
                          {Object.keys(doc.styles).map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                        <Btn
                          icon={Plus}
                          tip="Save style"
                          onClick={() => {
                            A("");
                            M("Save style");
                          }}
                        />
                      </div>
                      {fontSelect(f)}
                      <div className="pair">
                        {inputs(
                          ["size", "leading", "tracking", "cols"],
                          f,
                          patch,
                        )}
                      </div>
                      <div className="row">
                        <Btn
                          icon={Bold}
                          tip="Bold"
                          active={f.bold}
                          onClick={() => patch({ bold: !f.bold })}
                        />
                        <Btn
                          icon={Italic}
                          tip="Italic"
                          active={f.italic}
                          onClick={() => patch({ italic: !f.italic })}
                        />
                        <hr />
                        {["left", "center", "right", "justify"].map((a, i) => (
                          <Btn
                            key={a}
                            tip={a}
                            icon={
                              [
                                AlignLeft,
                                AlignCenter,
                                AlignRight,
                                AlignJustify,
                              ][i]
                            }
                            active={f.align === a}
                            onClick={() => patch({ align: a })}
                          />
                        ))}
                      </div>
                      <label>
                        Continue in
                        <select
                          value={f.next}
                          onChange={(e) => patch({ next: e.target.value })}
                        >
                          <option value="">End here</option>
                          {doc.pages.flatMap((q, i) =>
                            q.frames.map((a, j) =>
                              a.kind === "Text" &&
                              (a.id === f.next ||
                                (!a.locked &&
                                  a !== f &&
                                  layout.roots[a.id] === a &&
                                  a !== source &&
                                  !a.text.trim())) ? (
                                <option value={a.id} key={a.id}>
                                  Page {i + 1} · {a.label} {j + 1}
                                </option>
                              ) : null,
                            ),
                          )}
                        </select>
                      </label>
                      <small>
                        Add an empty Text frame on any page, then select it
                        here.
                      </small>
                      <Btn
                        icon={Link2}
                        label="Add linked frame"
                        onClick={() => {
                          const a = frame(
                            "Text",
                            W - doc.margin - 400,
                            H - doc.margin - 450,
                            400,
                            450,
                            {
                              ...Object.fromEntries(
                                Object.keys(base).map((k) => [
                                  k,
                                  (f as any)[k],
                                ]),
                              ),
                              next: f.next,
                            },
                          );
                          update([
                            ...p.frames.map((b) =>
                              b === f ? { ...b, next: a.id } : b,
                            ),
                            a,
                          ]);
                          S(a.id);
                        }}
                      />
                    </section>
                  )}
                  {f.kind === "Photo" && (
                    <section>
                      <h3>Photo</h3>
                      {doc.assets[f.photo]?.startsWith("data:image/jpeg") && (
                        <>
                          <label className="check">
                            <input
                              type="checkbox"
                              checked={!!f.directCMYK}
                              onChange={(e) =>
                                patch({ directCMYK: e.target.checked })
                              }
                            />
                            Keep CMYK JPEG channels
                          </label>
                          {f.directCMYK && (
                            <>
                              <b>Output ink scale · check Soft proof</b>
                              {["Cyan", "Magenta", "Yellow", "Black"].map(
                                (label, i) => (
                                  <Field
                                    key={label}
                                    label={label}
                                    unit="%"
                                    min={0}
                                    max={100}
                                    value={f.gain?.[i] ?? 100}
                                    set={(v: number) => {
                                      const gain = [
                                        ...(f.gain || [100, 100, 100, 100]),
                                      ];
                                      gain[i] = v;
                                      patch({ gain });
                                    }}
                                  />
                                ),
                              )}
                            </>
                          )}
                          <small>
                            For pre-separated Adobe CMYK JPEGs prepared for this
                            press. Bake rotation into pixels first. Other JPEG
                            types will stop press export when enabled.
                          </small>
                        </>
                      )}
                      <Btn
                        label="Auto enhance"
                        disabled={!doc.assets[f.photo]}
                        onClick={async () => {
                          try {
                            const data = await enhance(doc.assets[f.photo]),
                              key = id();
                            if (last.current !== doc) return;
                            update(
                              p.frames.map((a) =>
                                a === f
                                  ? {
                                      ...a,
                                      photo: key,
                                      directCMYK: false,
                                      gain: undefined,
                                      iw: a.iw || data.iw,
                                      ih: a.ih || data.ih,
                                    }
                                  : a,
                              ),
                              { assets: { ...doc.assets, [key]: data.url } },
                            );
                          } catch {
                            alert("Could not enhance image.");
                          }
                        }}
                      />
                      <Btn
                        className="primary"
                        icon={ImagePlus}
                        label="Replace photo"
                        onClick={() => file(f.id)}
                      />
                      <select
                        value={f.fit}
                        onChange={(e) => patch({ fit: e.target.value })}
                      >
                        <option value="cover">Fill frame</option>
                        <option value="contain">Fit entire photo</option>
                      </select>
                      <div className="pair">
                        {inputs(["crop", "px", "py"], f, patch)}
                      </div>
                      <small>
                        Crop is magnification. Px and Py position the image
                        horizontally and vertically (0–100%).
                      </small>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={f.wrap}
                          onChange={() =>
                            patch({
                              wrap: !f.wrap,
                              wrapMode:
                                f.wrapMode === "none" ? "jump" : f.wrapMode,
                            })
                          }
                        />
                        Wrap text around photo
                      </label>
                      <Btn
                        icon={Type}
                        label="Add caption"
                        onClick={() =>
                          add("Text", {
                            ...styles.Caption,
                            label: "Caption",
                            x: f.x,
                            w: f.w,
                            h: 30,
                            y: Math.min(H - 30, f.y + f.h + 2),
                            text: "Photo caption",
                            fill: "#ffffff",
                          })
                        }
                      />
                    </section>
                  )}
                  <section>
                    <FormatPanel
                      {...{ f, patch }}
                      edit={() => {
                        if (!source?.locked) {
                          V(false);
                          InlineSet(f.id);
                        }
                      }}
                    />
                    {f.shape && <Drawing {...{ f, patch }} />}
                    <h3>Appearance</h3>
                    <Colour key={f.id} f={f} patch={patch} />
                    {["Photo", "Table", "Box"].includes(f.kind) && (
                      <>
                        <label>
                          Text wrap
                          <select
                            value={
                              f.wrap
                                ? f.wrapMode ||
                                  (f.kind === "Photo" ? "jump" : "none")
                                : "none"
                            }
                            onChange={(e) =>
                              patch({
                                wrap: e.target.value !== "none",
                                wrapMode: e.target.value,
                              })
                            }
                          >
                            <option value="none">None</option>
                            <option value="jump">Jump over object</option>
                            <option value="contour">Photo contour</option>
                            <option value="largest">Use wider side</option>
                            <option value="left">Left side</option>
                            <option value="right">Right side</option>
                          </select>
                        </label>
                        <Field
                          label="Wrap clearance"
                          unit="px"
                          min={0}
                          max={100}
                          value={f.gutter ?? 6}
                          set={(v: number) => patch({ gutter: v })}
                        />
                      </>
                    )}
                    <div className="pair">
                      <label>
                        Text / stroke
                        <input
                          type="color"
                          value={f.ink}
                          onChange={(e) =>
                            patch({
                              ink: e.target.value,
                              processInk: undefined,
                            })
                          }
                        />
                      </label>
                      <label>
                        Fill
                        <input
                          type="color"
                          value={f.fill === "transparent" ? "#ffffff" : f.fill}
                          onChange={(e) =>
                            patch({
                              fill: e.target.value,
                              processFill: undefined,
                            })
                          }
                        />
                      </label>
                      {inputs(["border"], f, patch)}
                      <Btn
                        label="No fill"
                        onClick={() =>
                          patch({ fill: "transparent", processFill: undefined })
                        }
                      />
                    </div>
                  </section>
                </fieldset>
              </>
            )}
          </aside>
        </div>
        <footer>
          <span>
            Page {index + 1} of {doc.pages.length}
          </span>
          <span>{units}</span>
          <span>{doc.columns} columns</span>
          <span className="grow">{status}</span>
          <Btn
            icon={warnings.length ? TriangleAlert : CheckCircle2}
            label={
              "Preflight" +
              (warnings.length ? " · " + warnings.length : " clear")
            }
            onClick={() => M("Preflight")}
          />
        </footer>
      </main>
      <input
        hidden
        type="file"
        ref={picker}
        accept=".jpg,.jpeg,.png,.tif,.tiff"
        onChange={(e) => photo(e.target)}
      />
      <style>
        {`@page{size:${W + (printing ? 48 : 0)}px ${H + (printing ? 48 : 0)}px;margin:0}` +
          (printing
            ? `@media print{.print>div{width:${W + 48}px;height:${H + 48}px;padding:24px;overflow:hidden}.print .output{overflow:visible}}`
            : "")}
      </style>
      <div className="print">
        {doc.pages.map((q, i) =>
          !printPages.length || printPages.includes(i) ? (
            <div key={q.id}>{paper(q, "output")}</div>
          ) : null,
        )}
      </div>
      {modal && (
        <Modal title={modal} close={() => modal !== "Exporting PDF" && close()}>
          {modal === "Table cells" && f && <Cells {...{ f, patch, close }} />}
          {modal === "Soft proof" && (
            <>
              <small>
                {profile} · 110 dpi screen simulation. Review on a calibrated
                display.
              </small>
              <img className="proof4" src={proof} />
            </>
          )}
          {modal === "Edition lab" && (
            <Lab
              {...{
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
              }}
            />
          )}
          {modal === "Publisher" && (
            <Suite
              {...{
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
              }}
            />
          )}
          {modal === "Mayek AI" && mayek && (
            <MayekPanel
              input={mayek}
              {...{ doc, api, change, close }}
              shared={!!team || !!live}
              restore={(d) => switchIssue(id(), false, d)}
              apply={(s) => {
                const { original, start, end } = mayek;
                const next = original.slice(0, start) + s + original.slice(end);
                setMarks(rebase(marks, original, next) || []);
                T(next);
                if (start === 0 && end === original.length)
                  pickFont(fontFor(s, draftFont));
                M("Edit story");
              }}
            />
          )}
          {modal === "Production desk" && (
            <Desk
              {...{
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
              }}
              restore={(d: Issue) => switchIssue(id(), false, d)}
            />
          )}
          <Studio
            restore={(d: Issue) => switchIssue(id(), false, d)}
            {...{
              doc,
              index,
              change,
              select,
              close,
              modal,
              add,
              api,
              panels,
              PanelsSet,
              team,
              connect,
            }}
          />
          {modal === "Find and replace" && (
            <Find {...{ doc, index, change, select }} />
          )}
          <Panels
            key={modal}
            {...{
              modal,
              doc,
              p,
              index,
              change,
              select,
              close,
              installed,
              plates,
            }}
          />
          {modal === "Exporting PDF" && (
            <p>Preparing fonts, pictures and output…</p>
          )}
          {modal === "Edit story" && source && (
            <>
              <div className="row">
                {!streaming && fontSelect(source)}
                {!streaming && source.kind === "Text" && (
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => openMayek(true)}
                  >
                    Mayek AI
                  </button>
                )}
                <span>
                  {
                    Array.from(
                      new Intl.Segmenter(undefined, {
                        granularity: "word",
                      }).segment(draft),
                    ).filter((x) => x.isWordLike).length
                  }{" "}
                  words ·{" "}
                  {Array.from(new Intl.Segmenter("mni").segment(draft)).length}{" "}
                  graphemes
                </span>
              </div>
              {!streaming && source.kind === "Text" && (
                <RunTools
                  {...{ doc, change, draft, refBox, marks }}
                  update={setMarks}
                />
              )}
              {!/shree|ratha/i.test(draftFont) && (
                <div className="row">
                  <small>Convert digits in selection or whole story</small>
                  {["0123456789", "০১২৩৪৫৬৭৮৯", "꯰꯱꯲꯳꯴꯵꯶꯷꯸꯹"].map((digits) => (
                    <button
                      key={digits}
                      style={{
                        fontFamily:
                          '"Noto Serif Bengali","Noto Sans Meetei Mayek",sans-serif',
                      }}
                      onClick={() => {
                        const el = refBox.current!;
                        const [a, b] =
                          el.selectionStart === el.selectionEnd
                            ? [0, draft.length]
                            : [el.selectionStart, el.selectionEnd];
                        T(
                          draft.slice(0, a) +
                            draft
                              .slice(a, b)
                              .replace(
                                /[0-9০-৯꯰-꯹]/g,
                                (c) =>
                                  digits[
                                    "0123456789০১২৩৪৫৬৭৮৯꯰꯱꯲꯳꯴꯵꯶꯷꯸꯹".indexOf(
                                      c,
                                    ) % 10
                                  ],
                              ) +
                            draft.slice(b),
                        );
                        requestAnimationFrame(() => {
                          el.focus();
                          el.setSelectionRange(a, b);
                        });
                      }}
                    >
                      {digits.slice(1, 4)}
                    </button>
                  ))}
                </div>
              )}
              {!streaming && (
                <Writer
                  text={draft}
                  set={(s) => {
                    setMarks(rebase(marks, draft, s) || []);
                    T(s);
                  }}
                  font={source.font}
                  unicode={() => pickFont(fonts[2])}
                  headline={(title) => {
                    const heading = frame(
                      "Text",
                      source.x,
                      Math.max(0, source.y - 70),
                      source.w,
                      68,
                      {
                        ...styles.Headline,
                        font: draftFont,
                        text: title,
                        label: "Headline",
                      },
                    );
                    change({
                      ...doc,
                      pages: doc.pages.map((q) =>
                        q.frames.includes(source)
                          ? {
                              ...q,
                              frames: [
                                ...q.frames.map((a) =>
                                  a === source
                                    ? {
                                        ...a,
                                        text: draft,
                                        font: draftFont,
                                        marks,
                                      }
                                    : a,
                                ),
                                heading,
                              ],
                            }
                          : q,
                      ),
                    });
                    select(
                      doc.pages.findIndex((q) => q.frames.includes(source)),
                      heading.id,
                    );
                  }}
                />
              )}
              {live &&
                team !== "reader" &&
                source.kind === "Text" &&
                !marks.length &&
                draftFont === source.font && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={storySync}
                      onChange={(e) => StorySync(e.target.checked)}
                    />
                    Live story · save plain copy while typing. Changes are
                    shared even if you close.
                  </label>
                )}
              <ProofCopy
                doc={doc}
                draft={draft}
                box={refBox}
                set={(s: string) => {
                  setMarks(rebase(marks, draft, s) || []);
                  T(s);
                }}
              />
              <FitReport {...{ doc, source, draft, draftFont, marks }} />
              <textarea
                ref={refBox}
                lang={lang(source)}
                autoFocus
                style={{
                  ...typography({ ...source, font: draftFont }),
                  fontSize: 20,
                  lineHeight: 1.6,
                  textAlign: "left",
                  letterSpacing: 0,
                }}
                value={draft}
                onChange={(e) => {
                  setMarks(rebase(marks, draft, e.target.value) || []);
                  T(e.target.value);
                }}
              />
              <small>
                Paste plain text from Word. Use the original SHREE font for
                legacy text. Automatic fields:{" "}
                {"{{date}}  {{edition}}  {{page}}"}
              </small>
              <Btn
                label="Apply text"
                className="primary"
                onClick={() => {
                  patch({ text: draft, font: draftFont, marks }, source);
                  close();
                }}
              />
            </>
          )}
          {modal === "File" && (
            <>
              <Btn
                label="Save a copy as…"
                onClick={() => {
                  close();
                  save(true);
                }}
              />
              <Btn
                label="Recover last autosave"
                onClick={() => load("recover")}
              />
              <Btn label="Open example issue" onClick={() => load("sample")} />
            </>
          )}
          {modal === "Add page" && (
            <>
              {["Front", "Image masthead", "Inside", "Blank"].map((t) => (
                <Btn
                  key={t}
                  icon={FileText}
                  label={t + " page"}
                  onClick={() => addPage(template(t, doc))}
                />
              ))}
              {Object.keys(localStorage)
                .filter((k) => k.startsWith("template:"))
                .map((k) => (
                  <div key={k} className="row">
                    <Btn
                      icon={BookOpen}
                      label={k.slice(9)}
                      onClick={() => {
                        const v = JSON.parse(localStorage[k]);
                        const pages = [...doc.pages];
                        pages.splice(
                          index + 1,
                          0,
                          copyPage(resize(v, W, H).pages[0]),
                        );
                        change({
                          ...doc,
                          pages,
                          assets: { ...doc.assets, ...v.assets },
                        });
                        select(index + 1);
                      }}
                    />
                    <Btn
                      icon={Trash2}
                      tip="Remove template"
                      onClick={() => {
                        if (confirm("Delete template?")) {
                          localStorage.removeItem(k);
                          close();
                        }
                      }}
                    />
                  </div>
                ))}
            </>
          )}
          {["Save template", "Save style"].includes(modal) && (
            <>
              <input
                placeholder="Name"
                value={name}
                onChange={(e) => A(e.target.value)}
              />
              <Btn
                label="Save"
                disabled={!name.trim()}
                onClick={() => {
                  if (modal === "Save template") {
                    try {
                      localStorage["template:" + name] = serialize({
                        ...doc,
                        pages: [p],
                      });
                    } catch {
                      return alert(
                        "Template too large. Save a project copy instead.",
                      );
                    }
                  } else if (f) {
                    const s = Object.fromEntries(
                      Object.keys(base).map((k) => [k, (f as any)[k]]),
                    ) as typeof base;
                    change({ ...doc, styles: { ...doc.styles, [name]: s } });
                  }
                  close();
                }}
              />
            </>
          )}
          {["Export PDF", "Preflight"].includes(modal) && (
            <>
              <p>
                {units} · {doc.pages.length} pages · {warnings.length} warnings
              </p>
              <div className="probox">
                <div className="pair">
                  <Field
                    label="Minimum photo DPI"
                    value={doc.minimumDpi ?? 250}
                    min={72}
                    max={1200}
                    set={(v: number) => change({ ...doc, minimumDpi: v })}
                  />
                  <Field
                    label="Ink preview limit"
                    unit="%"
                    value={doc.inkLimit ?? 240}
                    min={100}
                    max={400}
                    set={(v: number) => change({ ...doc, inkLimit: v })}
                  />
                </div>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={!!doc.strict}
                    onChange={(e) =>
                      change({ ...doc, strict: e.target.checked })
                    }
                  />
                  Block export for pages with warnings
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={!!doc.blackNeutrals}
                    onChange={(e) =>
                      change({ ...doc, blackNeutrals: e.target.checked })
                    }
                  />
                  Use K only for near-black text and rules in press output
                </label>
                <small>
                  Ink preview is a separate visual check. Set its limit to your
                  printer’s specification.
                </small>
              </div>
              <div className="issues">
                {warnings.map(({ page, id, msg }, i) => (
                  <Btn
                    key={i}
                    icon={TriangleAlert}
                    label={"Page " + (page + 1) + " · " + msg}
                    onClick={() => {
                      select(page, id);
                      V(false);
                      L(false);
                      Z(0);
                    }}
                  />
                ))}
              </div>
              {warnings.length > 0 && (
                <small>
                  Click a warning to inspect it. Overflow text and missing
                  photos will be omitted. Unavailable fonts may change the
                  printed text.
                </small>
              )}
              {modal === "Export PDF" && (
                <>
                  <label>
                    Output
                    <select
                      aria-label="PDF standard"
                      value={mode}
                      onChange={(e) => setMode(e.target.value)}
                    >
                      <option value="x1">
                        Press PDF · CMYK · PDF/X-1a:2001
                      </option>
                      <option value="x4">Press PDF · CMYK · PDF/X-4</option>
                      <option value="rgb">Standard PDF · RGB</option>
                      <option value="press">
                        Press PDF · CMYK · PDF/X-3:2002
                      </option>
                    </select>
                  </label>
                  <div className="probox">
                    <label>
                      Bleed
                      <select
                        aria-label="Bleed"
                        value={pressOptions.bleed}
                        onChange={(e) =>
                          change({
                            ...doc,
                            pressOptions: {
                              ...pressOptions,
                              bleed: +e.target.value,
                            },
                          })
                        }
                      >
                        {[0, 2, 3, 4, 5, 6].map((v) => (
                          <option key={v} value={v}>
                            {v} mm
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={pressOptions.marks}
                        onChange={(e) =>
                          change({
                            ...doc,
                            pressOptions: {
                              ...pressOptions,
                              marks: e.target.checked,
                            },
                          })
                        }
                      />
                      Crop marks
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={pressOptions.book}
                        onChange={(e) =>
                          change({
                            ...doc,
                            pressOptions: {
                              ...pressOptions,
                              book: e.target.checked,
                            },
                          })
                        }
                      />
                      Booklet imposition · two-up
                    </label>
                    {pressOptions.book && (
                      <label>
                        Pages per section
                        <select
                          aria-label="Section size"
                          value={pressOptions.signature || 0}
                          onChange={(e) =>
                            change({
                              ...doc,
                              pressOptions: {
                                ...pressOptions,
                                signature: +e.target.value,
                              },
                            })
                          }
                        >
                          {[0, 4, 8, 12, 16, 24, 32].map((n) => (
                            <option key={n} value={n}>
                              {n || "One section"}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <small>
                      Edge photos, boxes and rules extend into bleed. Imposition
                      pairs outer and inner pages, adds blanks to a multiple of
                      four and uses a shared fold. Plate preview shows the
                      single trimmed page.
                    </small>
                  </div>
                  {(mode === "press" || mode === "x4" || mode === "x1") && (
                    <div className="probox">
                      <strong>Output · {profile}</strong>
                      <div className="row">
                        <small>Input · {rgbName}</small>
                        <button
                          onClick={async () => {
                            try {
                              RGB(await api.rgbProfile(false));
                            } catch (e) {
                              alert(e);
                            }
                          }}
                        >
                          Assign RGB
                        </button>
                        <button
                          onClick={async () => RGB(await api.rgbProfile(true))}
                        >
                          Clear RGB
                        </button>
                      </div>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={doc.bpc !== false}
                          onChange={(e) =>
                            change({ ...doc, bpc: e.target.checked })
                          }
                        />
                        Black point compensation
                      </label>
                      <button onClick={() => exportPDF(true, "soft")}>
                        Simulate press colour
                      </button>
                      <label>
                        Image rendering intent
                        <select
                          value={doc.intent ?? 1}
                          onChange={(e) =>
                            change({ ...doc, intent: +e.target.value })
                          }
                        >
                          {[
                            "Perceptual",
                            "Relative colorimetric",
                            "Saturation",
                            "Absolute colorimetric",
                          ].map((s, i) => (
                            <option value={i} key={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </label>
                      <small>
                        Press output converts rendered RGB images through the
                        selected CMYK profile. Plate preview covers process inks
                        only.
                      </small>
                      <small>
                        Requires Ghostscript 10 x64. Choose the actual press
                        profile for newsprint. Check separations before
                        printing.
                      </small>
                      <div className="row">
                        <Btn
                          label="Select ICC"
                          onClick={async () =>
                            setProfile(await api.profile(false))
                          }
                        />
                        <Btn
                          label="Reset"
                          onClick={async () =>
                            setProfile(await api.profile(true))
                          }
                        />
                        <Btn
                          label="Preview plates"
                          onClick={() => exportPDF(true, "plates")}
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
              {modal === "Export PDF" && (
                <div className="probox">
                  <div className="row">
                    <input
                      aria-label="Page range"
                      placeholder="Pages, e.g. 1, 3-5"
                      value={range}
                      onChange={(e) => setRange(e.target.value)}
                    />
                    <Btn
                      label="Export range"
                      disabled={!selectedPages.length || blocked(selectedPages)}
                      onClick={() => exportPDF(false, mode, selectedPages)}
                    />
                  </div>
                  {range && (
                    <small>
                      {selectedPages.length
                        ? "Issue order · " +
                          selectedPages.map((i) => i + 1).join(", ")
                        : "Enter valid page numbers or ascending ranges."}
                    </small>
                  )}
                </div>
              )}
              {modal === "Export PDF" && (
                <div className="row">
                  <Btn
                    label="Current page"
                    disabled={blocked([index])}
                    onClick={() => exportPDF(true)}
                  />
                  <Btn
                    icon={Download}
                    className="primary"
                    label="Export all pages"
                    disabled={!!doc.strict && warnings.length > 0}
                    onClick={() => exportPDF(false)}
                  />
                </div>
              )}
            </>
          )}
          {modal === "Quick guide" && (
            <>
              <p>
                Click New for a clean two-page issue. Set the date and edition
                in Properties. Click the gray canvas to return to issue
                settings.
              </p>
              <p>
                Double-click text to type or paste. Choose a matching installed
                font for SHREE text. Use Layers to select small or covered
                frames. Drag handles to resize. Arrow keys nudge, Shift moves
                faster.
              </p>
              <p>
                Double-click a photo frame to place your own artwork. Empty
                frames are omitted from print.
              </p>
              <p>
                Ctrl+S saves, Ctrl+Shift+S saves as, Ctrl+D duplicates, Ctrl+G
                toggles guides, Ctrl+P opens export. Check preflight before
                printing.
              </p>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
