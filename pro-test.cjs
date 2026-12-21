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

    await w.evaluate(() => {
      window.confirm = () => true;
      window.alert = (s) => {
        document.body.dataset.err = s;
      };
    });
    w.setDefaultTimeout(30000);
    await file("pro/Press-proof.pdf");
    await btn("Export PDF");
    await w.locator('[aria-label="PDF standard"]').selectOption("press");
    await btn("Export all pages");
    await w.locator(".veil").waitFor({ state: "hidden", timeout: 30000 });
    assert(!(await w.evaluate(() => document.body.dataset.err)));
    await btn("Plate preview");
    await w.locator(".plate").waitFor({ timeout: 30000 });
    await btn("Black");
    await w.waitForTimeout(300);
    await w.screenshot({ path: "build/black.png" });
    await btn("Total ink");
    await w.locator(".inkStats").waitFor();
    console.log(await w.locator(".inkStats").innerText());
    await w.screenshot({ path: "build/ink.png" });
    await btn("Close");
    await btn("Export PDF");
    await w.getByLabel("Use K only", { exact: false }).check();
    await btn("Preview plates");
    await btn("Total ink");
    await w.locator(".inkStats").waitFor();
    console.log("K neutrals", await w.locator(".inkStats").innerText());
    await w.screenshot({ path: "build/ink-after.png" });
    await btn("Close");
    await file("build/neutral.pdf");
    await btn("Export PDF");
    await btn("Current page");
    await w.locator(".veil").waitFor({ state: "hidden" });
    await w.getByLabel("Article line grid").selectOption("14");
    await btn("Guides");
    assert(await w.locator(".lineguide").count());
    await w.getByLabel("Article line grid").selectOption("0");
    await btn("Guides");
    console.log("PDF/X and plates OK");
    await btn("SHREE proof");
    console.log(await w.locator(".reading").innerText());
    assert((await w.locator(".reading").innerText()) === "ইম্ফাল");
    await btn("Close");
    await btn("Newsroom");
    await w.locator('[placeholder="Assigned editor"]').first().fill("Desk 1");
    await btn("Done");
    await btn("Master pages");
    await w.locator('[placeholder="Master name"]').fill("Daily");
    await btn("Create master");
    await btn("Close");
    await btn("Add page");
    await btn("Blank page");
    await btn("Master pages");
    await btn("Apply here");
    assert((await w.locator(".main").innerText()).includes("The Imphal Post"));
    await btn("Ad calculator");
    await btn("Place ad frame at bottom right");
    assert(await w.locator('.main [title="Advertisement"]').count());
    await w
      .locator("input[type=file]")
      .first()
      .setInputFiles("build/photo.tif");
    await w.waitForTimeout(300);
    await btn("Auto enhance");
    await w.waitForTimeout(400);
    await btn("Text");
    await btn("Edit story");
    await w
      .locator("textarea")
      .fill(
        "A new library opens its doors. The new library will open in Imphal.",
      );
    await btn("AI headlines");
    await btn("Suggest from copy");
    await btn("A new library opens its doors");
    await btn("Fit headline");
    await btn("Auto layout");
    const { zipSync, strToU8 } = require("fflate");
    const content = "Local news for readers. ".repeat(1900);
    const docx = zipSync({
      "word/document.xml": strToU8(
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Front headline</w:t></w:r></w:p><w:p><w:r><w:t>' +
          content +
          "</w:t></w:r></w:p></w:body></w:document>",
      ),
    });
    await w
      .locator(".modal input[type=file]")
      .first()
      .setInputFiles({
        name: "test.docx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        buffer: Buffer.from(docx),
      });
    await w.waitForTimeout(200);
    assert(
      (await w.locator("textarea").inputValue()).includes("Front headline"),
    );
    await w
      .locator(".modal input[type=file]")
      .last()
      .setInputFiles("build/icon.png");
    await btn("Append composed pages");
    await btn("Fit page copy");
    assert((await w.locator(".main .jump.to").innerText()).includes("page 5"));
    await btn("Move page earlier");
    assert((await w.locator(".main .jump.to").innerText()).includes("page 5"));
    await btn("Move page later");
    await w.locator(".thumb").nth(4).click();
    assert(
      (await w.locator(".main .jump").first().innerText()).includes("page 4"),
    );
    await btn("Move page later");
    await w.locator(".thumb").nth(3).click();
    assert((await w.locator(".main .jump.to").innerText()).includes("page 6"));
    await w.locator(".thumb").nth(5).click();
    await btn("Move page earlier");
    await w.locator(".thumb").nth(3).click();
    await btn("Delete");
    await file("build/surviving.newspaper");
    await btn("Save");
    await w.waitForTimeout(450);
    const saved = JSON.parse(fs.readFileSync("build/surviving.newspaper"));
    assert(saved.pages[3].frames.some((a) => a.text === content.trim()));
    await btn("Undo");
    console.log("Linked article deletion recovery and jump lines OK");
    await file("build/workflow.newspaper");
    await w.keyboard.press("Control+Shift+s");
    await w.waitForTimeout(350);
    const issue = JSON.parse(fs.readFileSync("build/workflow.newspaper"));
    assert(
      issue.pages[0].owner === "Desk 1" &&
        issue.pages[1].master === issue.masters[0].id,
    );
    assert(issue.pages.length >= 5);
    assert(issue.pages[3].frames.some((a) => a.kind === "Photo"));
    assert(
      issue.pages[1].frames.some(
        (a) => a.text === "A new library opens its doors",
      ),
    );
    console.log("Pages", issue.pages.length);
    fs.appendFileSync("build/workflow.newspaper", " ");
    await btn("Save");
    await w.waitForTimeout(300);
    const msg = await w.evaluate(() => document.body.dataset.err);
    console.log(msg);
    assert(msg.includes("Another editor"));
    assert.deepEqual(errors, []);
    console.log("PRO TESTS OK");
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
