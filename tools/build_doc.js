// Сборка читаемого markdown-документа с русским переводом ивента.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const byNum = new Map();
for (const f of fs.readdirSync(path.join(ROOT, 'work')).filter(f => /^ru_gm_[0-9]+b?\.tsv$/.test(f))) {
  for (const row of fs.readFileSync(path.join(ROOT, 'work', f), 'utf8').split('\n')) {
    const i = row.indexOf('\t');
    if (i < 0) continue;
    byNum.set(Number(row.slice(0, i)), row.slice(i + 1));
  }
}
const enToRu = new Map();
fs.readFileSync(path.join(ROOT, 'work', 'gm_lines.txt'), 'utf8').split('\n').forEach((en, k) => {
  const ru = byNum.get(k + 1);
  if (ru !== undefined && !enToRu.has(en)) enToRu.set(en, ru);
});

const clean = (s) => s
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<[^>]+>/g, '')
  .replace(/\\n/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const gm = JSON.parse(fs.readFileSync(path.join(ROOT, 'work', 'gm.json'), 'utf8'));
const order = [];
const bySection = new Map();
for (const e of gm) {
  if (!bySection.has(e.section)) { bySection.set(e.section, []); order.push(e.section); }
  bySection.get(e.section).push(e);
}

const out = [];
out.push('# Балаган Безумия — полный перевод текста ивента');
out.push('');
out.push('Это читаемый перевод всех строк игрового режима Dark Carnival: Midway of Madness (Dota 2).');
out.push('Строки сгруппированы по разделам так же, как они лежат в файле локализации. HTML-разметка в тексте убрана для удобства чтения — в самом файле локализации она сохранена.');
out.push('');
out.push('Полная локализация для игры: `ru/dark_carnival_game_mode_russian.txt`.');
out.push('');
out.push('## Содержание');
out.push('');
order.forEach((s, i) => out.push((i + 1) + '. ' + s));
out.push('');

let total = 0;
for (const s of order) {
  const seen = new Set();
  const rows = [];
  for (const e of bySection.get(s)) {
    const ru = enToRu.get(e.value);
    if (ru === undefined || ru === e.value) continue;
    const t = clean(ru);
    if (!t || seen.has(t)) continue;
    seen.add(t);
    rows.push(t);
  }
  if (!rows.length) continue;
  total += rows.length;
  out.push('## ' + s);
  out.push('');
  for (const r of rows) out.push('- ' + r);
  out.push('');
}

fs.writeFileSync(path.join(ROOT, 'ПЕРЕВОД_БАГАЛАН_БЕЗУМИЯ.md'), out.join('\n'), 'utf8');
console.log('разделов: ' + order.length + ', уникальных строк в документе: ' + total);
