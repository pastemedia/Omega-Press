// Exercise dimensions independent of the editor's current issue or printer.
const { PDFDocument, rgb, PDFName } = require("pdf-lib");
const { press } = require("./app/press.cjs");
const { plan } = require("./src/sheets.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  for (const n of [4, 8, 12, 16, 24]) {
    const pairs = plan(n, true, n);
    assert.equal(pairs.length, n / 2);
    assert(pairs.every(([a, b]) => a + b === n - 1));
    assert.deepEqual(
      pairs.flat().sort((a, b) => a - b),
      Array.from({ length: n }, (_, i) => i),
    );
  }
  const source = await PDFDocument.create();
  for (let i = 0; i < 4; i++)
    source
      .addPage([1116, 1476])
      .drawRectangle({
        x: 10,
        y: 10,
        width: 1096,
        height: 1456,
        color: rgb(0.3, 0.5, 0.7),
      });
  const bytes = await source.save();
  for (const x1 of [true, false]) {
    const out = await press(bytes, null, false, {
      x1,
      x4: !x1,
      book: true,
      signature: 4,
      marks: true,
      bleed: 3,
    });
    const doc = await PDFDocument.load(out);
    assert.equal(doc.getPageCount(), 2);
    for (const page of doc.getPages()) {
      const trim = page.getTrimBox(),
        bleed = page.getBleedBox();
      assert(
        Math.abs(trim.width - 2160) < 0.1 && Math.abs(trim.height - 1440) < 0.1,
      );
      assert(
        Math.abs(bleed.x - 18) < 0.1 &&
          Math.abs(trim.x - bleed.x - (3 * 72) / 25.4) < 0.1,
      );
      assert(Math.abs(bleed.width - trim.width - (6 * 72) / 25.4) < 0.1);
      assert(!page.node.has(PDFName.of("ArtBox")));
    }
    console.log(
      x1 ? "PDF/X-1a" : "PDF/X-4",
      "two-up 3 mm bleed and crop marks passed",
    );
  }
  const photo = await PDFDocument.create(),
    page = photo.addPage([1080, 1440]);
  page.pushOperators(
    ...[
      require("pdf-lib").setFillingRgbColor(1, 0, 0),
      require("pdf-lib").rectangle(20, 20, 300, 300),
      require("pdf-lib").fill(),
    ],
  );
  const entry = {
    image:
      "data:image/jpeg;base64," +
      fs.readFileSync("docs/test-cmyk.jpg", "base64"),
    px: 50,
    py: 50,
    crop: 1,
    fit: "contain",
    gain: [50, 100, 100, 100],
  };
  const scaled = await press(await photo.save(), null, false, {
    x4: true,
    inks: { "255,0,0": entry },
  });
  const images = (await PDFDocument.load(scaled)).context
    .enumerateIndirectObjects()
    .map(([, v]) => v.dict)
    .filter((v) => v?.get(PDFName.of("Subtype"))?.toString() === "/Image");
  assert(images.length);
  console.log(
    "CMYK scale",
    images.map((v) => v.get(PDFName.of("Decode"))?.toString()),
  );
  assert(
    images.some((v) => v.get(PDFName.of("Decode"))?.toString().includes("0.5")),
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
