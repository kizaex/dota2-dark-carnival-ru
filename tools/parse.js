const fs = require('fs');
const path = require('path');

const re = /^\s*"((?:[^"\\]|\\.)*)"\s*"((?:[^"\\]|\\.)*)"\s*$/;

function parse(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const rows = [];
  let section = 'General';
  for (const line of text.split(/\r?\n/)) {
    const c = line.match(/^\s*\/\/\s*(.+)$/);
    if (c) { section = c[1].trim(); continue; }
    const m = line.match(re);
    if (m) rows.push({ section, key: m[1], value: m[2] });
  }
  return rows;
}

const base = path.join(__dirname, '..');
const gm = parse(path.join(base, 'src', 'dark_carnival_game_mode_english.txt'));
const nv = parse(path.join(base, 'src', 'novels_darkcarnival_english.txt'));

fs.writeFileSync(path.join(base, 'work', 'gm.json'), JSON.stringify(gm, null, 0));
fs.writeFileSync(path.join(base, 'work', 'nv.json'), JSON.stringify(nv, null, 0));

// unique values per section for the game mode file
const bySection = new Map();
for (const r of gm) {
  if (!bySection.has(r.section)) bySection.set(r.section, new Set());
  bySection.get(r.section).add(r.value);
}
const lines = [];
for (const [sec, set] of bySection) {
  lines.push(`### ${sec} (${set.size} unique)`);
  for (const v of set) lines.push(v.replace(/\t/g, ' '));
  lines.push('');
}
fs.mkdirSync(path.join(base, 'work'), { recursive: true });
fs.writeFileSync(path.join(base, 'work', 'gm_unique_by_section.txt'), lines.join('\n'), 'utf8');

// unique values for novel
const nvUnique = [...new Set(nv.map(r => r.value))];
fs.writeFileSync(path.join(base, 'work', 'nv_unique.txt'), nvUnique.join('\n'), 'utf8');

console.log('gm rows', gm.length, 'unique', new Set(gm.map(r => r.value)).size);
console.log('nv rows', nv.length, 'unique', nvUnique.length);
console.log('sections', [...bySection.keys()].join(' | '));
