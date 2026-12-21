// Optional AM screening of Ghostscript's uncompressed grayscale process planes.
// Read and write strips to keep peak memory independent of sheet length.
const fs = require("node:fs"),
  path = require("node:path");
function reader(fd) {
  function read(start, n) {
    const b = Buffer.alloc(n);
    if (fs.readSync(fd, b, 0, n, start) !== n)
      throw Error("Truncated separation");
    return b;
  }
  const head = read(0, 8);
  if (head.readUInt32LE() !== 0x2a4949)
    throw Error("Expected a little-endian classic TIFF");
  const first = head.readUInt32LE(4),
    tags = new Map();
  for (let i = 0, n = read(first, 2).readUInt16LE(); i < n; i++) {
    const row = read(first + 2 + i * 12, 12),
      id = row.readUInt16LE(),
      type = row.readUInt16LE(2),
      count = row.readUInt32LE(4);
    if (![256, 257, 258, 259, 262, 273, 278].includes(id)) continue;
    if (![3, 4].includes(type) || count > 2000000)
      throw Error("Unexpected TIFF strip layout");
    const size = type === 3 ? 2 : 4,
      raw =
        count * size <= 4
          ? row.subarray(8)
          : read(row.readUInt32LE(8), count * size);
    tags.set(
      id,
      Array.from({ length: count }, (_, k) => raw.readUIntLE(k * size, size)),
    );
  }
  const v = (k) => tags.get(k)?.[0],
    w = v(256),
    h = v(257);
  if (!w || !h || v(258) !== 8 || v(259) !== 1 || v(262) !== 1 || !v(278))
    throw Error("Expected uncompressed 8-bit grayscale");
  return {
    w,
    h,
    strip: v(278),
    read: (i) => read(tags.get(273)[i], Math.min(h - i * v(278), v(278)) * w),
  };
}
function header(w, h, dpi) {
  const entries = [
    [256, 4, w],
    [257, 4, h],
    [258, 3, 1],
    [259, 3, 1],
    [262, 3, 0],
    [266, 3, 1],
    [273, 4, 192],
    [277, 3, 1],
    [278, 4, h],
    [279, 4, Math.ceil(w / 8) * h],
    [282, 5, 176],
    [283, 5, 176],
    [296, 3, 2],
  ];
  const b = Buffer.alloc(192);
  b.writeUInt32LE(0x2a4949);
  b.writeUInt32LE(8, 4);
  b.writeUInt16LE(entries.length, 8);
  entries.forEach(([id, type, value], i) => {
    const k = 10 + 12 * i;
    b.writeUInt16LE(id, k);
    b.writeUInt16LE(type, k + 2);
    b.writeUInt32LE(1, k + 4);
    b.writeUInt32LE(value, k + 8);
  });
  b.writeUInt32LE(dpi, 176);
  b.writeUInt32LE(1, 180);
  return b;
}
function settings(s, dpi) {
  if (!s?.active) return null;
  const { lpi, angles, compensation, black, mirror, negative } = s;
  if (
    !Number.isInteger(lpi) ||
    lpi < 30 ||
    lpi > Math.min(250, dpi / 4) ||
    !Array.isArray(angles) ||
    angles.length !== 4 ||
    !angles.every((a) => Number.isFinite(a) && a >= 0 && a < 180) ||
    !Number.isFinite(compensation) ||
    Math.abs(compensation) > 25 ||
    !Number.isFinite(black) ||
    black < 0 ||
    black > 100
  )
    throw Error(
      "Check screening values. Use at least four device pixels per screen period.",
    );
  return {
    lpi,
    angles,
    compensation,
    black,
    mirror: !!mirror,
    negative: !!negative,
  };
}
async function screen(source, folder, s, dpi) {
  const list = fs
    .readdirSync(source)
    .filter((f) => f.includes("(") && f.endsWith(".tif"));
  if (
    !list.length ||
    list.some((f) => !/^sheet-\d+\((Cyan|Magenta|Yellow|Black)\)\.tif$/.test(f))
  )
    throw Error(
      "Custom screening requires process inks only. Convert spots first.",
    );
  const inkNames = ["Cyan", "Magenta", "Yellow", "Black"];
  const cos = Float64Array.from({ length: 4096 }, (_, i) =>
    Math.cos((2 * Math.PI * i) / 4096),
  );
  // Rank a round dot's threshold function to give proportional area coverage.
  const ranks = new Float64Array(4097);
  for (let a = 0; a < 4096; a += 16)
    for (let b = 0; b < 4096; b += 16)
      ranks[Math.round(2048 + 1024 * (cos[a] + cos[b]))] += 1 / 65536;
  for (let i = 1; i < ranks.length; i++) ranks[i] += ranks[i - 1];
  const vectors = s.angles.map((a) =>
    [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)].map(
      (x) => (4096 * x * s.lpi) / dpi,
    ),
  );
  for (const file of list.filter((f) => f.endsWith("(Cyan).tif"))) {
    const names = inkNames.map((ink) => file.replace("Cyan", ink)),
      fds = [];
    const open = (f, mode) => {
      const fd = fs.openSync(f, mode);
      fds.push(fd);
      return fd;
    };
    try {
      const planes = names.map((n) => reader(open(path.join(source, n), "r")));
      const { w, h, strip } = planes[0],
        stride = Math.ceil(w / 8);
      if (planes.some((p) => p.w !== w || p.h !== h || p.strip !== strip))
        throw Error("Mismatched plates");
      const out = names.map((n) => open(path.join(folder, n), "wx"));
      for (const fd of out) fs.writeFileSync(fd, header(w, h, dpi));
      for (let y = 0; y < h; y += strip) {
        const rows = Math.min(strip, h - y),
          channels = planes.map((p) => p.read(y / strip));
        for (let c = 0; c < 4; c++) {
          const bits = Buffer.alloc(rows * stride),
            [dx, dy] = vectors[c];
          for (let r = 0; r < rows; r++)
            for (let x = 0; x < w; x++) {
              const j = r * w + (s.mirror ? w - 1 - x : x);
              let t = 1 - channels[c][j] / 255;
              if (s.black) {
                const common =
                  (Math.min(
                    255 - channels[0][j],
                    255 - channels[1][j],
                    255 - channels[2][j],
                    channels[3][j],
                  ) *
                    s.black) /
                  25500;
                t += c === 3 ? common : -common;
              }
              t -= s.compensation * 0.04 * t * (1 - t);
              const v =
                cos[Math.floor(dx * x + dy * (r + y)) & 4095] +
                cos[Math.floor(dx * (r + y) - dy * x) & 4095];
              if (t >= ranks[Math.round(2048 - 1024 * v)] !== s.negative)
                bits[r * stride + (x >> 3)] |= 128 >> (x & 7);
            }
          fs.writeFileSync(out[c], bits);
        }
        if ((y / strip) % 16 === 0)
          await new Promise((resolve) => setImmediate(resolve));
      }
    } finally {
      for (const fd of fds) fs.closeSync(fd);
    }
  }
}
module.exports = { settings, screen };
