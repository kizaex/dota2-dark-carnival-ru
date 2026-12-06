// Сборка Source 2 VPK v2 из папки: node vpk_pack.js <папка-с-файлами> <базовый-путь-вывода>
// Создаёт <base>_dir.vpk и <base>_000.vpk. Без MD5/подписи (как у модовых паков).
const fs = require("fs");
const path = require("path");

const srcDir = process.argv[2];
const outBase = process.argv[3];

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

// разбиваем пути: ext + dir + name
const entries = [];
for (const file of walk(srcDir)) {
  const rel = path.relative(srcDir, file).split(path.sep).join("/");
  const slash = rel.lastIndexOf("/");
  const dirPath = slash >= 0 ? rel.slice(0, slash) : "";
  const baseName = rel.slice(slash + 1);
  const dot = baseName.lastIndexOf(".");
  const ext = dot > 0 ? baseName.slice(dot + 1) : "";
  const name = dot > 0 ? baseName.slice(0, dot) : baseName;
  entries.push({ dirPath, name, ext, data: fs.readFileSync(file) });
}
entries.sort((a, b) =>
  a.ext < b.ext ? -1 : a.ext > b.ext ? 1 :
  a.dirPath < b.dirPath ? -1 : a.dirPath > b.dirPath ? 1 :
  a.name < b.name ? -1 : a.name > b.name ? 1 : 0
);

// данные в _000, смещения
const dataChunks = [];
let offset = 0;
for (const e of entries) {
  e.crc = crc32(e.data);
  e.offset = offset;
  e.len = e.data.length;
  dataChunks.push(e.data);
  offset += e.data.length;
}

// дерево
const str = [];
const b = [];
function pushStr(s) { const buf = Buffer.from(s + "\0", "utf8"); b.push(buf); }
function u32(n) { const buf = Buffer.alloc(4); buf.writeUInt32LE(n >>> 0); b.push(buf); }
function u16(n) { const buf = Buffer.alloc(2); buf.writeUInt16LE(n); b.push(buf); }

let i = 0;
while (i < entries.length) {
  const ext = entries[i].ext;
  pushStr(ext);
  let j = i;
  while (j < entries.length && entries[j].ext === ext) {
    const dirPath = entries[j].dirPath;
    pushStr(dirPath);
    let k = j;
    while (k < entries.length && entries[k].ext === ext && entries[k].dirPath === dirPath) {
      const e = entries[k];
      pushStr(e.name);
      u32(e.crc); u16(0); u16(0); u32(e.offset); u32(e.len); u16(0xffff);
      k++;
    }
    pushStr("");
    j = k;
  }
  pushStr("");
  i = j;
}
pushStr("");

const tree = Buffer.concat(b);
const header = Buffer.alloc(28);
header.writeUInt32LE(0x55aa1234, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(tree.length, 8);
header.writeUInt32LE(0, 12);
header.writeUInt32LE(0, 16);
header.writeUInt32LE(0, 20);
header.writeUInt32LE(0, 24);

fs.mkdirSync(path.dirname(outBase), { recursive: true });
fs.writeFileSync(outBase + "_dir.vpk", Buffer.concat([header, tree]));
fs.writeFileSync(outBase + "_000.vpk", Buffer.concat(dataChunks));
console.log("файлов: " + entries.length + ", данных: " + offset + " байт");
for (const e of entries) console.log("  " + (e.dirPath ? e.dirPath + "/" : "") + e.name + "." + e.ext + "  " + e.len);
