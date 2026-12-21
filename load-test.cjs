const { _electron } = require("playwright-core"),
  path = require("path"),
  assert = require("assert"),
  fs = require("fs");
(async () => {
  const app = await _electron.launch({
    executablePath:
      process.env.FOLIO_BINARY || path.resolve("build/linux/electron"),
    args: process.env.FOLIO_BINARY
      ? ["--user-data-dir=" + path.resolve("build/win-load"), "--disable-gpu"]
      : [
          "--no-sandbox",
          "--disable-gpu",
          "--ozone-platform=headless",
          "--user-data-dir=" + path.resolve("build/load-test-" + process.pid),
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
    const { randomUUID } = require("node:crypto");
    const d = JSON.parse(fs.readFileSync("docs/Sample.newspaper"));
    const sample = d.pages[0];
    const count = process.env.FOLIO_PHOTO_TEST ? 100 : 48;
    d.pages = Array.from({ length: count }, (_, i) => ({
      ...sample,
      id: randomUUID(),
      label: "Sample " + (i + 1),
      frames: sample.frames.map((f) => ({ ...f, id: randomUUID(), next: "" })),
    }));
    if (count === 100) {
      for (let i = 0; i < count; i++) {
        const key = "load" + i;
        d.assets[key] = await w.evaluate((i) => {
          const c = document.createElement("canvas");
          c.width = 2400;
          c.height = 1600;
          const ctx = c.getContext("2d");
          let v = i + 1;
          for (let j = 0; j < 6000; j++) {
            v = (v * 16807) % 2147483647;
            ctx.fillStyle = "hsl(" + (v % 360) + " 55% 55%)";
            ctx.fillRect(v % 2400, (v >> 8) % 1600, 50, 50);
          }
          ctx.font = "bold 120px serif";
          ctx.fillStyle = "black";
          ctx.fillText("Folio " + i, 250, 600);
          return c.toDataURL("image/jpeg", 0.72);
        }, i);
        const photo = d.pages[i].frames.find((f) => f.kind === "Photo");
        assert(photo);
        Object.assign(photo, { photo: key, iw: 2400, ih: 1600 });
      }
    }
    fs.writeFileSync("build/large.newspaper", JSON.stringify(d));
    await file("build/large.newspaper");
    const start = Date.now();
    await w.keyboard.press("Control+o");
    await w
      .locator(".thumb")
      .nth(count - 1)
      .waitFor({ state: "attached", timeout: 90000 });
    const open = Date.now();
    await w.locator(".thumb").last().click();
    await w
      .getByText("Page " + count + " of " + count, { exact: true })
      .waitFor();
    const jump = Date.now();
    if (count === 100)
      await w
        .locator(".main img")
        .first()
        .evaluate((img) => img.decode());
    await btn("Production desk");
    await btn("Press room");
    await w.screenshot({
      path: count === 100 ? "build/load100.png" : "build/desk5.png",
    });
    console.log({
      pages: d.pages.length,
      frames: count * sample.frames.length,
      openMs: open - start,
      jumpMs: jump - open,
    });
    assert.deepEqual(errors, []);
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
