const { _electron } = require("playwright-core"),
  path = require("path"),
  assert = require("assert"),
  fs = require("fs");
(async () => {
  const app = await _electron.launch({
    executablePath:
      process.env.FOLIO_BINARY || path.resolve("build/linux/electron"),
    args: process.env.FOLIO_BINARY
      ? ["--user-data-dir=" + path.resolve("build/win-desk"), "--disable-gpu"]
      : [
          "--no-sandbox",
          "--disable-gpu",
          "--ozone-platform=headless",
          "--user-data-dir=" + path.resolve("build/desk-test"),
          path.resolve("app"),
        ],
    timeout: 30000,
  });
  try {
    const w = await app.firstWindow(),
      errors = [];
    w.on("pageerror", (e) => errors.push(e.message));
    w.setDefaultTimeout(15000);
    const btn = (name) =>
      w.getByRole("button", { name, exact: true }).first().click();
    const file = async (name) =>
      app.evaluate(({ dialog }, file) => {
        dialog.showSaveDialog = async () => ({ filePath: file });
        dialog.showOpenDialog = async () => ({ filePaths: [file] });
        dialog.showMessageBoxSync = () => 1;
      }, path.resolve(name));
    await w.evaluate(() => {
      window.alert = (s) => {
        console.log(s);
        document.body.dataset.err = s;
      };
      window.confirm = () => true;
    });
    w.on("console", (m) => console.log(m.text().slice(0, 250)));
    const label = (k) => w.getByLabel(k, { exact: true }).first();
    const studio = async (name) => {
      await btn("Studio");
      await btn(name);
    };
    const hide = async () =>
      w.locator(".veil").waitFor({ state: "hidden", timeout: 30000 });
    await w.locator(".main").waitFor();
    await w.waitForTimeout(800);
    await w.screenshot({ path: "build/desktop35.png" });
    await btn("Floating panel");
    await btn("Left panel");
    await btn("Docked panel");
    await btn("Add page");
    await btn("Blank page");
    await btn("Text");
    await w.keyboard.press("F2");
    await label("Type on page").fill("Live copy ইম্ফাল ꯃꯅꯤꯄꯨꯔ");
    await w.keyboard.press("Control+Enter");
    await btn("Edit story");
    assert((await w.locator("textarea").inputValue()).includes("Live copy"));
    await w.locator("textarea").fill("More words ".repeat(400));
    await w.locator(".overset").first().waitFor();
    await btn("Close");
    await studio("Page size");
    await btn("A4");
    await btn("Resize issue");
    await studio("Draw");
    await btn("Bézier");
    await w.locator(".main .selected svg path").waitFor();
    await studio("Ad register");
    await label("Client").fill("Test buyer");
    await btn("Save booking");
    await file("build/billing.csv");
    await btn("Export billing CSV");
    await w.getByText("Billing CSV saved").waitFor();
    assert(fs.readFileSync("build/billing.csv", "utf8").includes("Test buyer"));
    await btn("Close");
    await btn("Box");
    await w.getByText("Process colour · CMYK").click();
    await label("Magenta %").fill("87");
    await label("Black %").fill("0");
    await w.getByText("Spot ink and overprint").click();
    await label("Spot name").fill("Omega Red");
    await label("Overprint fill").check();
    await file("build/desk.pdf");
    await btn("Export PDF");
    await label("PDF standard").selectOption("x4");
    await label("Bleed").selectOption("3");
    await label("Crop marks").check();
    await btn("Current page");
    await hide();
    const { PDFDocument } = require("pdf-lib"),
      pdf = await PDFDocument.load(fs.readFileSync("build/desk.pdf"), {
        updateMetadata: false,
      });
    const box = pdf.getPages()[0].getTrimBox();
    console.log(box);
    assert(
      Math.abs(box.width - (210 * 72) / 25.4) < 0.1 &&
        Math.abs(box.height - (297 * 72) / 25.4) < 0.1,
    );
    const objects = pdf.context
      .enumerateIndirectObjects()
      .map(([, v]) => v.toString())
      .join("\n");
    assert(objects.includes("/Omega#20Red") && objects.includes("/op true"));
    await studio("Press checks");
    await btn("Inspect PDF/X-4");
    await w
      .getByText(/Structural checks passed/)
      .first()
      .waitFor();
    await btn("Close");
    for (const [section, button, ext] of [
      ["E-paper", "Export HTML edition", "html"],
      ["IDML", "Export IDML", "idml"],
    ]) {
      await file("build/desk." + ext);
      await studio(section);
      await btn(button);
      await w
        .locator(".exchange [role=status]")
        .getByText("Saved", { exact: true })
        .or(w.locator(".exchange [role=status]").filter({ hasText: "Saved" }))
        .first()
        .waitFor();
      assert(
        fs.readFileSync("build/desk." + ext, "utf8").includes("Live copy"),
      );
      if (ext === "idml") {
        await w
          .locator(".exchange input[type=file]")
          .setInputFiles("build/desk.idml");
        await hide();
        assert.equal(await w.locator(".thumb").count(), 6);
        await w.locator(".thumb").nth(4).click();
        assert((await w.locator(".main").textContent()).includes("Live copy"));
        assert((await w.locator(".main .frame").count()) >= 3);
        console.log("IDML page and frame round trip OK");
      } else await btn("Close");
    }
    await file("build/desk.pdf");
    await studio("PDF and OCR");
    await btn("Read PDF text");
    await hide();
    await btn("Edit story");
    assert((await w.locator("textarea").inputValue()).includes("Live"));
    await btn("Close");
    await studio("PDF and OCR");
    await btn("Place PDF page");
    await hide();
    await w.locator(".main .selected img").waitFor();
    await btn("Add page");
    await btn("Blank page");
    await btn("Photo");
    await w
      .locator("input[type=file]")
      .first()
      .setInputFiles("docs/test-cmyk.jpg");
    await label("Keep CMYK JPEG channels").check();
    await file("build/preserve.pdf");
    await btn("Export PDF");
    await label("PDF standard").selectOption("x4");
    await btn("Current page");
    await hide();
    const preserved = await PDFDocument.load(
      fs.readFileSync("build/preserve.pdf"),
    );
    assert(
      preserved.context
        .enumerateIndirectObjects()
        .some(
          ([, obj]) =>
            obj.dict?.toString().includes("/DeviceCMYK") &&
            obj.dict.toString().includes("/Image"),
        ),
    );
    for (const n of [4, 8, 12, 16, 24, 32]) {
      const plan = require("./src/sheets.cjs").plan(n + 3, true, n);
      assert.equal(plan[0][0], n - 1);
      assert.equal(plan[n / 2][1], n);
      assert.equal(new Set(plan.flat()).size, n + 4);
    }
    await btn("Studio");
    await w.screenshot({ path: "build/studio35.png" });
    await btn("Close");
    assert.deepEqual(errors, []);
    assert(!(await w.evaluate(() => document.body.dataset.err)));
    console.log("Desktop tools passed");
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
