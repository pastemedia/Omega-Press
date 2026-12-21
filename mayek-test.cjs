const { _electron } = require("playwright-core"),
  path = require("path"),
  assert = require("assert"),
  fs = require("fs");
(async () => {
  const app = await _electron.launch({
    executablePath:
      process.env.FOLIO_BINARY || path.resolve("build/linux/electron"),
    args: process.env.FOLIO_BINARY
      ? ["--user-data-dir=" + path.resolve("build/win-mayek"), "--disable-gpu"]
      : [
          "--no-sandbox",
          "--disable-gpu",
          "--ozone-platform=headless",
          "--user-data-dir=" + path.resolve("build/mayek-test-" + process.pid),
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
    await w
      .locator(".main .frame[title=Article]")
      .first()
      .click({ force: true });
    await btn("Mayek AI");
    const src = label("Mayek source"),
      out = label("Mayek result");
    await src.waitFor();
    assert(await src.inputValue());
    assert(
      await w.getByText("Translate offline", { exact: true }).isDisabled(),
    );
    await btn("Packages");
    await label("Import voice").waitFor();
    await btn("Dictionary");
    await w.getByPlaceholder("Original word").fill("City");
    await w.getByPlaceholder("House spelling").fill("Imphal");
    await btn("Add term");
    await btn("Copy");
    await btn("Close");
    const story = w.locator(".modal textarea[lang]");
    await story.fill("A City report");
    await story.evaluate((e) => e.setSelectionRange(2, 6));
    await w
      .locator(".modal")
      .getByRole("button", { name: "Mayek AI", exact: true })
      .click();
    assert.equal(await src.inputValue(), "City");
    await out.fill("Imphal");
    await btn("Remember correction");
    await out.fill("");
    await btn("Use saved correction");
    await w.getByText("Matched a saved correction.").waitFor();
    assert.equal(await out.inputValue(), "Imphal");
    await file("build/review65.txt");
    await btn("Save text");
    await w.getByText("Text saved", { exact: true }).waitFor();
    assert.equal(fs.readFileSync("build/review65.txt", "utf8"), "Imphal");
    await btn("Use in story draft");
    assert.equal(await story.inputValue(), "A Imphal report");
    await w
      .locator(".modal")
      .getByRole("button", { name: "Mayek AI", exact: true })
      .click();
    await w.keyboard.press("Escape");
    assert.equal(await story.inputValue(), "A Imphal report");
    assert.deepEqual(errors, []);
    console.log(
      "Mayek package controls, selection, memory, export and draft passed",
    );
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
