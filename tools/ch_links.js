/* Готовит для Чертёжника файл с формулами к каждому типу задач (window.CH_FORMULAS).
   Формулы отрисовываются тем же кодом, что и в тренажёре, поэтому выглядят одинаково.
   Запуск: node tools/ch_links.js <выходной файл>. Неизвестное название формулы останавливает сборку. */
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '..', 'src');
const FILES = ['d1_mech.js', 'd2_mol_el.js', 'd3_mag_q.js', 'd5_extra.js', 'e1_core.js', 'd6_links.js'];
const code = FILES.map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
const { FORMULAS, CH_TYPES, formulaHTML } = new Function(code + '; return { FORMULAS, CH_TYPES, formulaHTML };')();

const out = {}, missing = [];
for (const [typeId, typeName, , names] of CH_TYPES) {
  out[typeId] = { name: typeName, items: [] };
  for (const name of names) {
    const f = FORMULAS.find(x => x.name === name);
    if (!f) { missing.push(typeId + ': ' + name); continue; }
    out[typeId].items.push({ id: f.id, name: f.name, html: formulaHTML(f) });
  }
}
if (missing.length) {
  console.error('Нет таких формул в базе:\n  ' + missing.join('\n  '));
  process.exit(1);
}
fs.writeFileSync(process.argv[2], 'window.CH_FORMULAS = ' + JSON.stringify(out) + ';\n');
console.error('ch_links: ' + CH_TYPES.length + ' типов, ' + Object.values(out).reduce((a, t) => a + t.items.length, 0) + ' ссылок на формулы');
