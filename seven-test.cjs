const { _electron } = require("playwright-core"),
  path = require("path"),
  assert = require("assert"),
  fs = require("fs");
(async () => {
  const app = await _electron.launch({
    executablePath:
      process.env.FOLIO_BINARY || path.resolve("build/linux/electron"),
    args: process.env.FOLIO_BINARY
      ? ["--user-data-dir=" + path.resolve("build/win-seven"), "--disable-gpu"]
      : [
          "--no-sandbox",
          "--disable-gpu",
          "--ozone-platform=headless",
          "--user-data-dir=" + path.resolve("build/seven-test-" + process.pid),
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
    const lab = (name) =>
      w.locator(".lab7").getByRole("button", { name, exact: true }).click();
    await btn("Production desk");
    await label("Story title").fill("Imphal desk report");
    await label("News copy").fill("The library opens on Sunday. ".repeat(50));
    await btn("Submit for review");
    await w.locator(".desk5 summary").click();
    await btn("Approve story");
    await btn("Close");
    await btn("Edition lab");
    await app.evaluate(() => {
      const request = globalThis.fetch;
      globalThis.fetch = async (url, opts) => {
        if (String(url) !== "http://127.0.0.1:11434/api/generate")
          return request(url, opts);
        const prompt = JSON.parse(opts.body).prompt;
        return Response.json({
          response: prompt.startsWith("Order")
            ? "[0]"
            : JSON.stringify({ headline: "New titles", accent: "#124565" }),
        });
      };
    });
    await label("Local Ollama model").fill("test-model");
    await lab("Rank and compose with AI");
    await w.locator(".proof7 svg").waitFor();
    await lab("Compose in order");
    await lab("Append draft pages");
    await hide();
    await w
      .locator(".main .frame[title=Article]")
      .first()
      .click({ force: true });
    await btn("Edition lab");
    await lab("Type");
    await lab("Optimize paragraph spacing");
    await hide();
    await btn("Edition lab");
    await lab("Workspace");
    await lab("Save workspace");
    await lab("Restore Print");
    await hide();
    await btn("Edition lab");
    await lab("Press");
    await lab("Check ICC header");
    await w
      .locator(".lab7 [role=status]")
      .filter({ hasText: "sha256" })
      .waitFor();
    await lab("Artwork");
    await lab("Insert editable vector");
    await hide();
    await w
      .locator(".main .frame[title=Burst]")
      .first()
      .waitFor({ state: "attached" });
    await btn("Edition lab");
    await lab("Advertising");
    await label("Advertiser or headline").fill("Imphal Books");
    await label("Approved offer and contact details").fill(
      "New titles available this weekend.",
    );
    await lab("Suggest design with AI");
    await w.getByText("Review the suggested heading and colour.").waitFor();
    assert.equal(
      await label("Advertiser or headline").inputValue(),
      "New titles",
    );
    await label("Advertiser or headline").fill("Imphal Books");
    await lab("Preview ad");
    await w.locator(".proof7 svg").waitFor();
    await w.locator(".modal").screenshot({ path: "build/lab7.png" });
    await lab("Append draft pages");
    await hide();
    await w
      .locator(".main .frame[title=Advertiser]")
      .first()
      .waitFor({ state: "attached" });
    await w.screenshot({ path: "build/ad7.png" });
    assert.deepEqual(errors, []);
    console.log("7.0 workspace, ICC, editable vectors and display ads passed");
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
