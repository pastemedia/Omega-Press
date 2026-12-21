const fs = require("fs"),
  os = require("os"),
  path = require("path"),
  { execFile } = require("child_process"),
  run = require("util").promisify(execFile);
const {
  PDFDocument,
  PDFName,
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
  for (const page of pdf.getPages()) {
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
          /(^|\s)([.\d]+) ([.\d]+) ([.\d]+) (rg|RG)\b/g,
          (line, gap, r, g, b, op) => {
            const key = [r, g, b].map((x) => Math.round(+x * 255)).join(",");
            const channels = inks[key];
            if (
              !Array.isArray(channels) ||
              channels.length !== 4 ||
              channels.some((x) => !Number.isFinite(x) || x < 0 || x > 100)
            )
              return line;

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
  return pdf.save({ useObjectStreams: false });
}
async function press(bytes, icc, preview, options = {}) {
  const x4 = options.x4 === true;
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
 [ /GTS_PDFXVersion (${x4 ? "PDF/X-4" : "PDF/X-3:2002"}) /Title (Folio Press Pro) /Trapped /False /DOCINFO pdfmark
 [/_objdef {profile} /type /stream /OBJ pdfmark
 [{profile} << /N 4 >> /PUT pdfmark
 [{profile} (press.icc) (r) file /PUT pdfmark
 [/_objdef {intent} /type /dict /OBJ pdfmark
 [{intent} << /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier (${condition}) /Info (${condition}) /DestOutputProfile {profile} >> /PUT pdfmark
 [{Catalog} << /OutputIntents [ {intent} ] >> /PUT pdfmark`,
    );
    await gs([
      "--permit-file-read=press.icc",
      "-sDEVICE=pdfwrite",
      x4 ? "-dPDFX=4" : "-dPDFX=3",
      x4 ? "-dCompatibilityLevel=1.6" : "-dCompatibilityLevel=1.3",
      "-sColorConversionStrategy=CMYK",
      "-sOutputICCProfile=press.icc",
      "-dEmbedAllFonts=true",
      "-dSubsetFonts=true",
      "-dDownsampleColorImages=false",
      "-dPassThroughJPEGImages=false",
      "-sOutputFile=out.pdf",
      "intent.ps",
      "issue.pdf",
    ]);
    if (x4) {
      const result = await PDFDocument.load(fs.readFileSync(file("out.pdf")), {
        updateMetadata: false,
      });
      const info = result.context.lookup(result.context.trailerInfo.Info);
      if (
        info?.lookup(PDFName.of("GTS_PDFXVersion"))?.decodeText() !==
          "PDF/X-4" ||
        !result.catalog.has(PDFName.of("OutputIntents")) ||
        !result.catalog.has(PDFName.of("Metadata"))
      )
        throw Error(
          "Ghostscript did not produce PDF/X-4 with XMP and output intent. Update Ghostscript 10.",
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
