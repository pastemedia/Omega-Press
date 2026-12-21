import { composeRun } from "./language";
import { Issue, Frame, Mark, Format, fonts, styles } from "./model";
export const paras: Record<string, Format> = {
  Lead: { ...styles.Body, bold: true, size: 14, after: 5 },
  Indented: { indent: 14, after: 2 },
  Quotation: { italic: true, indent: 15, after: 6, align: "left" },
  "Manipuri Bengali": { font: fonts[2], leading: 1.5, tracking: 0 },
  "Meetei Mayek": { font: fonts[3], leading: 1.45, tracking: 0 },
};
export const chars: Record<string, Format> = {
  Strong: { bold: true },
  Emphasis: { italic: true },
  Underline: { underline: true },
  Accent: { bold: true, ink: "#a02930" },
};
export function setRun(marks: Mark[], m: Mark) {
  const result = marks.flatMap((a) => {
    if (m.type !== a.type || a.end <= m.start || a.start >= m.end) return [a];
    return [
      ...(a.start < m.start ? [{ ...a, end: m.start }] : []),
      ...(a.end > m.end ? [{ ...a, start: m.end }] : []),
    ];
  });
  if (m.name && m.end > m.start) result.push(m);
  return result;
}
export function rebase(marks: Mark[] | undefined, old: string, text: string) {
  if (!marks?.length || old === text) return marks;
  let start = 0,
    tail = 0;
  while (start < old.length && old[start] === text[start]) start++;
  while (
    tail < Math.min(old.length, text.length) - start &&
    old[old.length - tail - 1] === text[text.length - tail - 1]
  )
    tail++;
  const end = old.length - tail,
    shift = text.length - old.length;
  return marks
    .map((m) => ({
      ...m,
      start: m.start >= end ? m.start + shift : Math.min(m.start, start),
      end:
        m.end <= start
          ? m.end
          : m.end >= end
            ? m.end + shift
            : text.length - tail,
    }))
    .filter((m) => m.end > m.start);
}
export function selected(
  text: string,
  start: number,
  end: number,
  type: Mark["type"],
) {
  if (type === "paragraph") {
    start = start ? text.lastIndexOf("\n", start - 1) + 1 : 0;
    end = text.indexOf("\n", Math.max(start, end - 1));
    if (end < 0) end = text.length;
  } else if (start < end) {
    for (const s of new Intl.Segmenter("mni", {
      granularity: "grapheme",
    }).segment(text)) {
      if (s.index > end) break;
      const next = s.index + s.segment.length;
      if (s.index < start && next > start) start = s.index;
      if (s.index < end && next > end) end = next;
    }
  }
  return { start, end };
}
export function lang(f: Frame) {
  return f.script === "auto" || !f.script ? "" : f.script;
}
function paint(el: HTMLElement, s: Format, first: boolean, last: boolean) {
  if (s.font)
    el.style.fontFamily =
      '"' +
      s.font.replace(/["\\]/g, "") +
      '","Noto Serif Bengali","Noto Sans Meetei Mayek",serif';
  if (s.size) el.style.fontSize = s.size + "pt";
  if (s.bold !== undefined) el.style.fontWeight = s.bold ? "700" : "400";
  if (s.italic !== undefined)
    el.style.fontStyle = s.italic ? "italic" : "normal";
  if (s.underline) el.style.textDecoration = "underline";
  if (s.ink) el.style.color = s.ink;
  if (s.tracking !== undefined) el.style.letterSpacing = s.tracking + "px";
  if (s.leading) el.style.lineHeight = String(s.leading);
  if (s.align) el.style.textAlign = s.align;
  if (first && s.indent) el.style.textIndent = s.indent + "pt";
  if (last && s.after) el.style.paddingBottom = s.after + "pt";
}
// The measuring probe and displayed columns share this renderer. Story text is inserted only as text nodes.
export function decorate(
  el: HTMLElement,
  text: string,
  offset: number,
  root: Frame,
  doc: Issue,
) {
  el.replaceChildren();
  const marks = root.marks || [];
  let pos = offset;
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    if (i === lines.length - 1 && !line) return;
    const row = document.createElement("div");
    const end = pos + line.length;
    const active = marks.filter((m) => m.end > pos && m.start < end);
    const p = active.find((m) => m.type === "paragraph");
    if (p)
      paint(
        row,
        doc.paragraphs?.[p.name] || paras[p.name] || {},
        pos === 0 || root.text[pos - 1] === "\n",
        end === root.text.length || root.text[end] === "\n",
      );
    let cursor = pos;
    for (const m of active
      .filter((m) => m.type === "character")
      .sort((a, b) => a.start - b.start)) {
      const left = Math.max(cursor, m.start),
        right = Math.min(end, m.end);
      if (right <= left) continue;
      row.append(composeRun(line.slice(cursor - pos, left - pos), root, doc));
      const span = document.createElement("span");
      span.textContent = composeRun(
        line.slice(left - pos, right - pos),
        root,
        doc,
      );
      paint(
        span,
        doc.characters?.[m.name] || chars[m.name] || {},
        false,
        false,
      );
      row.append(span);
      cursor = right;
    }
    row.append(
      composeRun(line.slice(cursor - pos), root, doc) ||
        (!line ? "\u200b" : ""),
    );
    el.append(row);
    pos = end + 1;
  });
}
