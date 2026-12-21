// Runs in a sandboxed, offline Folio partition with no Node or disk access.
(() => {
  let model, recognizer, narrator;
  const bytes = async (name) => {
    const r = await fetch(name);
    if (!r.ok) throw Error("Missing or invalid " + name);
    return new Uint8Array(await r.arrayBuffer());
  };
  function call(engine, mode, input) {
    const ptr = engine.reserve(input.byteLength);
    if (!ptr) throw Error("Mayek ran out of memory");
    new Uint8Array(engine.memory.buffer, ptr, input.length).set(input);
    const n = engine.process(mode);
    return JSON.parse(
      new TextDecoder().decode(
        new Uint8Array(engine.memory.buffer, engine.response(), n),
      ),
    );
  }
  async function translate(text) {
    if (!model) {
      const engine = (await WebAssembly.instantiate(await bytes("engine.wasm")))
        .instance.exports;
      const loaded = call(engine, 0, await bytes("model.bin"));
      if (!loaded.id) throw Error("Could not initialise Mayek AI");
      model = engine;
    }
    function part(s) {
      if (!s.trim()) return s;
      if (s.length <= 400) {
        const answer = call(model, 1, new TextEncoder().encode(s.trim()));
        if (answer.text && !answer.error)
          return s.replace(s.trim(), () => answer.text);
        if (answer.error !== "Split")
          throw Error(
            "Mayek could not translate a passage. Check the original.",
          );
      }
      let cut = s.lastIndexOf(" ", Math.min(380, Math.floor(s.length / 2)));
      if (cut < 1) cut = s.indexOf(" ", 1);
      if (cut < 1 || cut >= 400)
        throw Error("Split long words or sentences first");
      return part(s.slice(0, cut)) + " " + part(s.slice(cut + 1));
    }
    return text
      .split(/(\n+|(?<=[.!?])\s+)/u)
      .map(part)
      .join("");
  }
  function job(w, data) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      w.onerror = (e) => reject(Error(e.message || "Voice runtime failed"));
      w.onmessage = ({ data: d }) => {
        if (d.error) return reject(Error(d.error));
        if (d.status) return;
        if (d.chunk) {
          chunks.push(d.chunk);
          return;
        }
        resolve(d.done ? chunks : d);
      };
      w.postMessage(data);
    });
  }
  function wav(chunks) {
    if (!chunks.length) throw Error("Nothing to narrate");
    const length = chunks.reduce((sum, x) => sum + x.length + 5500, 0);
    const b = new ArrayBuffer(44 + length * 2),
      v = new DataView(b);
    for (const [i, s] of [
      [0, "RIFF"],
      [8, "WAVEfmt "],
      [36, "data"],
    ])
      for (let n = 0; n < s.length; n++) v.setUint8(i + n, s.charCodeAt(n));
    for (const [i, n] of [
      [4, b.byteLength - 8],
      [16, 16],
      [24, 22050],
      [28, 44100],
      [40, length * 2],
    ])
      v.setUint32(i, n, true);
    for (const [i, n] of [
      [20, 1],
      [22, 1],
      [32, 2],
      [34, 16],
    ])
      v.setUint16(i, n, true);
    let start = 0;
    const samples = new Int16Array(b, 44);
    for (const c of chunks) {
      samples.set(c, start);
      start += c.length + 5500;
    }
    const u = new Uint8Array(b);
    let raw = "";
    for (let i = 0; i < u.length; i += 24576)
      raw += btoa(String.fromCharCode(...u.subarray(i, i + 24576)));
    return raw;
  }
  const convert = (op, text) =>
    op === "mayek"
      ? bengaliToMayek(text)
      : op === "latin"
        ? latinToMayek(text)
        : mayekToBengali(text);
  window.runFolio = async (d) => {
    if (d.op === "translate") {
      const m = await translate(d.text);
      return {
        text: d.bengali ? mayekToBengali(m) : m,
        warning: grammarCheck(d.text, m),
      };
    }
    if (d.op === "check") return grammarCheck(d.text, bengaliToMayek(d.result));
    if (d.op === "batch") return d.items.map((t) => convert(d.target, t));
    if (["mayek", "bengali", "latin"].includes(d.op))
      return { text: convert(d.op, d.text) };
    if (d.op === "speak") {
      const lines = segments(prepare(d.text, {}));
      narrator ??= new Worker("speech.js");
      return wav(
        await job(narrator, {
          lines,
          speaker: d.speaker === 1 ? 1 : 0,
          speed: 1,
          pitch: 1,
          volume: 0.9,
          natural: true,
          pause: 250,
        }),
      );
    }
    if (d.op === "listen") {
      const pcm = new Float32Array(
        Uint8Array.from(atob(d.pcm), (c) => c.charCodeAt(0)).buffer,
      );
      recognizer ??= new Worker("recognize.js");
      const r = await job(recognizer, { pcm, adapt: false });
      return {
        text: d.bengali ? adaptedScript(r.raw, "bengali") : r.raw,
        uncertain: !r.clear || r.score < 0.8,
      };
    }
    throw Error("Unknown engine action");
  };
})();
