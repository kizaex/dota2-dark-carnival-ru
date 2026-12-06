// Сборка русских файлов локализации ивента Dark Carnival / Midway of Madness.
// Источники: src/*.english.txt (структура и ключи), work/gm_lines.txt + work/ru_gm_*.tsv (перевод).
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const lines = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').split('\n');

// --- карта переводов: английский текст -> русский ---
function loadRu(prefix, srcLines) {
  const map = new Map();
  const re = new RegExp('^' + prefix + '_[0-9]+b?\\.tsv$');
  const tsvFiles = fs.readdirSync(path.join(ROOT, 'work')).filter(f => re.test(f));
  const byNum = new Map();
  for (const f of tsvFiles) {
    for (const row of lines('work/' + f)) {
      if (!row.trim()) continue;
      const i = row.indexOf('\t');
      if (i < 0) continue;
      byNum.set(Number(row.slice(0, i)), row.slice(i + 1));
    }
  }
  srcLines.forEach((en, k) => {
    const ru = byNum.get(k + 1);
    if (ru === undefined) return;
    if (ru !== en && !map.has(en)) map.set(en, ru);
  });
  return map;
}

// --- замена значений в файле локализации с сохранением формата ---
function translateFile(srcFile, dstFile, enToRu) {
  const text = fs.readFileSync(path.join(ROOT, srcFile), 'utf8');
  let replaced = 0;
  const out = text.split('\n').map(line => {
    const m = line.match(/^(\s*"[^"]+"\s+)"(.*)"\s*$/);
    if (!m) return line;
    const val = m[2];
    const ru = enToRu.get(val);
    if (ru === undefined) return line;
    replaced++;
    return m[1] + '"' + ru + '"';
  }).join('\n');
  fs.writeFileSync(path.join(ROOT, dstFile), out, 'utf8');
  return replaced;
}

const gmMap = loadRu('ru_gm', lines('work/gm_lines.txt'));
const r1 = translateFile('src/dark_carnival_game_mode_english.txt', 'ru/dark_carnival_game_mode_russian.txt', gmMap);

// новелла — только если есть переводы
const nvSrc = lines('work/nv_lines.txt');
const nvMap = loadRu('ru_nv', nvSrc);
let r2 = 0;
if (nvMap.size > 0) r2 = translateFile('src/novels_darkcarnival_english.txt', 'ru/novels_darkcarnival_russian.txt', nvMap);

console.log('game mode: словарь ' + gmMap.size + ' строк, заменено значений: ' + r1);
console.log('novel: словарь ' + nvMap.size + ' строк, заменено значений: ' + r2);
