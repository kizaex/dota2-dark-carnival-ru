// Сборка читаемого markdown-документа с русским переводом новеллы ивента Dark Carnival.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PREFIX = 'DOTA_VisualNovel_darkcarnival_';

const kv = /^\s*"([^"]+)"\s+"(.*)"\s*$/;
const clean = (s) => s
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<[^>]+>/g, '')
  .replace(/\\n/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const rows = [];
for (const line of fs.readFileSync(path.join(ROOT, 'ru/novels_darkcarnival_russian.txt'), 'utf8').split('\n')) {
  const m = line.match(kv);
  if (!m || !m[1].startsWith(PREFIX)) continue;
  rows.push({ key: m[1].slice(PREFIX.length), value: m[2] });
}

const actors = new Map();
const headingsByScene = new Map();
for (const r of rows) {
  const parts = r.key.split('_');
  const prefix = parts.slice(0, 2).join('_');
  if (parts[2] === 'Actor') actors.set(prefix + '/' + parts[3], clean(r.value));
  if (parts[2] === 'Heading') headingsByScene.set(prefix + '/' + parts[3], clean(r.value));
}

const out = [];
out.push('# Балаган Безумия — полный перевод сюжетной новеллы');
out.push('');
out.push('Это читаемый перевод текста визуальной новеллы ивента Dark Carnival: Midway of Madness (Dota 2):');
out.push('все акты, все реплики и служебные надписи, в том порядке, в каком они идут в игре.');
out.push('Служебная разметка (`<span class=\'Exclaim\'>` и подобная) в этом документе убрана для чтения —');
out.push('в файле локализации она сохранена.');
out.push('');
out.push('Полный файл локализации: `ru/novels_darkcarnival_russian.txt`.');
out.push('');

let dialogue = 0;
let headings = 0;
let lastSpeaker = null;
let lastScene = null;
for (const r of rows) {
  const parts = r.key.split('_');
  const kind = parts[2];
  const text = clean(r.value);
  if (!text) continue;
  if (kind === 'Actor' || kind === 'Heading') continue;
  if (kind === 'Dialogue') {
    const prefix = parts.slice(0, 2).join('_');
    const scene = prefix + '/' + parts[3].split('-')[0];
    if (scene !== lastScene) {
      lastScene = scene;
      const h = headingsByScene.get(scene);
      if (h) { out.push('## ' + h); out.push(''); headings++; }
      lastSpeaker = null;
    }
    const n = parts.length;
    const actorKey = prefix + '/' + parts[n - 2];
    const speaker = actors.get(actorKey) || parts[n - 2];
    if (speaker === lastSpeaker) out.push(text);
    else { out.push(('**' + speaker + ':** ' + text)); lastSpeaker = speaker; }
    out.push('');
    dialogue++;
    continue;
  }
  out.push('> ' + text);
  out.push('');
}

fs.writeFileSync(path.join(ROOT, 'ПЕРЕВОД_НОВЕЛЛА_БАГАЛАН_БЕЗУМИЯ.md'), out.join('\n'), 'utf8');
console.log('актов/сцен: ' + headings + ', реплик: ' + dialogue);
