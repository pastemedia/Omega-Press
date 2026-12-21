const { _electron } = require("playwright-core"),
  path = require("path"),
  assert = require("assert"),
  fs = require("fs");
(async () => {
  const app = await _electron.launch({
    executablePath:
      process.env.FOLIO_BINARY || path.resolve("build/linux/electron"),
    args: process.env.FOLIO_BINARY
      ? [
          "--user-data-dir=" + path.resolve("build/win-profile"),
          "--disable-gpu",
        ]
      : [
          "--no-sandbox",
          "--disable-gpu",
          "--ozone-platform=headless",
          "--user-data-dir=" + path.resolve("build/pro-test"),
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
    const pdf = async (name, choice = "Export all pages") => {
      await file(name);
      await btn("Export PDF");
      await btn(choice);
      await w.locator(".veil").waitFor({ state: "hidden", timeout: 30000 });
      assert(fs.statSync(name).size > 10000);
    };
    await w.locator(".main").waitFor();
    await w.evaluate(() => document.fonts.ready.then(() => true));
    await w.waitForTimeout(900);
    await w.screenshot({ path: "build/screen.png" });
    console.log(
      "scroll",
      await w
        .locator(".workspace")
        .evaluate((a) => [
          a.scrollWidth,
          a.clientWidth,
          a.scrollHeight,
          a.clientHeight,
        ]),
    );
    await file("pro/Sample.newspaper");
    await btn("Save");
    await pdf("pro/Sample.pdf");
    await w.keyboard.press("Control+f");
    await w.getByRole("textbox", { name: "Find", exact: true }).fill("edition");
    await w.getByRole("textbox", { name: "Replace with" }).fill("News $1");
    await w.locator(".find .primary").click();
    await btn("Close");
    assert((await w.locator(".main").innerText()).includes("News $1"));
    await btn("Undo");
    await btn("Move page later");
    assert((await w.locator("footer").innerText()).includes("Page 2 of 2"));
    await btn("Move page earlier");
    await btn("Export PDF");
    await w.getByLabel("Block export for pages with warnings").check();
    assert(
      await w.getByRole("button", { name: "Export all pages" }).isDisabled(),
    );
    await w.getByLabel("Block export for pages with warnings").uncheck();
    await w.getByLabel("Page range").fill("2-1");
    assert(await w.getByRole("button", { name: "Export range" }).isDisabled());
    await w.getByLabel("Page range").fill("2,2");
    await file("build/selection.pdf");
    await btn("Export range");
    await w.locator(".veil").waitFor({ state: "hidden" });
    assert.equal(
      (
        await require("pdf-lib").PDFDocument.load(
          fs.readFileSync("build/selection.pdf"),
        )
      ).getPageCount(),
      1,
    );
    console.log("Replace, undo, reorder, preflight and PDF range OK");
    await w.locator(".thumb").last().click();
    await w.screenshot({ path: "build/inside.png" });
    await btn("New issue (Ctrl+N)");
    await w.waitForTimeout(300);
    console.log("new", await w.locator("footer").innerText());
    await btn("Preflight · 9");
    assert(!(await w.locator(".issues").innerText()).includes("overflow"));
    await btn("Close");
    await btn("Text");
    console.log("fonts", await w.locator('[aria-label="Font"] option').count());
    await btn("Edit story");
    const story = "ꯃꯤꯇꯩ ꯃꯌꯦꯛ মণিপুর abc";
    await w.locator("textarea").fill(story);
    await btn("Apply text");
    await btn("Add linked frame");
    await btn("Undo");
    await btn("Redo");
    await file("build/Proof.newspaper");
    await btn("Save");
    await w.waitForTimeout(300);
    await btn("Open (Ctrl+O)");
    await w.waitForTimeout(300);
    assert((await w.locator(".main").innerText()).includes(story));
    await pdf("build/Proof.pdf", "Current page");
    await btn("Add page");
    await btn("Image masthead page");
    assert((await w.locator('[title="Image masthead"] .empty').count()) === 1);
    await file("pro/Masthead.newspaper");
    await btn("New issue (Ctrl+N)");
    await w.waitForTimeout(250);
    await btn("Add page");
    await btn("Image masthead page");
    await w.locator(".thumb").first().click();
    await w.evaluate(() => {
      window.confirm = () => true;
      window.alert = console.error;
    });
    await btn("Delete");
    await btn("Save");
    await w.waitForTimeout(500);
    const template = JSON.parse(fs.readFileSync("pro/Masthead.newspaper"));
    assert(template.pages.length === 2 && !Object.keys(template.assets).length);
    await w.locator("input[type=file]").setInputFiles("build/photo.tif");
    await w.waitForTimeout(400);
    assert((await w.locator(".main .selected img").count()) === 1);
    const box = await w.locator(".selected").boundingBox();
    await w.mouse.move(box.x + 15, box.y + 15);
    await w.mouse.down();
    await w.mouse.move(box.x + 105, box.y + 65, { steps: 6 });
    await w.mouse.up();
    assert((await w.locator(".selected").boundingBox()).x > box.x + 60);
    await w.waitForTimeout(1500);
    await btn("More file options");
    await btn("Recover last autosave");
    await w.waitForTimeout(350);
    assert((await w.locator("footer").innerText()).includes("Recovered"));
    assert((await w.locator(".main img").count()) === 1);
    console.log("Errors", errors);
    assert(!errors.length);
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
