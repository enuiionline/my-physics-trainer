/* Генератор «выводов величин»: для каждой формулы — верные выражения каждой величины
   и правдоподобные неверные. Всё проверяется численно на точках, где исходная формула верна.
   Запуск из корня репозитория: node tools/gen_derived.js */
const fs = require('fs');
const path = require('path');
/* Без аргументов: берёт формулы и ядро из src/, ручные выводы из tools/manual_derived.js, пишет src/d4_derived.js.
   С аргументами (как раньше): node gen_derived.js <склеенный_код.js> <manual_derived.js> <выход.js> */
const SRC = path.join(__dirname, '..', 'src');
const CORE_FILES = ['d1_mech.js', 'd2_mol_el.js', 'd3_mag_q.js', 'd5_extra.js', 'e1_core.js'];
const ARG_CORE = process.argv[2];
const ARG_MANUAL = process.argv[3] || path.join(__dirname, 'manual_derived.js');
const ARG_OUT = process.argv[4] || path.join(SRC, 'd4_derived.js');
const code = ARG_CORE ? fs.readFileSync(ARG_CORE, 'utf8') : CORE_FILES.map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('');
const ctx = new Function(code + '; return { FORMULAS, V, samplePoint, varTex, rnd, residualOK, cA, sA };')();
const { FORMULAS, varTex, rnd, samplePoint, residualOK, cA, sA } = ctx;
const MANUAL = require(path.resolve(ARG_MANUAL))(ctx);
const CONSTS = new Set(['G', 'kC', 'kB', 'NA', 'Rgas', 'eps0', 'hP', 'cl', 'e']);

function monomial(f){
  const keys = [...new Set(f.ans)];
  const g = v => { const [L, R] = f.ev(f.ans.map(k => v[k])); return L / R; };
  const a = {};
  for (const k of keys){
    const res = [];
    for (let t = 0; t < 3; t++){
      const v = {}; keys.forEach(x => v[x] = rnd());
      const g0 = g(v), g1 = g({ ...v, [k]: v[k] * 2 }), g2 = g({ ...v, [k]: v[k] * 3 });
      const e1 = Math.log(g1 / g0) / Math.log(2), e2 = Math.log(g2 / g0) / Math.log(3);
      if (!isFinite(e1) || !isFinite(e2) || Math.abs(e1 - e2) > 1e-7) return null;
      res.push(e1);
    }
    if (Math.max(...res) - Math.min(...res) > 1e-7) return null;
    const e = Math.round(res[0] * 2) / 2; if (Math.abs(e - res[0]) > 1e-7) return null;
    a[k] = e;
  }
  const v = {}; keys.forEach(x => v[x] = rnd());
  let prod = 1; keys.forEach(k => prod *= v[k] ** a[k]);
  const C = g(v) / prod;
  return { a, K: 1 / C, keys };
}
function ident(c){
  if (!isFinite(c) || c === 0) return null;
  const s = c < 0 ? -1 : 1, x = Math.abs(c);
  let best = null;
  for (const d of [0, 1, -1]) for (const a of [0, 1, -1, 2, -2]) for (const [tb, tv] of [[0, 1], [1, cA], [-1, 1 / cA], [2, sA], [-2, 1 / sA]])
    for (let q = 1; q <= 12; q++) for (let p = 1; p <= 12; p++){
      const val = p / q * Math.PI ** a * tv * 13.6 ** d;
      if (Math.abs(val - x) < 1e-9 * x){
        const cx = p + q + Math.abs(a) * 3 + (tb ? 3 : 0) + Math.abs(d) * 3;
        if (!best || cx < best.cx) best = { s, p, q, a, tb, d, cx };
      }
    }
  return best;
}
const signedPow = (x, p) => x >= 0 ? x ** p : (Number.isInteger(p) ? x ** p : NaN);
function fracTex(c, e, order, signInside){
  const id = ident(c); if (!id) return null;
  const numV = [], denV = [];
  order.forEach(k => { const x = e[k]; if (!x) return; if (!Number.isInteger(x)) throw new Error('nonint'); const t = varTex(k) + (Math.abs(x) !== 1 ? `^${Math.abs(x)}` : ''); (x > 0 ? numV : denV).push(t); });
  const piT = a => a === 1 || a === -1 ? 'π' : 'π^2';
  const numC = (id.p !== 1 ? String(id.p) : '') + (id.a > 0 ? piT(id.a) : '') + (id.d > 0 ? '13{,}6\\,эВ' : '');
  const denC = (id.q !== 1 ? String(id.q) : '') + (id.a < 0 ? piT(id.a) : '') + (id.d < 0 ? '13{,}6\\,эВ' : '');
  const numT = id.tb === 1 ? '\\cos α' : id.tb === 2 ? '\\sin α' : '';
  const denT = id.tb === -1 ? '\\cos α' : id.tb === -2 ? '\\sin α' : '';
  let num = numC + numV.join('') + numT; const den = denC + denV.join('') + denT;
  if (!num) num = '1';
  if (signInside && id.s < 0) num = '−' + num;
  const body = den ? `\\frac{${num}}{${den}}` : num;
  return { body: (!signInside && id.s < 0 ? '−' : '') + body, numHasVars: numV.length > 0 };
}
function renderExpr(x, order){
  if (x.form === 'mono') return fracTex(x.c, x.e, order, false);
  const r = fracTex(x.c, x.e, order, true); if (!r) return null;
  return { body: `\\sqrt{${r.body}}`, numHasVars: r.numHasVars };
}
const evalExpr = (x, v) => { let p = x.c; for (const k in x.e) p *= v[k] ** x.e[k]; return x.form === 'mono' ? p : Math.sqrt(p); };
function solveFor(m, k){
  const ak = m.a[k], e = {}; let allInt = true;
  for (const i in m.a) if (i !== k){ e[i] = -m.a[i] / ak; if (!Number.isInteger(e[i])) allInt = false; }
  const c = signedPow(m.K, 1 / ak);
  if (allInt && isFinite(c) && ident(c)) return { form: 'mono', c, e };
  const e2 = {}; for (const i in e){ e2[i] = e[i] * 2; if (!Number.isInteger(e2[i])) return null; }
  const c2 = signedPow(m.K, 2 / ak);
  if (!isFinite(c2) || !ident(c2)) return null;
  return { form: 'sqrt', c: c2, e: e2 };
}
/* неверные варианты с «правдоподобностью»: 1 — частая ошибка, 3 — редкая */
function mutations(x){
  const out = [];
  const neg = e => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, -v]));
  out.push([{ ...x, c: 1 / x.c, e: neg(x.e) }, 1]);
  for (const j in x.e) out.push([{ ...x, e: { ...x.e, [j]: -x.e[j] } }, 1]);
  if (Math.abs(Math.abs(x.c) - 1) > 1e-12){ out.push([{ ...x, c: Math.sign(x.c) }, 2]); out.push([{ ...x, c: Math.sign(x.c) / Math.abs(x.c) }, 2]); }
  if (x.c < 0) out.push([{ ...x, c: -x.c }, 2]);
  if (x.form === 'sqrt') out.push([{ ...x, form: 'mono' }, 2]);
  if (x.form === 'mono') for (const j in x.e){
    if (Math.abs(x.e[j]) === 2) out.push([{ ...x, e: { ...x.e, [j]: x.e[j] / 2 } }, 2]);
    if (Math.abs(x.e[j]) === 1) out.push([{ ...x, e: { ...x.e, [j]: x.e[j] * 2 } }, 3]);
  }
  return out;
}
const oddUnit = b => /\\frac\{−?1\}/.test(b) || b === '1' || b === '−1';
const points = f => { const pts = []; for (let i = 0; i < 6 && pts.length < 4; i++){ const p = samplePoint(f); if (p) pts.push(p); } return pts; };
const isTrue = (pts, L, R) => pts.every(v => { const l = L(v), r = R(v); return isFinite(l) && isFinite(r) && residualOK(l, r); });
const isWrong = (pts, L, R) => pts.filter(v => { const l = L(v), r = R(v); return !(isFinite(l) && isFinite(r) && residualOK(l, r)); }).length >= Math.min(3, pts.length);

const OUT = {}, problems = [], samples = [];
for (const f of FORMULAS){
  const pts = points(f);
  if (pts.length < 3){ problems.push('no points: ' + f.name); continue; }
  const ok = [], bad = [];
  if (MANUAL[f.name]){
    const M = MANUAL[f.name];
    M.ok.forEach(([lt, L, rt, R]) => { const tex = `${lt} = ${rt}`; if (isTrue(pts, L, R)) ok.push([tex, 0]); else problems.push('manual OK is WRONG: ' + f.name + ' :: ' + tex); });
    M.bad.forEach(([lt, L, rt, R]) => { const tex = `${lt} = ${rt}`; if (isWrong(pts, L, R)) bad.push([tex, 1]); else problems.push('manual BAD is TRUE: ' + f.name + ' :: ' + tex); });
  } else {
    const m = monomial(f);
    if (!m){ problems.push('not monomial & no manual: ' + f.name); continue; }
    const order = m.keys;
    const lone = f.tpl.startsWith('[0] =');
    const targets = m.keys.filter(k => !(lone && k === f.ans[0]));
    const okTex = new Set();
    const exprs = [];
    targets.forEach(k => {
      const x = solveFor(m, k);
      if (!x){ problems.push('cannot solve ' + f.name + ' for ' + k); return; }
      const r = renderExpr(x, order); if (!r){ problems.push('cannot render ' + f.name + ' for ' + k); return; }
      const tex = `${varTex(k)} = ${r.body}`;
      if (!isTrue(pts, v => v[k], v => evalExpr(x, v))){ problems.push('auto OK fails check: ' + f.name + ' :: ' + tex); return; }
      ok.push([tex, CONSTS.has(k) ? 1 : 0]); okTex.add(tex); exprs.push([k, x, r]);
    });
    const badSet = new Set();
    exprs.forEach(([k, x, r]) => {
      mutations(x).forEach(([y, rank]) => {
        const ry = renderExpr(y, order); if (!ry) return;
        if (r.numHasVars && !ry.numHasVars) return;
        if (oddUnit(ry.body) && !oddUnit(r.body)) return;
        const tex = `${varTex(k)} = ${ry.body}`;
        if (okTex.has(tex) || badSet.has(tex)) return;
        if (!isWrong(pts, v => v[k], v => evalExpr(y, v))) return;
        badSet.add(tex); bad.push([tex, rank]);
      });
    });
  }
  if (!ok.length) problems.push('no OK: ' + f.name);
  if (bad.length < 2) problems.push('few BAD (' + bad.length + '): ' + f.name);
  bad.sort((x, y) => x[1] - y[1]);
  const perL = {}, kept = bad.filter(([t]) => { const L = t.split(' = ')[0]; perL[L] = (perL[L] || 0) + 1; return perL[L] <= 4; });
  OUT[f.name] = { ok, bad: kept };
  if (['Закон Ома для участка цепи', 'Кинетическая энергия', 'Период математического маятника', 'Энергия уровней атома водорода', 'Работа постоянной силы', 'Закон сохранения энергии для пружинного маятника', 'Уравнение Менделеева — Клапейрона', 'Закон Гука'].includes(f.name))
    samples.push(f.name + '\n   ok:  ' + ok.map(o => o[0] + (o[1] ? ' [const]' : '')).join('   |   ') + '\n   bad: ' + bad.filter(b => b[1] < 3).map(b => b[0] + ' (' + b[1] + ')').join('   |   '));
}
const lines = Object.entries(OUT).map(([name, d]) =>
  '  ' + JSON.stringify(name) + ': {\n    ok: ' + JSON.stringify(d.ok) + ',\n    bad: [\n' + d.bad.map(b => '      ' + JSON.stringify(b)).join(',\n') + '\n    ]\n  }');
fs.writeFileSync(ARG_OUT, '/* Выводы величин из формул: сгенерировано и проверено численно (tools/gen_derived.js).\n   ok — верные выражения [запись, 1 если выражается мировая постоянная]; bad — неверные [запись, правдоподобность 1–3]. */\nconst DERIVED = {\n' + lines.join(',\n') + '\n};\n');
const okN = Object.values(OUT).reduce((a, x) => a + x.ok.length, 0), badN = Object.values(OUT).reduce((a, x) => a + x.bad.length, 0);
console.log(`formulas ${Object.keys(OUT).length}/${FORMULAS.length}, correct ${okN}, wrong ${badN}`);
console.log('PROBLEMS:\n' + (problems.join('\n') || '(none)'));
console.log('\nSAMPLES:\n' + samples.join('\n'));
