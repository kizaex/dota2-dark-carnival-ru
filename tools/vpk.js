// Чтение Source 2 VPK (v1/v2): список файлов и извлечение.
// node vpk.js <pak01_dir.vpk> list <подстрока>
// node vpk.js <pak01_dir.vpk> extract <путь внутри пака> <файл назначения>
const fs = require("fs");
const path = require("path");

const dirFile = process.argv[2];
const mode = process.argv[3];

const buf = fs.readFileSync(dirFile);
if (buf.readUInt32LE(0) !== 0x55aa1234) throw new Error("не VPK: " + dirFile);
const ver = buf.readUInt32LE(4);
const treeSize = buf.readUInt32LE(8);
const hdrLen = ver === 1 ? 12 : 28;

let p = hdrLen;
const end = hdrLen + treeSize;

function cstr() {
  const s = p;
  while (buf[p] !== 0) p++;
  const out = buf.toString("utf8", s, p);
  p++;
  return out;
}

const entries = [];
while (p < end) {
  const ext = cstr();
  if (ext === "") break;
  const nodes = [];
  while (true) {
    const dirPath = cstr();
    if (dirPath === "") break;
    while (true) {
      const name = cstr();
      if (name === "") break;
      const crc = buf.readUInt32LE(p);
      const preload = buf.readUInt16LE(p + 4);
      const arch = buf.readUInt16LE(p + 6);
      const off = buf.readUInt32LE(p + 8);
      const len = buf.readUInt32LE(p + 12);
      p += 16;
      const term = buf.readUInt16LE(p);
      p += 2;
      if (term !== 0xffff) throw new Error("битый индекс VPK у " + name);
      const preloadBytes = preload ? buf.subarray(p, p + preload) : null;
      p += preload;
      const full = (dirPath ? dirPath + "/" : "") + name + (ext ? "." + ext : "");
      entries.push({ full, crc, arch, off, len, preloadBytes });
    }
  }
}

if (mode === "list") {
  const sub = (process.argv[4] || "").toLowerCase();
  for (const e of entries) if (e.full.toLowerCase().includes(sub)) console.log(e.full);
} else if (mode === "extract") {
  const want = process.argv[4].toLowerCase();
  const dst = process.argv[5];
  const e = entries.find((x) => x.full.toLowerCase() === want);
  if (!e) { console.error("не найдено: " + want); process.exit(1); }
  const base = path.dirname(dirFile);
  const stem = path.basename(dirFile, "_dir.vpk");
  let data;
  if (e.preloadBytes && e.len === 0 && e.arch === 0) {
    data = e.preloadBytes;
  } else {
    const af = e.arch === 0x7fff ? null : path.join(base, stem + "_" + String(e.arch).padStart(3, "0") + ".vpk");
    if (!af) throw new Error("встроенные данные");
    const fd = fs.openSync(af, "r");
    data = Buffer.alloc(e.len + (e.preloadBytes ? e.preloadBytes.length : 0));
    fs.readSync(fd, data, e.preloadBytes ? e.preloadBytes.length : 0, e.len, e.off);
    fs.closeSync(fd);
    if (e.preloadBytes) e.preloadBytes.copy(data, 0);
  }
  fs.writeFileSync(dst, data);
  console.log("извлечено: " + e.full + " -> " + dst + " (" + data.length + " байт)");
}
