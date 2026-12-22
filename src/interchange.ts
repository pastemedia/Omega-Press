import { zipSync, unzipSync, strFromU8, strToU8 } from "fflate";
import { Issue, Frame, frame, id, Page } from "./model";
const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const ns =
  'xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="8.0"';
const ident = (n: number) => "u" + n.toString(16);
export function idml(doc: Issue) {
  const files: Record<string, Uint8Array> = {
    mimetype: strToU8("application/vnd.adobe.indesign-idml-package"),
  };
  const write = (file: string, s: string) => {
    files[file] = strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s,
    );
  };
  write(
    "META-INF/container.xml",
    '<container><rootfiles><rootfile full-path="designmap.xml" media-type="text/xml"/></rootfiles></container>',
  );
  const w = (doc.width || 1440) * 0.75,
    h = (doc.height || 1920) * 0.75,
    all = doc.pages.flatMap((p) => p.frames);
  let n = 256,
    refs = "",
    spreads = "",
    colors = "";
  const palette = new Map<string, string>();
  function color(hex: string) {
    if (!/^#[\da-f]{6}$/i.test(hex)) return "Swatch/None";
    if (!palette.has(hex)) {
      const k = "Color/Folio" + hex.slice(1);
      colors +=
        '<Color Self="' +
        k +
        '" Name="' +
        k.slice(6) +
        '" Model="Process" Space="RGB" ColorValue="' +
        [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ") +
        '"/>';
      palette.set(hex, k);
    }
    return palette.get(hex)!;
  }
  const keys = new Map(all.map((a) => [a.id, ident(n++)])),
    prev = new Map(all.filter((a) => a.next).map((a) => [a.next, a.id])),
    stories = new Map<string, string>();
  for (const a of all) {
    if (!["Text", "Table"].includes(a.kind) || prev.has(a.id)) continue;
    const key = ident(n++),
      file = "Stories/Story_" + key + ".xml";
    let current: Frame | undefined = a;
    while (current && !stories.has(current.id)) {
      const next: string = current.next;
      stories.set(current.id, key);
      current = all.find((f) => f.id === next);
    }
    const style = a.bold
        ? a.italic
          ? "Bold Italic"
          : "Bold"
        : a.italic
          ? "Italic"
          : "Regular",
      font = esc(a.font),
      align = (
        {
          left: "LeftAlign",
          center: "CenterAlign",
          right: "RightAlign",
          justify: "LeftJustified",
        } as any
      )[a.align];
    write(
      file,
      `<idPkg:Story ${ns}><Story Self="${key}"><ParagraphStyleRange AppliedParagraphStyle="ParagraphStyle/$ID/[No paragraph style]" Justification="${align}"><CharacterStyleRange AppliedCharacterStyle="CharacterStyle/$ID/[No character style]" PointSize="${a.size}" Tracking="${Math.round((a.tracking * 750) / a.size)}" Leading="${a.size * a.leading}" FontStyle="${style}" FillColor="${color(a.ink)}"><Properties><AppliedFont type="string">${font}</AppliedFont></Properties>${a.text
        .split("\n")
        .map((s) => "<Content>" + esc(s) + "</Content>")
        .join(
          "<Br/>",
        )}</CharacterStyleRange></ParagraphStyleRange></Story></idPkg:Story>`,
    );
    refs += '<idPkg:Story src="' + file + '"/>';
  }
  doc.pages.forEach((q, i) => {
    const key = ident(n++),
      file = "Spreads/Spread_" + key + ".xml";
    let elements = "";
    for (const a of q.frames) {
      const story = stories.get(a.id),
        tag = story
          ? "TextFrame"
          : a.shape === "Ellipse"
            ? "Oval"
            : "Rectangle";
      const width = a.w * 0.75,
        height = a.h * 0.75,
        angle = ((a.rotation || 0) * Math.PI) / 180,
        c = Math.cos(angle),
        s = Math.sin(angle);
      const transform = [
        c,
        s,
        -s,
        c,
        a.x * 0.75 + (width * (1 - c)) / 2 + (height * s) / 2,
        a.y * 0.75 - h / 2 + (height * (1 - c)) / 2 - (width * s) / 2,
      ].join(" ");
      const nodes = [
        [0, 0],
        [0, height],
        [width, height],
        [width, 0],
      ]
        .map(([x, y]) => {
          const p = x + " " + y;
          return `<PathPointType Anchor="${p}" LeftDirection="${p}" RightDirection="${p}"/>`;
        })
        .join("");
      let contents = "";
      if (story)
        contents =
          '<TextFramePreference TextColumnCount="' +
          a.cols +
          '" TextColumnGutter="' +
          doc.gap * 0.75 +
          '"/>';
      const data = doc.assets[a.photo];
      if (a.kind === "Photo" && data) {
        const scale =
          (a.fit === "cover" ? Math.max : Math.min)(
            width / a.iw,
            height / a.ih,
          ) * a.crop;
        const x = ((width - a.iw * scale) * a.px) / 100,
          y = ((height - a.ih * scale) * a.py) / 100;
        contents = `<Image Self="${ident(n++)}" ItemTransform="${scale} 0 0 ${scale} ${x} ${y}" ImageTypeName="$ID/${data.startsWith("data:image/png") ? "PNG" : "JPEG"}"><Properties><GraphicBounds Left="0" Top="0" Right="${a.iw}" Bottom="${a.ih}"/><Contents><![CDATA[${data.split(",")[1]}]]></Contents></Properties></Image>`;
      }
      const links = story
        ? ` ParentStory="${story}" PreviousTextFrame="${keys.get(prev.get(a.id) || "") || "n"}" NextTextFrame="${keys.get(a.next) || "n"}"`
        : "";
      elements += `<${tag} Self="${keys.get(a.id)}"${links} Name="${esc(a.label)}" ContentType="${story ? "TextType" : a.kind === "Photo" ? "GraphicType" : "Unassigned"}" ItemLayer="u1" FillColor="${color(a.fill)}" StrokeColor="${color(a.ink)}" StrokeWeight="${a.border * 0.75}" ItemTransform="${transform}"><Properties><PathGeometry><GeometryPathType PathOpen="false"><PathPointArray>${nodes}</PathPointArray></GeometryPathType></PathGeometry></Properties>${contents}</${tag}>`;
    }
    write(
      file,
      `<idPkg:Spread ${ns}><Spread Self="${key}" PageCount="1"><Page Self="${ident(n++)}" Name="${i + 1}" GeometricBounds="0 0 ${h} ${w}" ItemTransform="1 0 0 1 0 ${-h / 2}" AppliedMaster="n"/>${elements}</Spread></idPkg:Spread>`,
    );
    spreads += '<idPkg:Spread src="' + file + '"/>';
  });
  write(
    "Resources/Graphic.xml",
    `<idPkg:Graphic ${ns}>${colors}</idPkg:Graphic>`,
  );
  write(
    "Resources/Preferences.xml",
    `<idPkg:Preferences ${ns}><DocumentPreference PageWidth="${w}" PageHeight="${h}" FacingPages="false"/></idPkg:Preferences>`,
  );
  write(
    "designmap.xml",
    `<Document ${ns} Self="d" StoryList="${[...new Set(stories.values())].join(" ")}"><idPkg:Graphic src="Resources/Graphic.xml"/><idPkg:Preferences src="Resources/Preferences.xml"/><Layer Self="u1" Name="Layout"/>${spreads}${refs}</Document>`,
  );
  return zipSync(files, { level: 0 });
}
const nums = (s: string | null) => (s || "").trim().split(/\s+/).map(Number);
const tr = (el: Element) =>
  nums(el.getAttribute("ItemTransform") || "1 0 0 1 0 0");
export function readIDML(input: Uint8Array, d: Issue) {
  let bytes = 0;
  const entries = unzipSync(input, {
    filter: (f) => {
      if (
        !/^(designmap|Resources\/Graphic|Stories\/[^/]+|Spreads\/[^/]+)\.xml$/i.test(
          f.name,
        )
      )
        return false;
      bytes += f.originalSize;
      if (bytes > 96e6) throw Error("IDML XML exceeds 96 MB");
      return true;
    },
  });
  const parse = (file: string) => {
    const xml = strFromU8(entries[file]);
    if (/<!DOCTYPE/i.test(xml)) throw Error("Unsupported XML");
    const tree = new DOMParser().parseFromString(xml, "application/xml");
    if (tree.querySelector("parsererror"))
      throw Error("Invalid XML in " + file);
    return tree;
  };
  const stories = new Map<string, Partial<Frame>>(),
    palette = new Map<string, string>(),
    assets = { ...d.assets };
  for (const file of Object.keys(entries)) {
    if (file.startsWith("Resources/"))
      for (const c of parse(file).querySelectorAll("Color")) {
        const v = nums(c.getAttribute("ColorValue"));
        if (v.length !== 3 || c.getAttribute("Space") !== "RGB") continue;
        palette.set(
          c.getAttribute("Self") || "",
          "#" +
            v.map((n) => Math.round(n).toString(16).padStart(2, "0")).join(""),
        );
      }
    if (!file.startsWith("Stories/")) continue;
    const story = parse(file).querySelector("Story[Self]");
    if (!story) continue;
    const ch = story.querySelector("CharacterStyleRange"),
      style: Partial<Frame> = {
        text: Array.from(story.querySelectorAll("Content,Br"))
          .map((t) => (t.nodeName === "Br" ? "\n" : t.textContent))
          .join(""),
        bold: /bold/i.test(ch?.getAttribute("FontStyle") || ""),
        italic: /italic|oblique/i.test(ch?.getAttribute("FontStyle") || ""),
        tracking: Math.max(
          -10,
          Math.min(
            30,
            (Number(ch?.getAttribute("Tracking")) *
              (Number(ch?.getAttribute("PointSize")) || 12)) /
              750 || 0,
          ),
        ),
        ...(Number(ch?.getAttribute("Leading")) > 0
          ? {
              leading: Math.max(
                0.5,
                Math.min(
                  5,
                  Number(ch?.getAttribute("Leading")) /
                    (Number(ch?.getAttribute("PointSize")) || 12),
                ),
              ),
            }
          : {}),
        size: Number(ch?.getAttribute("PointSize")) || 12,
        align:
          (
            {
              LeftAlign: "left",
              CenterAlign: "center",
              RightAlign: "right",
            } as any
          )[
            story
              .querySelector("ParagraphStyleRange")
              ?.getAttribute("Justification") || ""
          ] || "justify",
      };
    const font = ch?.querySelector("AppliedFont")?.textContent;
    if (font) style.font = font;
    style.ink = palette.get(ch?.getAttribute("FillColor") || "") || "#151921";
    stories.set(story.getAttribute("Self")!, style);
  }
  const pages: Page[] = [],
    ids = new Map<string, string>(),
    links = new Map<Frame, string>();
  const ordered = entries["designmap.xml"]
    ? Array.from(parse("designmap.xml").querySelectorAll("[src]"))
        .map((x) => x.getAttribute("src")!)
        .filter((x) => x.startsWith("Spreads/") && entries[x])
    : [];
  const width = d.width || 1440,
    height = d.height || 1920;
  for (const file of ordered.length
    ? ordered
    : Object.keys(entries).filter((k) => k.startsWith("Spreads/"))) {
    const spread = parse(file);
    const targets = Array.from(
      spread.querySelectorAll("Page[GeometricBounds]"),
    ).map((el) => {
      const [t, l, b, r] = nums(el.getAttribute("GeometricBounds")),
        m = tr(el);
      const p: Page = {
        id: id(),
        label: "Imported " + (el.getAttribute("Name") || ""),
        frames: [],
      };
      pages.push(p);
      return { p, x: l + m[4], y: t + m[5], w: r - l, h: b - t };
    });
    for (const el of spread.querySelectorAll(
      "TextFrame[Self],Rectangle[Self],Oval[Self],Polygon[Self]",
    )) {
      const points = Array.from(el.querySelectorAll("PathPointType")).map((t) =>
        nums(t.getAttribute("Anchor")),
      );
      if (!points.length || !targets.length) continue;
      const [a, b, c, e, dx, dy] = tr(el),
        xs = points.map((p) => p[0]),
        ys = points.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
        cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const midX = cx * a + cy * c + dx,
        midY = cx * b + cy * e + dy;
      const target =
        targets.find((o) => midX >= o.x && midX <= o.x + o.w) || targets[0];
      const kx = width / target.w,
        ky = height / target.h;
      const w = (Math.max(...xs) - Math.min(...xs)) * Math.hypot(a, b) * kx,
        h = (Math.max(...ys) - Math.min(...ys)) * Math.hypot(c, e) * ky;
      if (![w, h, midX, midY].every(Number.isFinite) || w <= 0 || h <= 0)
        continue;
      const parent = el.getAttribute("ParentStory"),
        image = el.querySelector("Image");
      const kind = parent
        ? "Text"
        : image || el.getAttribute("ContentType") === "GraphicType"
          ? "Photo"
          : el.nodeName === "Oval"
            ? "Drawing"
            : "Box";
      const story = parent && stories.get(parent);
      const f = frame(
        kind,
        (midX - target.x) * kx - w / 2,
        (midY - target.y) * ky - h / 2,
        w,
        h,
        {
          label: el.getAttribute("Name") || kind,
          rotation: (Math.atan2(b, a) * 180) / Math.PI,
          shape: kind === "Drawing" ? "Ellipse" : undefined,
          border: Number(el.getAttribute("StrokeWeight")) / 0.75 || 0,
          fill:
            palette.get(el.getAttribute("FillColor") || "") || "transparent",
          ink: palette.get(el.getAttribute("StrokeColor") || "") || "#151921",
          cols: Math.max(
            1,
            Math.min(
              20,
              Math.floor(
                Number(
                  el
                    .querySelector("TextFramePreference")
                    ?.getAttribute("TextColumnCount"),
                ) || 1,
              ),
            ),
          ),
          ...(story || {}),
        },
      );
      if (parent && story) stories.set(parent, { ...story, text: "" });
      if (
        parent &&
        el.getAttribute("PreviousTextFrame") &&
        el.getAttribute("PreviousTextFrame") !== "n" &&
        story
      ) {
        stories.set(parent, story);
        f.text = "";
      }
      if (image) {
        const content =
          image.querySelector("Contents")?.textContent?.replace(/\s/g, "") ||
          "";
        const mime = content.startsWith("iVBOR")
          ? "png"
          : content.startsWith("/9j/")
            ? "jpeg"
            : null;
        if (mime && /^[A-Za-z0-9+/=]+$/.test(content)) {
          f.photo = id();
          assets[f.photo] = "data:image/" + mime + ";base64," + content;
          const bounds = image.querySelector("GraphicBounds");
          f.iw = Number(bounds?.getAttribute("Right")) || w;
          f.ih = Number(bounds?.getAttribute("Bottom")) || h;
        }
      }
      ids.set(el.getAttribute("Self")!, f.id);
      if (parent) links.set(f, el.getAttribute("NextTextFrame") || "");
      target.p.frames.push(f);
    }
  }
  for (const [f, next] of links) f.next = ids.get(next) || "";
  for (const v of stories.values())
    if (v.text)
      pages.push({
        id: id(),
        label: "Unplaced story",
        frames: [
          frame(
            "Text",
            d.margin,
            d.margin,
            width - 2 * d.margin,
            height - 2 * d.margin,
            v,
          ),
        ],
      });
  if (!pages.length) throw Error("No importable IDML pages or stories");
  return { ...d, pages: [...d.pages, ...pages], assets };
}
