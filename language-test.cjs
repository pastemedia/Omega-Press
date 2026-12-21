// Test the real renderer's input checks without installing fonts or using customer copy.
const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");
const path = require("node:path");
const output = path.resolve("build/check-language.cjs");
buildSync({
  stdin: {
    resolveDir: process.cwd(),
    contents:
      'export {convert} from "./src/desk"; export {review,composeRun} from "./src/language"',
  },
  platform: "node",
  format: "cjs",
  bundle: true,
  outfile: output,
});
global.document = {
  createElement: () => ({ style: {} }),
  body: { append() {} },
};
const { convert, review, composeRun } = require(output);
const font = "SHREE-MAN7-TEST";
const sample = JSON.stringify({
  font,
  source: "Synthetic unit test only",
  pairs: { a: "ম", ab: "ই", b: "ꯃ" },
});
assert.equal(convert("ab b", font, sample), "ই ꯃ");
assert.throws(() => convert("abc", font, sample), /Unmapped/);
assert.throws(() => convert("ab", "SHREE-MAN7-0552", sample), /matching/);
assert(review("ꯃꯅꯤ", { dictionary: "ꯃꯅꯨ" }).some((v) => v.replace === "ꯃꯅꯨ"));
assert(!review("ꯃꯅꯤ", { dictionary: "ꯃꯅꯨ ꯃꯅꯥ" }).some((v) => v.replace));
assert(review("ইꯃ", {}).some((v) => v.reason === "Mixed scripts"));
assert.equal(
  composeRun(
    "ইম",
    { font: "Noto Serif Bengali", hyphenate: true },
    { dictionary: "ই|ম" },
  ),
  "ই\u00adম",
);
console.log(
  "Synthetic mapping, unknown glyph rejection, dictionary ambiguity and script checks passed",
);
