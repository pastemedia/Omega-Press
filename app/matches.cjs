const { parentPort, workerData } = require("node:worker_threads");
try {
  const { pattern, text } = workerData,
    found = [];
  for (const m of text.matchAll(new RegExp(pattern, "gu"))) {
    if (!m[0]) throw Error("Use a non-empty match");
    if (found.length >= 1000) throw Error("Limit each run to 1,000 matches");
    found.push([m.index, m.index + m[0].length]);
  }
  parentPort.postMessage({ found });
} catch (e) {
  parentPort.postMessage({ error: e.message });
}
