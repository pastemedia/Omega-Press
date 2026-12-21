const fs = require("fs"),
  os = require("os"),
  path = require("path"),
  { execFile } = require("child_process"),
  run = require("util").promisify(execFile);
const {
  PDFDocument,
  PDFName,
  PDFString,
  PDFRawStream,
  decodePDFRawStream,
  PDFArray,
} = require("pdf-lib");
function ghostscript() {
  if (process.platform !== "win32") return "/usr/bin/gs";
  const base = path.join(process.env.ProgramFiles, "gs");
  if (fs.existsSync(base))
    for (const sub of fs
      .readdirSync(base)
      .filter((s) => /^gs10\./.test(s))
      .sort((a, b) => b.localeCompare(a, "en", { numeric: true }))) {
      const exe = path.join(base, sub, "bin", "gswin64c.exe");
      if (fs.existsSync(exe)) return exe;
    }
  throw Error(
    "Install 64-bit Ghostscript 10 under Program Files / gs to use press output.",
  );
}
const { impose } = require("./sheets.cjs");
async function black(bytes, inks = {}) {
  const pdf = await PDFDocument.load(bytes);
  const used = new Set(),
    names = new Map(),
    photos = new Map();
  for (const [key, entry] of Object.entries(inks)) {
    if (!entry.image) continue;
    if (!entry.image.startsWith("data:image/jpeg;base64,"))
      throw Error("Direct CMYK requires JPEG");
    const bytes = Buffer.from(entry.image.split(",")[1], "base64");
    const jpg = await pdf.embedJpg(new Uint8Array(bytes));
    await jpg.embed();
    if (
      String(
        pdf.context.lookup(jpg.ref).dict.lookup(PDFName.of("ColorSpace")),
      ) !== "/DeviceCMYK" ||
      !bytes.subarray(0, 65536).includes(Buffer.from("Adobe"))
    )
      throw Error(
        "Direct CMYK requires a four-channel Adobe JPEG. Disable Keep CMYK JPEG channels for RGB files.",
      );
    if (entry.gain) {
      if (
        !Array.isArray(entry.gain) ||
        entry.gain.length !== 4 ||
        entry.gain.some((n) => !Number.isFinite(n) || n < 0 || n > 100)
      )
        throw Error("Invalid CMYK ink scale");
      // Adobe CMYK JPEGs use inverted samples. Keep the compressed stream intact.
      pdf.context
        .lookup(jpg.ref)
        .dict.set(
          PDFName.of("Decode"),
          pdf.context.obj(entry.gain.flatMap((n) => [n / 100, 0])),
        );
    }
    photos.set(key, jpg);
  }
  for (const page of pdf.getPages()) {
    const resources = page.node.Resources();
    function register(group, name, value) {
      const k = PDFName.of(group);
      if (!resources.has(k)) resources.set(k, pdf.context.obj({}));
      resources.lookup(k).set(PDFName.of(name), pdf.context.obj(value));
    }
    const contents = page.node.Contents();
    for (const obj of contents instanceof PDFArray
      ? contents.asArray()
      : [contents]) {
      const s = pdf.context.lookup(obj);
      if (!(s instanceof PDFRawStream))
        throw Error("Could not prepare the print stream");
      const raw = Buffer.from(decodePDFRawStream(s).decode()).toString(
        "latin1",
      );

      const ink = raw
        .replace(
          /(^|\s)([.\d]+) ([.\d]+) ([.\d]+) rg\b([\s\S]{0,100}?)\s(-?[.\d]+) (-?[.\d]+) ([.\d]+) ([.\d]+) re\s+f\b/g,
          (line, gap, r, g, b, ops, x, y, w, h) => {
            const key = [r, g, b].map((x) => Math.round(+x * 255)).join(",");
            const jpg = photos.get(key);
            if (!jpg) return line;
            const name = "Cm" + key.replaceAll(",", "x");
            page.node.setXObject(PDFName.of(name), jpg.ref);
            const m = inks[key],
              scale =
                (m.fit === "contain" ? Math.min : Math.max)(
                  w / jpg.width,
                  h / jpg.height,
                ) * m.crop;
            const width = jpg.width * scale,
              height = jpg.height * scale;
            const left = +x + ((w - width) * m.px) / 100,
              bottom = +y + ((h - height) * m.py) / 100 + height;
            if (![width, height, left, bottom].every(Number.isFinite))
              throw Error("Invalid picture bounds");
            used.add(key);
            return (
              gap +
              ops +
              " q " +
              [x, y, w, h].join(" ") +
              " re W n " +
              [width, 0, 0, -height, left, bottom]
                .map((v) => v.toFixed(5))
                .join(" ") +
              " cm /" +
              name +
              " Do Q"
            );
          },
        )
        .replace(
          /(^|\s)([.\d]+) ([.\d]+) ([.\d]+) (rg|RG)\b/g,
          (line, gap, r, g, b, op) => {
            const key = [r, g, b].map((x) => Math.round(+x * 255)).join(",");
            const entry = inks[key],
              channels = entry?.channels || entry;
            if (
              !Array.isArray(channels) ||
              channels.length !== 4 ||
              channels.some((x) => !Number.isFinite(x) || x < 0 || x > 100)
            )
              return line;

            if (entry.spot || entry.overprint) {
              used.add(key);
              const name = "Folio" + key.replaceAll(",", "x");
              const isFill = op === "rg";
              let state = "";
              if (entry.overprint) {
                register("ExtGState", "OP" + name, {
                  Type: "ExtGState",
                  OP: true,
                  op: true,
                  OPM: 1,
                });
                state = "/OP" + name + " gs ";
              }
              if (entry.spot) {
                if (
                  !/^[a-zA-Z0-9 _-]{1,40}$/.test(entry.spot) ||
                  /^(None|All|Cyan|Magenta|Yellow|Black)$/i.test(entry.spot)
                )
                  throw Error("Choose a unique spot ink name");
                if (
                  names.has(entry.spot) &&
                  names.get(entry.spot) !== channels.join()
                )
                  throw Error("Use one alternate colour per spot ink");
                names.set(entry.spot, channels.join());
                register("ColorSpace", name, [
                  "Separation",
                  PDFName.of(entry.spot),
                  "DeviceCMYK",
                  {
                    FunctionType: 2,
                    Domain: [0, 1],
                    C0: [0, 0, 0, 0],
                    C1: channels.map((x) => x / 100),
                    N: 1,
                  },
                ]);
                return (
                  gap +
                  state +
                  "/" +
                  name +
                  (isFill ? " cs 1 scn" : " CS 1 SCN")
                );
              }
              return (
                gap +
                state +
                channels.map((x) => x / 100).join(" ") +
                (isFill ? " k" : " K")
              );
            }
            return (
              gap +
              channels.map((x) => x / 100).join(" ") +
              (op === "rg" ? " k" : " K")
            );
          },
        )
        .replace(/(^|\s)0 0 0 rg\b/g, "$10 0 0 1 k")
        .replace(/(^|\s)0 0 0 RG\b/g, "$10 0 0 1 K");
      const replacement = pdf.context.flateStream(Buffer.from(ink, "latin1"));
      if (obj === contents)
        page.node.set(
          PDFName.of("Contents"),
          pdf.context.register(replacement),
        );
      else pdf.context.assign(obj, replacement);
    }
  }
  for (const [key, entry] of Object.entries(inks))
    if ((entry.image || entry.spot || entry.overprint) && !used.has(key))
      throw Error(
        "Could not locate a direct CMYK picture or special fill. Check size and visibility.",
      );
  return pdf.save({ useObjectStreams: false });
}
async function press(bytes, icc, preview, options = {}) {
  const x4 = options.x4 === true,
    x1 = options.x1 === true;
  const standard = x4 ? "PDF/X-4" : x1 ? "PDF/X-1a:2001" : "PDF/X-3:2002";
  const exe = ghostscript(),
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), "folio-"));
  const file = (s) => path.join(cwd, s);
  const gs = async (args) =>
    run(exe, ["-dSAFER", "-dBATCH", "-dNOPAUSE", "-q", ...args], {
      cwd,
      windowsHide: true,
      timeout: 180000,
    });
  try {
    const profile = icc || path.join(__dirname, "FOGRA39L_coated.icc");
    const buf = fs.readFileSync(profile);
    if (
      buf.toString("ascii", 16, 20) !== "CMYK" ||
      buf.toString("ascii", 36, 40) !== "acsp"
    )
      throw Error("Choose a CMYK ICC output profile.");
    fs.writeFileSync(file("press.icc"), buf);
    if (options.rgbProfile)
      fs.copyFileSync(options.rgbProfile, file("input.icc"));
    fs.writeFileSync(
      file("issue.pdf"),
      await impose(await black(bytes, options.inks), options),
    );
    const condition = icc
      ? path.basename(icc).replace(/[^a-zA-Z0-9 _.-]/g, "_")
      : "FOGRA39";
    fs.writeFileSync(
      file("intent.ps"),
      `%!
 [ /GTS_PDFXVersion (${standard}) /Title (Folio Press Pro) /Trapped /False /DOCINFO pdfmark
 [/_objdef {profile} /type /stream /OBJ pdfmark
 [{profile} << /N 4 >> /PUT pdfmark
 [{profile} (press.icc) (r) file /PUT pdfmark
 [/_objdef {intent} /type /dict /OBJ pdfmark
 [{intent} << /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier (${condition}) /Info (${condition}) /DestOutputProfile {profile} >> /PUT pdfmark
 [{Catalog} << /OutputIntents [ {intent} ] >> /PUT pdfmark`,
    );
    await gs([
      "--permit-file-read=press.icc",
      ...(options.rgbProfile
        ? ["--permit-file-read=input.icc", "-sDefaultRGBProfile=input.icc"]
        : []),
      "-sDEVICE=pdfwrite",
      ...(x1 ? ["-dAutoRotatePages=/None"] : []),
      x4 ? "-dPDFX=4" : x1 ? "-dPDFX=1" : "-dPDFX=3",
      x4 ? "-dCompatibilityLevel=1.6" : "-dCompatibilityLevel=1.3",
      "-sColorConversionStrategy=CMYK",
      "-sOutputICCProfile=press.icc",
      "-dPreserveSeparation=true",
      "-dBlackPtComp=" + (options.bpc === false ? 0 : 1),
      "-dRenderIntent=" +
        ([0, 1, 2, 3].includes(options.intent) ? options.intent : 1),
      "-dEmbedAllFonts=true",
      "-dSubsetFonts=true",
      "-dDownsampleColorImages=false",
      "-dPassThroughJPEGImages=true",
      "-sOutputFile=out.pdf",
      "intent.ps",
      "issue.pdf",
    ]);
    if (x4 || x1) {
      const result = await PDFDocument.load(fs.readFileSync(file("out.pdf")), {
        updateMetadata: false,
      });
      const info = result.context.lookup(result.context.trailerInfo.Info);
      if (
        info?.lookup(PDFName.of("GTS_PDFXVersion"))?.decodeText() !==
          standard ||
        !result.catalog.has(PDFName.of("OutputIntents")) ||
        (x4 && !result.catalog.has(PDFName.of("Metadata")))
      )
        throw Error(
          "Missing PDF/X metadata or intent for " +
            standard +
            ". Update Ghostscript 10.",
        );
      if (x1) {
        // Ghostscript 10 can substitute a sheet-sized ArtBox for the designed trim.
        // Restore the imposed boxes without touching the raster or text streams.
        const source = await PDFDocument.load(
          fs.readFileSync(file("issue.pdf")),
          { updateMetadata: false },
        );
        if (result.getPageCount() !== source.getPageCount())
          throw Error("Page count changed during PDF/X conversion");
        for (const [i, page] of result.getPages().entries()) {
          const src = source.getPage(i),
            trim = src.getTrimBox(),
            bleed = src.getBleedBox();
          if (
            Math.abs(src.getWidth() - page.getWidth()) > 0.1 ||
            Math.abs(src.getHeight() - page.getHeight()) > 0.1 ||
            page.getRotation().angle !== src.getRotation().angle
          )
            throw Error("Sheet geometry changed during PDF/X conversion");
          page.node.delete(PDFName.of("ArtBox"));
          page.setTrimBox(trim.x, trim.y, trim.width, trim.height);
          page.setBleedBox(bleed.x, bleed.y, bleed.width, bleed.height);
        }
        info.set(PDFName.of("GTS_PDFXVersion"), PDFString.of("PDF/X-1:2001"));
        info.set(
          PDFName.of("GTS_PDFXConformance"),
          PDFString.of("PDF/X-1a:2001"),
        );
        // pdf-lib emits a fixed 1.7 header. Keep the PDF 1.3 writer's original
        // version and use a classic xref table without compressed object streams.
        const original = fs.readFileSync(file("out.pdf")).subarray(0, 8);
        if (original.toString() !== "%PDF-1.3")
          throw Error("Expected PDF 1.3 for PDF/X-1a");
        const boxed = Buffer.from(
          await result.save({
            useObjectStreams: false,
            updateFieldAppearances: false,
          }),
        );
        original.copy(boxed);
        fs.writeFileSync(file("out.pdf"), boxed);
      }
    }
    if (options.destination) {
      const dpi = [300, 600, 1200, 2400].includes(options.dpi)
        ? options.dpi
        : 600;
      const trap = [1, 2, 3, 4].includes(options.trap) ? options.trap : 0;
      const device = options.composite ? "tiff32nc" : "tiffsep1";
      const folder = fs.mkdtempSync(
        path.resolve(options.destination, "Folio-"),
      );
      const { settings, screen } = require("./screen.cjs");
      const custom = options.composite ? null : settings(options.screen, dpi);
      const source = file("planes");
      if (custom) fs.mkdirSync(source);
      const target = path.join(custom ? source : folder, "sheet-%03d.tif");
      await gs([
        "-sDEVICE=" + (custom ? "tiffsep" : device),
        ...(custom ? ["-sCompression=none"] : []),
        "-r" + dpi,
        "-dMaxBitmap=64000000",
        ...(options.composite
          ? ["-sCompression=lzw"]
          : ["-dTrapWidth=" + trap, "-dTrapHeight=" + trap]),
        "-sOutputFile=" + target,
        "out.pdf",
      ]);
      if (custom) await screen(source, folder, custom, dpi);
      const files = fs.readdirSync(folder).filter((f) => f.endsWith(".tif"));
      const count = (
        await PDFDocument.load(fs.readFileSync(file("out.pdf")))
      ).getPageCount();
      if (
        options.composite
          ? files.length !== count
          : ["Cyan", "Magenta", "Yellow", "Black"].some(
              (ink) =>
                files.filter((f) => f.endsWith("(" + ink + ").tif")).length !==
                count,
            )
      )
        throw Error("Incomplete raster set. Discard " + folder);
      fs.writeFileSync(
        path.join(folder, "manifest.json"),
        JSON.stringify(
          {
            device,
            screen: custom,
            dpi,
            trap: options.composite ? 0 : trap,
            condition,
            count,
            files,
          },
          null,
          2,
        ),
      );
      return folder;
    }
    if (options.social) {
      await gs([
        "-sDEVICE=png16m",
        "-dFIXEDMEDIA",
        "-dPDFFitPage",
        "-dFirstPage=1",
        "-dLastPage=1",
        "-g1080x1350",
        "-r96",
        "-dTextAlphaBits=4",
        "-dGraphicsAlphaBits=4",
        "-sOutputFile=social.png",
        "out.pdf",
      ]);
      return fs.readFileSync(file("social.png"));
    }
    if (preview && options.soft) {
      const intent = [0, 1, 2, 3].includes(options.intent) ? options.intent : 1;
      await gs([
        "--permit-file-read=press.icc",
        "-sDEVICE=png16m",
        "-r110",
        "-dFirstPage=1",
        "-dLastPage=1",
        "-dTextAlphaBits=4",
        "-dGraphicsAlphaBits=4",
        "-sDefaultCMYKProfile=press.icc",
        "-dOverrideICC=true",
        "-dRenderIntent=" + intent,
        "-dBlackPtComp=" + (options.bpc === false ? 0 : 1),
        "-sOutputFile=proof.png",
        "out.pdf",
      ]);
      return (
        "data:image/png;base64," + fs.readFileSync(file("proof.png"), "base64")
      );
    }
    if (preview) {
      await gs([
        "-sDEVICE=tiffsep",
        "-dFirstPage=1",
        "-dLastPage=1",
        "-r72",
        "-sOutputFile=proof.tif",
        "out.pdf",
      ]);
      return ["Cyan", "Magenta", "Yellow", "Black"].map((ink) =>
        fs.readFileSync(file("proof(" + ink + ").tif")),
      );
    }
    return fs.readFileSync(file("out.pdf"));
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}
module.exports = { press, impose };
async function inspect(bytes) {
  const d = await PDFDocument.load(bytes, { updateMetadata: false });
  const get = (o, k) => o?.lookup?.(PDFName.of(k));
  const intent = get(d.catalog, "OutputIntents")?.lookup(0);
  const profile = get(intent, "DestOutputProfile");
  const xmp = get(d.catalog, "Metadata");
  const metadata = xmp
    ? Buffer.from(decodePDFRawStream(xmp).decode()).toString()
    : "";
  const problems = [];
  const standard = get(
    d.context.lookup(d.context.trailerInfo.Info),
    "GTS_PDFXVersion",
  )?.decodeText();
  if (standard !== "PDF/X-4" || !metadata.includes("PDF/X-4"))
    problems.push("Check PDF/X-4 identification and XMP");
  if (
    !profile ||
    get(profile.dict, "N")?.asNumber() !== 4 ||
    String(get(intent, "S")) !== "/GTS_PDFX"
  )
    problems.push("Missing CMYK output profile");
  let embedded = 0;
  for (const [, o] of d.context.enumerateIndirectObjects()) {
    if (String(get(o, "Type")) === "/FontDescriptor") {
      if (["FontFile", "FontFile2", "FontFile3"].some((k) => get(o, k)))
        embedded++;
      else problems.push("Unembedded font " + get(o, "FontName"));
    }
  }
  for (const [i, p] of d.getPages().entries()) {
    const box = p.getTrimBox(),
      b = p.getBleedBox(),
      media = p.getMediaBox();
    const contains = (a, b) =>
      a.x <= b.x + 0.02 &&
      a.y <= b.y + 0.02 &&
      a.x + a.width + 0.02 >= b.x + b.width &&
      a.y + a.height + 0.02 >= b.y + b.height;
    if (
      (!get(p.node, "TrimBox") && !get(p.node, "ArtBox")) ||
      !contains(b, box) ||
      !contains(media, b)
    )
      problems.push("Check page boxes on " + (i + 1));
  }
  return [
    standard || "Unidentified PDF",
    d.getPageCount() + " pages",
    embedded + " embedded font descriptors",
    ...problems,
    problems.length
      ? "Review flagged items."
      : "Structural checks passed. Independent validation still required.",
  ].join("\n");
}
module.exports.inspect = inspect;
module.exports.ghostscript = ghostscript;
