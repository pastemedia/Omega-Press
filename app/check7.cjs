const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const hash = (data) => crypto.createHash("sha256").update(data).digest("hex");
function icc(file) {
  const data = fs.readFileSync(file);
  if (
    data.length < 132 ||
    data.readUInt32BE(0) !== data.length ||
    data.toString("ascii", 36, 40) !== "acsp" ||
    data.toString("ascii", 16, 20) !== "CMYK" ||
    data.toString("ascii", 12, 16) !== "prtr"
  )
    throw Error("Select a CMYK printer ICC profile.");
  const tags = data.readUInt32BE(128);
  if (tags > 4096 || 132 + tags * 12 > data.length)
    throw Error("Invalid ICC directory");
  for (let i = 132; i < 132 + tags * 12; i += 12)
    if (data.readUInt32BE(i + 4) + data.readUInt32BE(i + 8) > data.length)
      throw Error("Truncated ICC tag");
  return {
    profile: path.basename(file),
    version: data[8] + "." + (data[9] >> 4),
    tags,
    sha256: hash(data),
  };
}
module.exports = { icc, hash };
