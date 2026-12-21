const {
  PDFDocument,
  PDFName,
  PDFArray,
  decodePDFRawStream,
} = require("pdf-lib");
const fs = require("fs"),
  assert = require("node:assert/strict");
(async () => {
  const doc = await PDFDocument.load(fs.readFileSync("pro/Press-proof.pdf"));
  const info = doc.context.lookup(doc.context.trailerInfo.Info);
  const standard = info.lookup(PDFName.of("GTS_PDFXVersion")).decodeText();
  console.log("Press output", standard);
  assert.equal(standard, "PDF/X-3:2002");
  const intents = doc.catalog.lookup(PDFName.of("OutputIntents"));
  const profile = intents.lookup(0).lookup(PDFName.of("DestOutputProfile"));
  assert.equal(profile.dict.lookup(PDFName.of("N")).asNumber(), 4);
  for (const page of doc.getPages()) {
    const data = page.node.Contents();
    const streams = data instanceof PDFArray ? data.asArray() : [data];
    const raw = streams
      .map((ref) =>
        Buffer.from(
          decodePDFRawStream(doc.context.lookup(ref)).decode(),
        ).toString("latin1"),
      )
      .join("\n");
    const black = (raw.match(/0 0 0 1 k\s+q\s+[^\n]*BT/g) || []).length;
    console.log("Black-only text blocks", black);
    assert(black > 0);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
