const { PDFDocument, cmyk } = require("pdf-lib");

function plan(count, book, signature = 0) {
  if (book && [4, 8, 12, 16, 24, 32].includes(signature) && count > signature) {
    const sheets = [];
    for (let i = 0; i < count; i += signature)
      sheets.push(
        ...plan(Math.min(count - i, signature), true).map((row) =>
          row.map((n) => n + i),
        ),
      );
    return sheets;
  }
  if (!book) return Array.from({ length: count }, (_, i) => [i]);
  const padded = Math.ceil(count / 4) * 4,
    sides = [];
  for (let i = 0; i < padded / 4; i++)
    sides.push([padded - 1 - 2 * i, 2 * i], [2 * i + 1, padded - 2 - 2 * i]);
  return sides;
}
async function impose(
  bytes,
  {
    bleed = 0,
    marks = false,
    controls = false,
    book = false,
    width = 1080,
    height = 1440,
    signature = 0,
  } = {},
) {
  if (!bleed && !marks && !book && width === 1080 && height === 1440)
    return bytes;
  const b = (Math.max(0, Math.min(6, Number(bleed))) * 72) / 25.4;
  const margin = b + (marks ? 18 : 0);
  const pdf = await PDFDocument.load(bytes),
    out = await PDFDocument.create();
  const pages = pdf.getPages();
  for (const side of plan(pages.length, book, signature)) {
    const w = side.length * width,
      sheet = out.addPage([w + margin * 2, height + margin * 2]);
    sheet.setTrimBox(margin, margin, w, height);
    sheet.setBleedBox(margin - b, margin - b, w + 2 * b, height + 2 * b);
    for (const [col, index] of side.entries()) {
      if (index >= pages.length) continue;
      const src = pages[index],
        pad = b ? 18 : 0;
      if (
        Math.abs(src.getWidth() - width - 2 * pad) > 1 ||
        Math.abs(src.getHeight() - height - 2 * pad) > 1
      )
        throw Error("Unexpected page size before imposition");
      const left = col === 0 ? b : 0,
        right = col === side.length - 1 ? b : 0;
      const content = await out.embedPage(src, {
        left: pad - left,
        bottom: pad - b,
        right: pad + width + right,
        top: pad + height + b,
      });
      sheet.drawPage(content, {
        x: margin + width * col - left,
        y: margin - b,
      });
    }
    if (marks) {
      const line = (x, y, u, v) =>
        sheet.drawLine({
          start: { x, y },
          end: { x: u, y: v },
          thickness: 0.3,
          color: cmyk(0, 0, 0, 1),
        });
      for (const x of [0, w])
        for (const y of [0, height]) {
          const a = margin + x,
            d = margin + y,
            s = x ? 1 : -1,
            t = y ? 1 : -1;
          line(a + s * (b + 3), d, a + s * (b + 15), d);
          line(a, d + t * (b + 3), a, d + t * (b + 15));
        }
      if (controls) {
        const palette = [
          [1, 0, 0, 0],
          [0, 1, 0, 0],
          [0, 0, 1, 0],
          [0, 0, 0, 1],
          [1, 1, 0, 0],
          [0, 1, 1, 0],
          [1, 0, 1, 0],
        ];
        for (let j = 0; j < palette.length; j++)
          for (let k = 0; k < 3; k++)
            sheet.drawRectangle({
              x: margin + w / 2 - 130 + (j * 3 + k) * 10,
              y: 4,
              width: 10,
              height: 10,
              color: cmyk(...palette[j].map((v) => (v * (k + 1)) / 3)),
            });
        const reg = cmyk(1, 1, 1, 1);
        for (const x of [9, w + 2 * margin - 9])
          for (const y of [margin + height / 4, margin + height * 0.75]) {
            sheet.drawCircle({
              x,
              y,
              size: 4,
              borderColor: reg,
              borderWidth: 0.35,
            });
            for (const [u, v] of [
              [7, 0],
              [0, 7],
            ])
              sheet.drawLine({
                start: { x: x - u, y: y - v },
                end: { x: x + u, y: y + v },
                color: reg,
                thickness: 0.35,
              });
          }
      }
      if (book)
        for (const y of [0, height]) {
          const t = y ? 1 : -1;
          line(
            margin + width,
            margin + y + t * (b + 3),
            margin + width,
            margin + y + t * (b + 11),
          );
        }
    }
  }
  return out.save({ useObjectStreams: false });
}
module.exports = { plan, impose };
