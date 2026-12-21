const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const { PDFDocument, cmyk } = require("pdf-lib"),
  { press } = require("./app/press.cjs");
(async () => {
  const pdf = await PDFDocument.create(),
    p = pdf.addPage([144, 72]);
  p.drawRectangle({
    x: 0,
    y: 0,
    width: 36,
    height: 72,
    color: cmyk(0, 0, 0, 1),
  });
  p.drawRectangle({
    x: 36,
    y: 0,
    width: 72,
    height: 72,
    color: cmyk(0, 0, 0, 0.5),
  });
  const bytes = await pdf.save();
  async function render(mirror, negative, compensation = 0) {
    const dir = await press(bytes, null, false, {
      width: 144,
      height: 72,
      destination: path.resolve("build"),
      dpi: 300,
      screen: {
        active: true,
        lpi: 57,
        angles: [15, 75, 0, 45],
        compensation,
        black: 0,
        mirror,
        negative,
      },
    });
    const b = fs.readFileSync(path.join(dir, "sheet-001(Black).tif"));
    assert.equal(b.length, 192 + 75 * 300);
    function area(x1, x2) {
      let count = 0;
      for (let y = 20; y < 280; y++)
        for (let x = x1; x < x2; x++)
          if (b[192 + y * 75 + Math.floor(x / 8)] & (128 >> (x % 8))) count++;
      return count / ((x2 - x1) * 260);
    }
    return [area(10, 130), area(170, 420), area(470, 580)];
  }
  const a = await render(false, false),
    b = await render(true, false),
    c = await render(false, true),
    d = await render(false, false, 10);
  console.log("Coverage fractions", a, b, c, d);
  assert(a[0] > 0.99 && a[2] < 0.01);
  assert(b[0] < 0.01 && b[2] > 0.99);
  assert(c[0] < 0.01 && c[2] > 0.99);
  assert(Math.abs(a[1] + c[1] - 1) < 0.001);
  assert(Math.abs(a[1] - 0.5) < 0.04);
  assert(d[1] < a[1] - 0.06);
  console.log(
    "One-bit coverage, horizontal mirror, negative polarity and compensation passed",
  );
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
