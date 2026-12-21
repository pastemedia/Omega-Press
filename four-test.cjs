const { _electron } = require("playwright-core"),
  path = require("path"),
  assert = require("assert"),
  fs = require("fs");
(async () => {
  const app = await _electron.launch({
    executablePath:
      process.env.FOLIO_BINARY || path.resolve("build/linux/electron"),
    args: process.env.FOLIO_BINARY
      ? ["--user-data-dir=" + path.resolve("build/win-four"), "--disable-gpu"]
      : [
          "--no-sandbox",
          "--disable-gpu",
          "--ozone-platform=headless",
          "--user-data-dir=" + path.resolve("build/four-test-" + process.pid),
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
    await btn("Facing pages");
    await w.locator(".facing").waitFor();
    await w.screenshot({ path: "build/facing.png" });
    await btn("Facing pages");
    await file("build/tabA.newspaper");
    await btn("Save");
    await btn("＋ New tab");
    await btn("Add page");
    await btn("Blank page");
    await btn("Table");
    await btn("Edit cells");
    await btn("Add column");
    await label("Cell 1 4").fill("Change");
    await btn("Apply cells");
    assert((await w.locator(".main table").textContent()).includes("Change"));
    await btn("Text");
    await btn("Edit story");
    await w.locator("textarea").fill("International publication ইম্ফাল ইম্ফাল");
    await w.getByText("Manipuri copy check").click();
    await btn("Check copy");
    await w
      .getByText(/Repeated word/)
      .first()
      .waitFor();
    await btn("Apply text");
    await w.getByText("Paragraph composition").click();
    await label("Hyphenate English and approved words").check();
    assert(
      (await w.locator(".main .selected").textContent()).includes("\u00ad"),
    );
    await label("Rotation (°)").fill("12");
    await w
      .locator(".main .frame")
      .first()
      .dispatchEvent("pointerdown", { shiftKey: true });
    await btn("Group");
    await btn("Left");
    await file("build/tabB.newspaper");
    await btn("Save");
    await w.waitForTimeout(400);
    const b = JSON.parse(fs.readFileSync("build/tabB.newspaper"));
    const frames = b.pages[1].frames;
    assert(frames[0].group && frames[0].group === frames[1].group);
    assert.equal(frames[1].rotation, 12);
    await btn("Versions");
    await btn("Create checkpoint");
    await w
      .getByRole("button", { name: /Manual/ })
      .first()
      .click();
    await hide();
    await btn("Close tab");
    await w.locator(".tabs4 button").first().click();
    await btn("Save");
    await w.waitForTimeout(300);
    assert.equal(
      JSON.parse(fs.readFileSync("build/tabA.newspaper")).pages.length,
      2,
    );
    await btn("Soft proof");
    await w.locator(".proof4").waitFor({ timeout: 40000 });
    await btn("Close");
    await studio("Customers");
    await label("Client name").fill("Folio QA");
    await btn("Save client");
    await btn("Add to ad register");
    await studio("Customers");
    await btn("Post issue bookings");
    await w
      .getByText(/1 bookings/)
      .first()
      .waitFor();
    await btn("Close");
    await studio("Recipes");
    await label("Recipe").fill('[{"op":"rotate","kind":"Photo","degrees":5}]');
    await btn("Run recipe");
    await w.locator('.main [style*="rotate(5deg)"]').first().waitFor();
    await file("build/reader.html");
    await studio("E-paper");
    await btn("Export flipbook");
    await w
      .locator(".exchange [role=status]")
      .filter({ hasText: "Saved" })
      .waitFor();
    assert(fs.readFileSync("build/reader.html", "utf8").includes("Next →"));
    await btn("Close");
    await btn("Studio");
    await w.screenshot({ path: "build/menu4.png" });
    await btn("Close");
    assert.deepEqual(errors, []);
    assert(!(await w.evaluate(() => document.body.dataset.err)));
    console.log(
      "4.0 workspace, press simulation, language, catalog and automation passed",
    );
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
