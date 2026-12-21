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
          "--use-fake-device-for-media-stream",
          "--user-data-dir=" + path.resolve("build/win-ai-" + process.pid),
          "--disable-gpu",
        ]
      : [
          "--no-sandbox",
          "--use-fake-device-for-media-stream",
          "--disable-gpu",
          "--ozone-platform=headless",
          "--user-data-dir=" +
            path.resolve("build/integration65-" + process.pid),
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
    const run = (d) => w.evaluate((d) => window.desktop.mayek("run", d), d);
    for (const [kind, name] of [
      ["script", "Mayek.html"],
      ["model", "model.bin"],
      ["voice", "voice.zip"],
    ]) {
      await file(path.join(process.env.FOLIO_PACKS || "build/pack65", name));
      console.log(
        await w.evaluate(
          (kind) => window.desktop.mayek("install", { kind, local: true }),
          kind,
        ),
      );
    }
    const word = await run({ op: "mayek", text: "মণিপুর" });
    console.log(word);
    assert(word.text.includes("ꯃ"));
    console.log(await run({ op: "bengali", text: word.text }));
    console.log(await run({ op: "latin", text: "manipur" }));
    console.log(
      await run({
        op: "check",
        text: "There are 50 people.",
        result: word.text,
      }),
    );
    const t = await run({
      op: "translate",
      text: "I live in Manipur. The newspaper is published every morning.",
    });
    console.log(t);
    assert(/[ꯀ-꯿]/.test(t.text));
    const wav = await run({ op: "speak", text: t.text, speaker: 0 });
    console.log("Speech bytes", wav.length);
    assert(wav.startsWith("UklGR"));
    const result = await w.evaluate(async (wav) => {
      const ctx = new OfflineAudioContext(1, 1, 16000),
        audio = await ctx.decodeAudioData(
          Uint8Array.from(atob(wav), (c) => c.charCodeAt(0)).buffer,
        );
      const buf = new Uint8Array(audio.getChannelData(0).buffer);
      let pcm = "";
      for (let i = 0; i < buf.length; i += 24576)
        pcm += btoa(String.fromCharCode(...buf.subarray(i, i + 24576)));
      return window.desktop.mayek("run", { op: "listen", pcm });
    }, wav);
    console.log("Transcript", result);
    assert(result.text);
    await btn("Mayek AI");
    await label("Mayek source").fill(
      "I live in Manipur. The newspaper is published every morning.",
    );
    await btn("Translate offline");
    await w.waitForFunction(
      () =>
        document
          .querySelector('[aria-label="Mayek result"]')
          .value.includes("ꯃ"),
      null,
      { timeout: 90000 },
    );
    await w.locator(".modal").screenshot({ path: "build/mayek65.png" });
    await btn("Voice");
    await label("Mayek result").fill("");
    await w.locator(".mayek65 input[type=file]").setInputFiles({
      name: "interview.wav",
      mimeType: "audio/wav",
      buffer: Buffer.from(wav, "base64"),
    });
    await w.getByText(/Transcript appended/).waitFor({ timeout: 90000 });
    assert(await label("Mayek result").inputValue());
    await btn("Narrate");
    await w
      .getByRole("button", { name: "Save WAV" })
      .waitFor({ timeout: 60000 });
    await label("Mayek result").fill("Edited");
    await w
      .getByRole("button", { name: "Save WAV" })
      .waitFor({ state: "hidden" });
    await w.evaluate(() => {
      const media = navigator.mediaDevices;
      const get = media.getUserMedia.bind(media);
      media.getUserMedia = async (options) => {
        media.getUserMedia = get;
        await new Promise((resolve) => {
          window.resumeMic = resolve;
        });
        window.fakeStream = await get(options);
        return window.fakeStream;
      };
    });
    await btn("Record microphone");
    await w
      .locator(".mayek65")
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    await w.evaluate(() => window.resumeMic());
    await w.getByText("Cancelled", { exact: true }).waitFor();
    assert(
      await w.evaluate(() =>
        window.fakeStream.getTracks().every((t) => t.readyState === "ended"),
      ),
    );
    await btn("Record microphone");
    await w.getByText("Stop and transcribe").waitFor();
    await w.waitForTimeout(1550);
    await btn("Stop and transcribe");
    await w
      .getByText(/No speech detected|Transcript appended/)
      .waitFor({ timeout: 60000 });
    console.log(
      "UI recording",
      await w.locator(".mayek65 [role=status]").innerText(),
    );
    await file("build");
    const folder = await w.evaluate(
      (t) => window.desktop.mayek("edition", { parts: [t, t], speaker: 1 }),
      word.text,
    );
    assert(
      fs
        .readFileSync(path.join(folder, "Issue.m3u8"), "utf8")
        .includes("0002.wav"),
    );
    await btn("Close");
    await w
      .locator(".main .frame[title=Article]")
      .first()
      .click({ force: true });
    await btn("Mayek AI");
    await label("Mayek result").fill("মণিপুর");
    await btn("Use in story draft");
    await btn("Apply text");
    await hide();
    await btn("Mayek AI");
    await btn("Edition");
    await btn("Prepare second edition");
    await btn("Open converted draft");
    await hide();
    await w
      .locator(".main .frame[title=Article]")
      .first()
      .click({ force: true });
    await btn("Mayek AI");
    assert.equal(await label("Mayek source").inputValue(), word.text);
    console.log("Second edition OK");
    assert.deepEqual(errors, []);
    console.log("Panel and WAV playlist checks passed");
  } finally {
    await app.evaluate(({ app }) => app.exit());
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
