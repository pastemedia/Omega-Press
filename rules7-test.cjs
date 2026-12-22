const assert = require("node:assert/strict"),
  { merge } = require("./app/shared.cjs");
const base = {
  version: 1,
  pages: [
    {
      id: "p",
      frames: [{ id: "x", kind: "Text", text: "First\nMiddle\nLast" }],
    },
  ],
  queue: [],
};
const local = structuredClone(base),
  remote = structuredClone(base);
local.pages[0].frames[0].text = "One\nMiddle\nThree";
remote.pages[0].frames[0].text = "First\nTwo\nLast";
local.queue.push({ id: "a" });
remote.queue.push({ id: "b" });
const out = merge(base, local, remote);
assert.equal(out.pages[0].frames[0].text, "One\nTwo\nThree");
assert.equal(out.queue.length, 2);
remote.pages[0].frames[0].text = "Other\nTwo\nLast";
assert.throws(() => merge(base, local, remote), /Concurrent/);
require("esbuild").buildSync({
  entryPoints: ["src/seven.ts"],
  platform: "node",
  bundle: true,
  outfile: "build/seven-check.cjs",
});
global.document = {
  createElement: () => ({ style: {} }),
  body: { append() {} },
};
const { verified, limitInk, plan } = require("./build/seven-check.cjs");
const font = "SHREE-MAN7-0550",
  mapping = {
    font,
    source: "Synthetic fixture",
    pairs: { a: "ম", b: "ন" },
    tests: [["ab", "মন"]],
  };
assert.equal(verified("ba", font, JSON.stringify(mapping)), "নম");
assert.throws(
  () =>
    verified("ba", font, JSON.stringify({ ...mapping, tests: [["a", "ম"]] })),
  /every mapping/,
);
assert.throws(
  () =>
    verified("ba", font, JSON.stringify({ ...mapping, tests: [["ab", "নম"]] })),
  /failed/,
);
assert.deepEqual(limitInk([80, 80, 80, 90], 240), [50, 50, 50, 90]);
assert.throws(
  () => plan({ queue: [{ state: "Approved" }] }, [2]),
  /exactly once/,
);
console.log(
  "Paragraph and queue merge, conflicts, mapping coverage, ink and AI order checks passed",
);
