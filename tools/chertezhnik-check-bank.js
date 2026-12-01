// Runs the engine on your own problem bank and shows which problems it can check.
//
//   node tools/chertezhnik-check-bank.js problems.json [report.json]
//
// problems.json: [{id, text, ans, figs?}] — figs is the number of figures in the problem
// (problems with figures are skipped: the engine reads text only).
// Statuses: ok — the engine got the official answer; wrong — it got another number
// (usually a misread condition or a problem type it doesn't know); unclear — the
// condition lacks a value the engine needs; skip — figure, non-numeric answer or multiple choice.
const fs = require('fs'), path = require('path');
const [,, file, out] = process.argv;
if (!file){ console.error('usage: node tools/chertezhnik-check-bank.js problems.json [report.json]'); process.exit(1); }
const E = require(path.join(__dirname, '..', 'src', 'chertezhnik', 'chertezhnik-engine.js'));
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const num = s => { const m = String(s).replace(/\s/g, '').replace(',', '.').match(/^-?\d+(\.\d+)?$/); return m ? +m[0] : null; };
const res = [], st = {};
for (const p of data){
  const r = {id:p.id, ans:p.ans};
  if (p.figs > 0 || num(p.ans) == null || /(^|\n)\s*1\)[\s\S]*\n\s*2\)/.test(p.text) || /Выберите|верн\S* утвержден/.test(p.text)) r.st = 'skip';
  else {
    const an = E.analyze(p.text), j = E.judge(an, String(p.ans));
    Object.assign(r, {type:an.T.id, key:an.key, conf:+an.conf.toFixed(2), st:j.v === 'correct' ? 'ok' : j.v === 'unclear' ? 'unclear' : 'wrong'});
  }
  st[r.st] = (st[r.st] || 0) + 1; res.push(r);
}
const cand = data.length - (st.skip || 0);
console.log(`задач: ${data.length}, текстовых с числовым ответом: ${cand}`);
console.log(`ok ${st.ok || 0} (${cand ? Math.round(100 * (st.ok || 0) / cand) : 0}%), wrong ${st.wrong || 0}, unclear ${st.unclear || 0}`);
const by = {}; for (const r of res) if (r.type){ const b = by[r.type] ||= {ok:0, n:0}; b.n++; if (r.st === 'ok') b.ok++; }
for (const [t, b] of Object.entries(by).sort((a, b) => b[1].n - a[1].n)) console.log('  ' + t.padEnd(10), `${b.ok}/${b.n}`);
if (out) fs.writeFileSync(out, JSON.stringify(res, null, 1));
