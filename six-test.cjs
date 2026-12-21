const { _electron } = require("playwright-core"),
  path = require("path"),
  assert = require("assert"),
  fs = require("fs");
(async () => {
  const app = await _electron.launch({
    executablePath:
      process.env.FOLIO_BINARY || path.resolve("build/linux/electron"),
    args: process.env.FOLIO_BINARY
      ? ["--user-data-dir=" + path.resolve("build/win-six"), "--disable-gpu"]
      : [
          "--no-sandbox",
          "--disable-gpu",
          "--ozone-platform=headless",
          "--user-data-dir=" + path.resolve("build/six-test-" + process.pid),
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
    await btn("Publisher");
    await btn("Workspace");
    await btn("Dark workspace");
    await w.locator("body.night6").waitFor();
    await btn("Light workspace");
    await btn("Plates");
    await label("Custom 1-bit screening").check();
    await label("Lines per inch").fill("65");
    await label("Mirror horizontally").check();
    await label(
      "Registration targets and colour strip with crop marks",
    ).check();
    await w.screenshot({ path: "build/plates6.png" });
    await btn("Language");
    await label("Phonetic input").fill("khng");
    assert.equal(await w.locator(".suite6 output").innerText(), "ꯈꯉ");
    await btn("Close");
    await w.locator(".ruler.r0").click();
    await w.locator(".main .line6").waitFor();
    await w
      .locator(".main .frame[title=Article]")
      .first()
      .click({ force: true });
    await w.keyboard.press("F6");
    await btn("Typography");
    await label("Two-line drop cap").check();
    await w.locator(".main .drop6").first().waitFor({ state: "attached" });
    assert.deepEqual(
      await w.evaluate(() => window.desktop.matches("\\d+", "Issue 20 page 5")),
      [
        [6, 8],
        [14, 15],
      ],
    );
    await btn("Close");
    await file("build/six.newspaper");
    await btn("Save");
    await w.waitForTimeout(800);
    const doc = JSON.parse(fs.readFileSync("build/six.newspaper"));
    assert.equal(doc.screen.lpi, 65);
    assert(doc.screen.mirror && doc.pressOptions.controls);
    const { press } = require(
      process.env.FOLIO_BINARY
        ? path.join(
            path.dirname(process.env.FOLIO_BINARY),
            "resources/app/press.cjs",
          )
        : path.resolve("app/press.cjs"),
    );
    const dir = await press(fs.readFileSync("build/Proof.pdf"), null, false, {
      ...doc.pressOptions,
      screen: doc.screen,
      destination: path.resolve("build"),
      dpi: 300,
    });
    const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json")));
    assert.equal(m.files.length, 4);
    assert.equal(m.screen.lpi, 65);
    for (const name of m.files) {
      const buf = fs.readFileSync(path.join(dir, name));
      assert.equal(buf.readUInt32LE(18), 4650);
      assert.equal(buf.readUInt32LE(30), 6150);
    }
    console.log("Custom plate folder", dir);
    assert.deepEqual(errors, []);
    assert(!(await w.evaluate(() => document.body.dataset.err)));
    console.log(
      "Publisher, workspace, guides, type, phonetic input and custom TIFFs passed",
    );
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
