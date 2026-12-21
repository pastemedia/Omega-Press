const { _electron } = require("playwright-core"),
  path = require("path"),
  assert = require("assert"),
  fs = require("fs");
(async () => {
  const app = await _electron.launch({
    executablePath:
      process.env.FOLIO_BINARY || path.resolve("build/linux/electron"),
    args: process.env.FOLIO_BINARY
      ? ["--user-data-dir=" + path.resolve("build/win-studio"), "--disable-gpu"]
      : [
          "--no-sandbox",
          "--disable-gpu",
          "--ozone-platform=headless",
          "--user-data-dir=" + path.resolve("build/studio-test"),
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
    await btn("Add page");
    await btn("Blank page");
    await btn("Box");
    await w.getByText("Process colour · CMYK").click();
    for (const [key, value] of Object.entries({
      Cyan: 80,
      Magenta: 20,
      Yellow: 13,
      Black: 5,
    }))
      await label(key + " %").fill(String(value));
    await btn("Text");
    await label("Script shaping").selectOption("mni-Beng");
    await btn("Edit story");
    const story = w.locator("textarea");
    await story.fill("ইম্ফাল মণিপুর\nꯃꯅꯤꯄꯨꯔ 123");
    await btn("꯱꯲꯳");
    assert((await story.inputValue()).endsWith("꯱꯲꯳"));
    await story.evaluate((e) => e.setSelectionRange(0, 5));
    await label("Named style").selectOption("Indented");
    await w.locator(".modal").getByText("Apply style", { exact: true }).click();
    await label("Style category").selectOption("character");
    await label("Named style").selectOption("Strong");
    await w.locator(".modal").getByText("Apply style", { exact: true }).click();
    await btn("Apply text");
    await w
      .locator('.main .selected span[style*="font-weight"]')
      .first()
      .waitFor();
    await btn("Ad calculator");
    await btn("Auto place ads");
    const share = "build/team.newspaper";
    await file(share);
    await btn("Save");
    await w.waitForTimeout(400);
    const read = () => JSON.parse(fs.readFileSync(share, "utf8"));
    const frames = read().pages.flatMap((p) => p.frames);
    assert(frames.some((f) => f.label === "Advertisement"));
    assert(frames.some((f) => f.marks?.length === 2));
    assert(frames.some((f) => f.processFill?.join() === "80,20,13,5"));
    console.log("Styles, CMYK and ads OK");
    await file("build/studio.pdf");
    await btn("Export PDF");
    await label("PDF standard").selectOption("x4");
    await label("Bleed").selectOption("3");
    await label("Crop marks").check();
    await label("Booklet imposition · two-up").check();
    await btn("Export all pages");
    await w.locator(".veil").waitFor({ state: "hidden", timeout: 45000 });
    assert(!(await w.evaluate(() => document.body.dataset.err)));
    const bytes = fs.readFileSync("build/studio.pdf");
    const { PDFDocument } = require("pdf-lib"),
      pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    const page = pdf.getPages()[0];
    console.log(
      "Sheets",
      pdf.getPageCount(),
      page.getTrimBox(),
      page.getBleedBox(),
    );
    assert(Math.abs(page.getTrimBox().width - 2160) < 0.1);
    assert(Math.abs(page.getBleedBox().height - 1457) < 0.1);
    await file(share);
    await btn("Save");
    await w.waitForTimeout(400);
    const { decodePDFRawStream, PDFName } = require("pdf-lib");
    const profile = pdf.catalog
      .lookup(PDFName.of("OutputIntents"))
      .lookup(0)
      .lookup(PDFName.of("DestOutputProfile"));
    assert.equal(profile.dict.lookup(PDFName.of("N")).asNumber(), 4);
    const raw = Buffer.from(
      decodePDFRawStream(pdf.getPages()[1].node.Contents()).decode(),
    ).toString("latin1");
    assert(
      [...raw.matchAll(/([.\d]+) ([.\d]+) ([.\d]+) ([.\d]+) k\b/g)].some((m) =>
        [0.8, 0.2, 0.13, 0.05].every(
          (v, i) => Math.abs(v - Number(m[i + 1])) < 0.001,
        ),
      ),
    );
    const { merge } = require("./app/shared.cjs");
    const [base, mine, theirs] = [read(), read(), read()];
    mine.pages[0].frames[0].text = "first";
    theirs.pages[0].frames[0].text = "second";
    assert.throws(() => merge(base, mine, theirs), /Concurrent/);
    theirs.pages[0].frames.shift();
    assert.throws(() => merge(base, mine, theirs), /Concurrent/);
    assert.deepEqual(require("./src/sheets.cjs").plan(7, true), [
      [7, 0],
      [1, 6],
      [5, 2],
      [3, 4],
    ]);
    const second = await _electron.launch({
      executablePath:
        process.env.FOLIO_BINARY || path.resolve("build/linux/electron"),
      args: process.env.FOLIO_BINARY
        ? ["--user-data-dir=" + path.resolve("build/team2"), "--disable-gpu"]
        : [
            "--no-sandbox",
            "--disable-gpu",
            "--ozone-platform=headless",
            "--user-data-dir=" + path.resolve("build/team2"),
            path.resolve("app"),
          ],
    });
    try {
      const v = await second.firstWindow();
      await second.evaluate(({ dialog }, file) => {
        dialog.showOpenDialog = async () => ({ filePaths: [file] });
      }, path.resolve(share));
      await v.evaluate(() => {
        window.confirm = () => true;
        window.alert = (s) => (document.body.dataset.err = s);
      });
      const click = (page, name) =>
        page.getByRole("button", { name, exact: true }).first().click();
      await click(v, "Open (Ctrl+O)");
      await v.waitForTimeout(600);
      await btn("Share");
      await click(v, "Share");
      await btn("Rule");
      await click(v, "Box");
      await w.waitForTimeout(4200);
      const d = read();
      assert(d.pages[0].frames.at(-1).kind === "Box");
      assert(d.pages[1].frames.at(-1).kind === "Rule");
      assert(!(await v.evaluate(() => document.body.dataset.err)));
      await v.locator(".main .frame").last().waitFor();
      await w.locator(".thumb").first().click();
      for (const page of [w, v]) {
        await page.locator('.main [title="Masthead"]').first().click();
        await click(page, "Edit story");
        await page.getByLabel(/Live story/).check();
      }
      const original = await w.locator("textarea").inputValue();
      await w.locator("textarea").fill("Early " + original);
      await v.locator("textarea").fill(original + " Final");
      for (const page of [w, v]) {
        await page.waitForFunction(
          (t) => document.querySelector("textarea")?.value === t,
          "Early " + original + " Final",
          { timeout: 15000 },
        );
        await click(page, "Close");
      }
      console.log("Live single-story collaboration OK");
      await click(v, "Live sync");
      await btn("Live sync");
      console.log("Concurrent saves OK");
    } finally {
      await second.evaluate(({ app }) => app.exit());
    }
    assert.deepEqual(errors, []);
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
