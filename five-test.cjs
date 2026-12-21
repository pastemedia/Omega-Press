const { ledger } = require("./app/ledger.cjs"),
  { allowed } = require("./app/access.cjs");
const { _electron } = require("playwright-core"),
  path = require("path"),
  assert = require("assert"),
  fs = require("fs");
(async () => {
  const app = await _electron.launch({
    executablePath:
      process.env.FOLIO_BINARY || path.resolve("build/linux/electron"),
    args: process.env.FOLIO_BINARY
      ? ["--user-data-dir=" + path.resolve("build/win-five"), "--disable-gpu"]
      : [
          "--no-sandbox",
          "--disable-gpu",
          "--ozone-platform=headless",
          "--user-data-dir=" + path.resolve("build/five-test-" + process.pid),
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
    const db = ledger(":memory:", { pages: [{ id: "p" }], assets: {} });
    for (let i = 0; i < 42; i++)
      db.save(
        { pages: [{ id: "p", i }], assets: { a: String(i) }, title: String(i) },
        "chief",
      );
    assert.equal(db.restore(4).pages[0].i, 2);
    assert.equal(db.restore().assets.a, "41");
    db.close();
    const d = { pages: [{ frames: [{ kind: "Text", id: "a", text: "a" }] }] };
    const next = structuredClone(d);
    next.pages[0].frames[0].text = "b";
    assert(allowed("reporter", d, next));
    next.pages[0].frames[0].x = 20;
    assert(!allowed("reporter", d, next));
    assert(allowed("sub-editor", d, next));
    next.pages[0].sealed = true;
    assert(!allowed("editor", d, next));
    assert(allowed("chief", d, next));
    await btn("Production desk");
    await label("Story title").fill("A new edition for Imphal");
    await label("News copy").fill(
      "Local reporting brings our community together. ".repeat(700),
    );
    await btn("Submit for review");
    await w.locator(".desk5 summary").click();
    await btn("Revise story");
    await label("Story title").fill("Imphal desk report");
    await btn("Save revised story");
    await btn("Approve story");
    await btn("Paginate approved stories");
    await hide();
    await file("build/paginated.newspaper");
    await btn("Save");
    await w.waitForTimeout(600);
    const issue = JSON.parse(fs.readFileSync("build/paginated.newspaper"));
    assert(issue.pages.length >= 4);
    const elapsed = await w.evaluate(async (issue) => {
      const start = performance.now();
      const large = {
        ...issue,
        pages: Array.from({ length: 48 }, (_, i) => ({
          ...issue.pages[0],
          id: crypto.randomUUID(),
          frames: issue.pages[0].frames.map((f) => ({
            ...f,
            next: "",
            id: crypto.randomUUID(),
          })),
        })),
      };
      await window.desktop.checkpoint(JSON.stringify(large));
      return performance.now() - start;
    }, issue);
    console.log("48-page checkpoint ms", elapsed);
    assert(issue.pages[2].frames.at(-1).next);
    assert.equal(issue.queue[0].state, "Placed");
    await btn("Production desk");
    await btn("Editions");
    await btn("Approve and lock page");
    await btn("Unlock page");
    await btn("Press room");
    await file("build/preflight5.json");
    await btn("Save preflight report");
    await w.getByText("Report saved").waitFor();
    assert.equal(
      JSON.parse(fs.readFileSync("build/preflight5.json")).pages.length,
      issue.pages.length,
    );
    await file("build/social5.png");
    await btn("Save Instagram proof · 1080 × 1350");
    await hide();
    const png = fs.readFileSync("build/social5.png");
    assert.equal(png.readUInt32BE(16), 1080);
    assert.equal(png.readUInt32BE(20), 1350);
    const pressModule = process.env.FOLIO_BINARY
      ? path.join(
          path.dirname(process.env.FOLIO_BINARY),
          "resources",
          "app",
          "press.cjs",
        )
      : path.resolve("app/press.cjs");
    const { press } = require(pressModule),
      proof = fs.readFileSync("build/Proof.pdf");
    fs.writeFileSync(
      "build/x1.pdf",
      await press(proof, null, false, { x1: true }),
    );
    const { PDFDocument, PDFName } = require("pdf-lib");
    const marked = await PDFDocument.load(
      await press(proof, null, false, { x1: true, marks: true }),
    );
    const sheet = marked.getPage(0);
    assert.equal(sheet.getTrimBox().x, 18);
    assert.equal(sheet.getTrimBox().width, 1080);
    assert.equal(sheet.getWidth(), 1116);
    assert(!sheet.node.has(PDFName.of("ArtBox")));
    for (const composite of [true, false]) {
      const out = await press(proof, null, false, {
        composite,
        dpi: 300,
        trap: 1,
        destination: path.resolve("build"),
      });
      const manifest = JSON.parse(
        fs.readFileSync(path.join(out, "manifest.json")),
      );
      assert(manifest.files.length >= (composite ? 1 : 4));
      console.log(manifest.device, out);
    }
    assert.deepEqual(errors, []);
    assert(!(await w.evaluate(() => document.body.dataset.err)));
    console.log(
      "5.0 queue, pagination, locks, roles, SQLite, report, social, PDF/X-1a and TIFF passed",
    );
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
