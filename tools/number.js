const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..');
const gm = JSON.parse(fs.readFileSync(path.join(base, 'work', 'gm.json'), 'utf8'));
const nv = JSON.parse(fs.readFileSync(path.join(base, 'work', 'nv.json'), 'utf8'));

function uniq(rows) {
  const seen = new Map();
  const order = [];
  for (const r of rows) {
    if (!seen.has(r.value)) { seen.set(r.value, order.length); order.push(r.value); }
  }
  return order;
}

function dump(name, values) {
  const bad = values.filter(v => v === '' || v.includes('\n') || v.includes('\r'));
  const clean = values.map(v => (v === '' ? '\u0000EMPTY' : v.replace(/[\t\r\n]/g, ' ')));
  fs.writeFileSync(path.join(base, 'work', name), clean.join('\n') + '\n', 'utf8');
  console.log(name, values.length, 'problematic:', bad.length);
}

const gmU = uniq(gm);
const nvU = uniq(nv);
dump('gm_lines.txt', gmU);
dump('nv_lines.txt', nvU);

// sections map for gm
const secOf = {};
for (const r of gm) if (!(r.value in secOf)) secOf[r.value] = r.section;
fs.writeFileSync(path.join(base, 'work', 'gm_index.json'), JSON.stringify({ gm: gmU, nv: nvU, secOf }, null, 0));
console.log('ok');
