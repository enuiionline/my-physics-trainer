/* Готовит для Чертёжника файл с формулами к каждому типу задач и к каждому опыту (window.CH_FORMULAS;
   ключ — id типа задач или «x:» + id опыта). Формулы отрисовываются тем же кодом, что и в тренажёре.
   Запуск: node tools/ch_links.js <выходной файл>. Сборка останавливается, если в src/d6_links.js есть
   неизвестное название формулы или список типов и опытов не совпадает с движком Чертёжника. */
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '..', 'src');
const FILES = ['d1_mech.js', 'd2_mol_el.js', 'd3_mag_q.js', 'd5_extra.js', 'e1_core.js', 'd6_links.js'];
const code = FILES.map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
const { FORMULAS, CH_TYPES, CH_EXPS, formulaHTML } = new Function(code + '; return { FORMULAS, CH_TYPES, CH_EXPS, formulaHTML };')();
const ENGINE = require(path.join(SRC, 'chertezhnik', 'chertezhnik-engine.js'));

const out = {}, problems = [];
const add = (key, title, names) => {
  out[key] = { name: title, items: [] };
  for (const name of names) {
    const f = FORMULAS.find(x => x.name === name);
    if (!f) { problems.push('нет формулы «' + name + '» (' + key + ')'); continue; }
    out[key].items.push({ id: f.id, name: f.name, html: formulaHTML(f) });
  }
};
for (const [typeId, typeName, , names] of CH_TYPES) add(typeId, typeName, names);
for (const [expId, expName, names] of CH_EXPS) add('x:' + expId, expName, names);

const same = (what, ours, theirs) => {
  for (const [id, name] of theirs) {
    const o = ours.find(x => x[0] === id);
    if (!o) problems.push(what + ' «' + name + '» (' + id + ') есть в Чертёжнике, но нет в src/d6_links.js');
    else if (what === 'опыт' && o[1] !== name) problems.push('опыт ' + id + ' называется «' + name + '», а в src/d6_links.js — «' + o[1] + '»');
  }
  for (const o of ours) if (!theirs.some(([id]) => id === o[0])) problems.push(what + ' ' + o[0] + ' есть в src/d6_links.js, но нет в Чертёжнике');
};
same('тип задач', CH_TYPES, ENGINE.TYPES.map(T => [T.id, T.name]));
same('опыт', CH_EXPS, ENGINE.EXPS.map(e => [e.id, e.name]));
if (problems.length) {
  console.error('ch_links: связь с Чертёжником не сходится:\n  ' + problems.join('\n  '));
  process.exit(1);
}
fs.writeFileSync(process.argv[2], 'window.CH_FORMULAS = ' + JSON.stringify(out) + ';\n');
console.error('ch_links: ' + CH_TYPES.length + ' типов задач, ' + CH_EXPS.length + ' опытов, ' + Object.values(out).reduce((a, t) => a + t.items.length, 0) + ' ссылок на формулы');
