
/* ===================== Рендер формул ===================== */
const ESC = { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" };
const esc = s => String(s).replace(/[&<>"]/g, c => ESC[c]);
const OPS = "=+−<>≤≥≈⇒→⊥·";
const RAD = '<svg viewBox="0 0 10 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0.4 14.2 L2.6 12.6 L6 23.4 L10 0.6" vector-effect="non-scaling-stroke"/></svg>';

function texHTML(src, slotFn){
  let i = 0;
  const n = src.length;
  function group(){
    while (src[i] === " ") i++;
    if (src[i] === "{"){ i++; const h = seq("}"); i++; return h; }
    return unit();
  }
  function seq(end){ let out = ""; while (i < n && src[i] !== end) out += unit(); return out; }
  function rawGroup(){
    if (src[i] !== "{") return "";
    let depth = 0, j = i;
    for (; j < n; j++){ if (src[j] === "{") depth++; else if (src[j] === "}"){ depth--; if (!depth) break; } }
    const s = src.slice(i + 1, j); i = j + 1; return s;
  }
  function unit(){
    const c = src[i];
    if (c === "\\"){
      i++;
      let name = "";
      while (i < n && /[a-zA-Z]/.test(src[i])) name += src[i++];
      if (!name){ const ch = src[i++]; return ch === "," ? '<span class="th"></span>' : esc(ch); }
      switch (name){
        case "frac": { const a = group(), b = group(); return `<span class="fr"><span class="nu">${a}</span><span class="de">${b}</span></span>`; }
        case "sqrt": return `<span class="sq">${RAD}<span class="sb">${group()}</span></span>`;
        case "bar": return `<span class="ovl">${group()}</span>`;
        case "vec": return `<span class="vec">${group()}</span>`;
        case "text": return esc(rawGroup());
        case "sin": case "cos": case "max": case "tg": return `<span class="fn">${name}</span>`;
        default: return esc(name);
      }
    }
    if (c === "{"){ i++; const h = seq("}"); i++; return h; }
    if (c === "^"){ i++; return `<sup>${group()}</sup>`; }
    if (c === "_"){ i++; return `<sub>${group()}</sub>`; }
    if (c === "["){
      const j = src.indexOf("]", i);
      const k = +src.slice(i + 1, j); i = j + 1;
      return slotFn ? slotFn(k) : "";
    }
    i++;
    if (c === " ") return "";
    if (OPS.includes(c)) return `<span class="op">${c}</span>`;
    if (/[A-Za-zα-ωϑϕ]/.test(c)) return `<i>${c}</i>`;
    return esc(c);
  }
  return seq(undefined);
}
const M = (src, slotFn) => `<span class="m">${texHTML(src, slotFn)}</span>`;
/* текст со вставками $…$ */
function richHTML(t){
  return t.split("$").map((part, idx) => idx % 2 ? M(part) : esc(part)).join("");
}
const varTex = k => (V[k] ? V[k][0] : k);
/* полная формула с ответом */
function formulaTex(f, keys){ return f.tpl.replace(/\[(\d+)\]/g, (_, d) => { const k = (keys || f.ans)[+d]; return k == null ? "\\text{?}" : "{" + varTex(k) + "}"; }); }
const formulaHTML = (f, keys) => M(formulaTex(f, keys));

/* ===================== Проверка сборки (численная эквивалентность) ===================== */
const rnd = () => Math.exp(Math.log(0.4) + Math.random() * Math.log(10));   // 0.4 … 4, логравномерно
function residualOK(L, R){
  if (!isFinite(L) || !isFinite(R)) return false;
  const sc = Math.max(Math.abs(L), Math.abs(R), 1e-9);
  return Math.abs(L - R) / sc < 1e-6;
}
/* точка, удовлетворяющая эталонной формуле: подбираем значение величины из слота 0 */
/* samplePoint(formula) — найти «точку», где формула верна.
   Всем величинам формулы даём случайные значения от 0,4 до 4, а величину из первой ячейки
   (обычно левую часть) подбираем так, чтобы левая и правая части совпали.
   Подбор: ищем на логарифмической сетке от 10^-4 до 10^4 (и для отрицательных значений)
   место, где разность «левая − правая» меняет знак, и уточняем его делением отрезка пополам.
   Возвращает объект { ключ величины: значение } или null, если подобрать не удалось. */
function samplePoint(formula){
  const keys = [...new Set(formula.ans)];
  const target = formula.ans[0];
  const grid = [];
  for (let power = -4; power <= 4.0001; power += 0.08) grid.push(Math.pow(10, power));
  for (let attempt = 0; attempt < 60; attempt++){
    const values = {};
    keys.forEach(key => { values[key] = rnd(); });
    const difference = x => {
      values[target] = x;
      const [left, right] = formula.ev(formula.ans.map(key => values[key]));
      return left - right;
    };
    for (const sign of [1, -1]){
      let prevX = sign * grid[0], prevDiff = difference(prevX);
      for (let i = 1; i < grid.length; i++){
        const x = sign * grid[i], diff = difference(x);
        if (isFinite(prevDiff) && isFinite(diff) && prevDiff * diff <= 0){
          let lo = prevX, hi = x, loDiff = prevDiff;
          for (let step = 0; step < 90; step++){
            const mid = (lo + hi) / 2, midDiff = difference(mid);
            if (loDiff * midDiff <= 0) hi = mid; else { lo = mid; loDiff = midDiff; }
          }
          values[target] = (lo + hi) / 2;
          const [left, right] = formula.ev(formula.ans.map(key => values[key]));
          if (residualOK(left, right)) return values;
        }
        prevX = x; prevDiff = diff;
      }
    }
  }
  return null;
}
/* checkAssembly(formula, keys) — верно ли ученик собрал формулу.
   keys — величины, которые ученик поставил в ячейки шаблона.
   Сравнивать с эталоном «буква в букву» нельзя: m·a и a·m, I = U/R и R = U/I — всё верно.
   Поэтому проверяем по смыслу: берём 4 разные точки, где эталонная формула верна (samplePoint),
   подставляем эти значения в собранную учеником запись и смотрим, совпадают ли её части.
   Лишним величинам, которых нет в эталоне, даём случайные значения — с ними равенство не выполнится. */
function checkAssembly(formula, keys){
  if (keys.some(key => key == null)) return false;
  if (keys.every((key, i) => key === formula.ans[i])) return true;
  for (let trial = 0; trial < 4; trial++){
    const point = samplePoint(formula);
    if (!point) return false;
    const values = Object.assign({}, point);
    keys.forEach(key => { if (!(key in values)) values[key] = rnd(); });
    const [left, right] = formula.ev(keys.map(key => values[key]));
    if (!residualOK(left, right)) return false;
  }
  return true;
}
/* assembledOther(formula, keys) — если сборка неверна, но совпала с другой формулой того же вида,
   подскажем, какую формулу собрал ученик. Сравниваем по буквам, а не по внутренним ключам:
   «υ» в задании про угловую скорость и «υ» в формуле длины волны — разные ключи, но одна буква. */
function assembledOther(formula, keys){
  return FORMULAS.find(other => {
    if (other === formula || other.tpl !== formula.tpl) return false;
    const byLetter = Object.fromEntries(other.ans.map(key => [varTex(key), key]));
    return checkAssembly(other, keys.map(key => byLetter[varTex(key)] || key));
  }) || null;
}

/* ===================== Утилиты ===================== */
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const byId = Object.fromEntries(FORMULAS.map(f => [f.id, f]));
function plural(n, one, few, many){
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

/* набор величин-«ловушек» из того же раздела */
const SEC_VARS = {};
FORMULAS.forEach(f => { (SEC_VARS[f.sec] = SEC_VARS[f.sec] || new Set()); f.ans.forEach(k => SEC_VARS[f.sec].add(k)); });
function distractors(f, count){
  const used = new Set(f.ans.map(varTex));
  const out = [];
  for (const k of shuffle([...SEC_VARS[f.sec]])){
    const tx = varTex(k);
    if (used.has(tx)) continue;
    used.add(tx); out.push(k);
    if (out.length >= count) break;
  }
  return out;
}

/* ===================== Состав теста =====================
   Ученик выбирает число ЗАДАНИЙ. Сборка — 1 формула, сопоставление — 5 формул из 5 разных тем. */
const GROUP = 5;
function composition(mode, n){
  if (mode === "build") return { build: n, match: 0 };
  if (mode === "match") return { build: 0, match: n };
  const m = n > 0 ? Math.max(1, Math.round(n / 3)) : 0;
  return { build: n - m, match: m };
}
/* сколько заданий нужно, чтобы охватить все формулы набора (повтор ошибок, невыученные) */
function tasksToCover(mode, pool){
  const L = pool.length; if (!L) return 0;
  const cnt = {}; pool.forEach(f => { cnt[f.topic] = (cnt[f.topic] || 0) + 1; });
  const maxT = Math.max(...Object.values(cnt));
  if (mode === "build") return L;
  if (mode === "match") return Math.max(Math.ceil(L / GROUP), maxT);
  return Math.max(1, Math.ceil(3 * L / 7));
}
/* makeStream(universe, priority) — «поток», из которого берутся формулы для заданий.
   universe — формулы выбранных тем, priority — набор, который надо показать первым (ошибки, невыученные).
   Каждый следующий выбор делается по правилам, в порядке важности:
   1) берём формулы, которые в этом тесте показывались реже всего — так формула повторится,
      только когда все остальные уже были;
   2) среди них: в сборке — тема не та, что в прошлом задании; в сопоставлении — тема, которой
      ещё нет в этой пятёрке (темы в задании разные везде, где это не требует лишнего повтора);
   3) формулы из приоритетного набора;
   4) тема, израсходованная меньше всего относительно своего размера;
   5) формула, которая дольше всего не показывалась.
   Формулы прошлого задания исключаются, если остальных хватает, поэтому одна формула
   не встретится два задания подряд (кроме случая, когда в выбранных темах слишком мало формул). */
function makeStream(universe, priority){
  const formulas = universe.slice();
  const priorityIds = new Set((priority || []).map(f => f.id));
  const topicSize = {};
  formulas.forEach(f => { topicSize[f.topic] = (topicSize[f.topic] || 0) + 1; });
  const timesUsed = {}, lastUsedAt = {}, topicUsed = {};
  let step = 0;
  const leastUsed = candidates => {
    const min = Math.min(...candidates.map(f => timesUsed[f.id] || 0));
    return candidates.filter(f => (timesUsed[f.id] || 0) === min);
  };
  function best(candidates){
    let bestKey = null, bestFormula = null;
    shuffle(candidates).forEach(f => {
      const key = [priorityIds.has(f.id) ? 0 : 1, (topicUsed[f.topic] || 0) / topicSize[f.topic], f.id in lastUsedAt ? lastUsedAt[f.id] : -1];
      let better = !bestKey;
      if (bestKey) for (let i = 0; i < key.length; i++){ if (key[i] !== bestKey[i]){ better = key[i] < bestKey[i]; break; } }
      if (better){ bestKey = key; bestFormula = f; }
    });
    return bestFormula;
  }
  function use(f){
    timesUsed[f.id] = (timesUsed[f.id] || 0) + 1;
    topicUsed[f.topic] = (topicUsed[f.topic] || 0) + 1;
    lastUsedAt[f.id] = step;
  }
  return {
    /* одна формула для задания на сборку */
    one(prevTopic, prevIds){
      step++;
      let candidates = formulas.filter(f => !prevIds.has(f.id));
      if (!candidates.length) candidates = formulas.slice();
      candidates = leastUsed(candidates);
      const otherTopic = candidates.filter(f => f.topic !== prevTopic);
      const f = best(otherTopic.length ? otherTopic : candidates);
      use(f); return f;
    },
    /* группа формул для сопоставления */
    group(size, prevIds){
      step++;
      const group = [], topics = new Set();
      while (group.length < size){
        let candidates = formulas.filter(f => !prevIds.has(f.id) && !group.includes(f));
        if (!candidates.length) candidates = formulas.filter(f => !group.includes(f));
        if (!candidates.length) break;
        candidates = leastUsed(candidates);
        const newTopic = candidates.filter(f => !topics.has(f.topic));
        const f = best(newTopic.length ? newTopic : candidates);
        use(f); group.push(f); topics.add(f.topic);
      }
      return group;
    }
  };
}
function buildTasks(mode, count, pool, universe){
  const U = universe && universe.length ? universe : FORMULAS;
  const comp = composition(mode, count);
  const n = comp.build + comp.match;
  const isMatch = new Array(n).fill(false);
  for (let k = 0; k < comp.match; k++) isMatch[mode === "match" ? k : Math.min(n - 1, Math.floor((k + 0.5) * n / comp.match))] = true;
  const st = makeStream(U, pool);
  const out = [];
  let prevTopic = null, prevIds = new Set();
  for (let i = 0; i < n; i++){
    if (isMatch[i]){
      const g = st.group(GROUP, prevIds);
      prevIds = new Set(g.map(f => f.id)); prevTopic = null;
      out.push({ type: "match", fs: shuffle(g).map(f => f.id) });
    } else {
      const f = st.one(prevTopic, prevIds);
      prevIds = new Set([f.id]); prevTopic = f.topic;
      out.push({ type: "build", f: f.id });
    }
  }
  return out;
}
/* задания для набора формул (повтор ошибок): подбираем число заданий, чтобы вошли все формулы набора */
function tasksForPool(mode, pool, universe){
  const U = [...new Set([...(universe || FORMULAS), ...pool])];
  let n = Math.max(1, tasksToCover(mode, pool)), best = null, bestCov = -1;
  for (let k = 0; k < 25; k++, n++){
    for (let r = 0; r < 4; r++){
      const t = buildTasks(mode, n, pool, U);
      const ids = new Set(t.flatMap(x => x.type === "build" ? [x.f] : x.fs));
      const cov = pool.filter(f => ids.has(f.id)).length;
      if (cov === pool.length) return t;
      if (cov > bestCov){ bestCov = cov; best = t; }
    }
  }
  return best;
}
