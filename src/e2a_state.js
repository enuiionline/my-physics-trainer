
/* ===================== Состояние ===================== */
const LS_KEY = "ftr-settings-v1", LS_HIST = "ftr-history-v1";
const MODES = {
  build: { t: "Сборка и выводы", s: "Сборка", d: "Соберите формулу из величин, затем выберите верно выраженные из неё величины." },
  match: { t: "Сопоставление", s: "Сопоставление", d: "В каждом задании 5 формул, по возможности из разных тем: соедините названия с записью." },
  mixed: { t: "Смешанный тест", s: "Смешанный", d: "Задания на сборку чередуются с сопоставлением по 5 формул." }
};
/* b — секунд на формулу со сборкой и выводами, m — секунд на одну пару сопоставления */
const LIMITS = {
  off:   { t: "Без ограничения", s: "", b: 0, m: 0 },
  calm:  { t: "Спокойный", s: "Спокойный", b: 90, m: 30 },
  exam:  { t: "Экзаменационный", s: "Экзамен", b: 60, m: 20 },
  blitz: { t: "Блиц", s: "Блиц", b: 35, m: 12 }
};
let S = { screen: "start", mode: "build", count: 20, limit: "off", tasks: [], ti: 0, cur: null, results: [],
  clock: { acc: 0, since: null }, limitMs: 0, totalMs: 0, timeout: false, autoPaused: false,
  filter: "err", confirmExit: false, confirmClear: false, lastPool: null, prevCmp: null, topics: Object.keys(TOPICS) };
try {
  const saved = JSON.parse(localStorage.getItem(LS_KEY) || "null");
  if (saved){
    if (MODES[saved.mode]) S.mode = saved.mode;
    if (saved.count >= 10 && saved.count <= 45) S.count = saved.count;
    if (LIMITS[saved.limit]) S.limit = saved.limit;
    if (Array.isArray(saved.topics)){ const ok = saved.topics.filter(t => TOPICS[t]); if (ok.length) S.topics = ok; }
    else if (Array.isArray(saved.secs)){ const ok = Object.keys(TOPICS).filter(t => saved.secs.includes(t.split(".")[0])); if (ok.length) S.topics = ok; }
  }
} catch (e) {}
const saveSettings = () => { try { localStorage.setItem(LS_KEY, JSON.stringify({ mode: S.mode, count: S.count, limit: S.limit, topics: S.topics })); } catch (e) {} };
function loadHist(){ try { const h = JSON.parse(localStorage.getItem(LS_HIST) || "[]"); return Array.isArray(h) ? h : []; } catch (e) { return []; } }
function saveHist(h){ try { localStorage.setItem(LS_HIST, JSON.stringify(h.slice(-30))); } catch (e) {} }

/* ===================== Часы теста (паузы не входят во время) ===================== */
const clockNow = () => S.clock.acc + (S.clock.since ? Date.now() - S.clock.since : 0);
const isPaused = () => !S.clock.since;
function pauseClock(){ if (S.clock.since){ S.clock.acc = clockNow(); S.clock.since = null; } }
function resumeClock(){ if (!S.clock.since) S.clock.since = Date.now(); }
function fmtTime(ms){
  const s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60);
  if (m >= 60) return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}
const budgetOf = t => { const L = LIMITS[S.limit]; return t.type === "build" ? L.b * 1000 : L.m * 1000 * t.fs.length; };
function planLimit(p, lim){
  const L = LIMITS[lim]; if (!L.b) return 0;
  return (p.build * L.b + p.matchF * L.m) * 1000;
}

/* ===================== Ход теста ===================== */
/* формулы выбранных тем */
const universe = () => { const set = new Set(S.topics && S.topics.length ? S.topics : Object.keys(TOPICS)); return FORMULAS.filter(f => set.has(f.topic)); };
/* выбрана ровно одна тема: тест из всех её формул, каждая по одному разу */
const singleTopic = () => S.topics.length === 1 ? S.topics[0] : null;
function singleTopicTasks(mode, list){
  const fs = shuffle(list), n = fs.length;
  if (mode === "build" || (mode === "mixed" && n < 6)) return fs.map(f => ({ type: "build", f: f.id }));
  if (mode === "match"){
    const g = Math.ceil(n / GROUP), out = []; let i = 0;
    for (let k = 0; k < g; k++){ const sz = Math.floor(n / g) + (k < n % g ? 1 : 0); out.push({ type: "match", fs: fs.slice(i, i + sz).map(f => f.id) }); i += sz; }
    return out;
  }
  const rest = fs.slice(GROUP).map(f => ({ type: "build", f: f.id }));
  rest.splice(Math.floor(rest.length / 2), 0, { type: "match", fs: fs.slice(0, GROUP).map(f => f.id) });
  return rest;
}
/* что будет в тесте при текущих настройках */
function plan(){
  const st = singleTopic();
  if (st){
    const U = universe(), t = singleTopicTasks(S.mode, U), m = t.filter(x => x.type === "match");
    return { single: st, tasks: t.length, build: t.length - m.length, match: m.length, matchF: m.reduce((a, x) => a + x.fs.length, 0), formulas: U.length, sizes: m.map(x => x.fs.length) };
  }
  const c = composition(S.mode, S.count);
  return { single: null, tasks: c.build + c.match, build: c.build, match: c.match, matchF: c.match * GROUP, formulas: c.build + c.match * GROUP };
}
function topicsLabel(){
  const all = Object.keys(TOPICS);
  if (S.topics.length === all.length) return "";
  if (S.topics.length === 1) return "тема " + S.topics[0];
  const secs = Object.keys(SECTIONS).filter(sk => all.filter(t => t.split(".")[0] === sk).every(t => S.topics.includes(t)));
  const covered = all.filter(t => secs.includes(t.split(".")[0]));
  if (covered.length === S.topics.length) return "разделы " + secs.join(", ");
  return S.topics.length + " тем";
}
/* варианты «выводов величин»: 1–3 верных выражения и 3 неверных (сначала — для тех же величин) */
function derivedOptions(f){
  const D = DERIVED[f.name] || { ok: [], bad: [] };
  const lhs = t => t.split(" = ")[0];
  const ok = shuffle(D.ok).sort((a, b) => a[1] - b[1]).slice(0, 3);
  const L = new Set(ok.map(o => lhs(o[0])));
  const bad = shuffle(D.bad).sort((a, b) => ((L.has(lhs(a[0])) ? 0 : 1) - (L.has(lhs(b[0])) ? 0 : 1)) || (a[1] - b[1])).slice(0, 3);
  return shuffle([...ok.map(o => ({ t: "$" + o[0] + "$", ok: true })), ...bad.map(b => ({ t: "$" + b[0] + "$", ok: false }))]);
}
function startTest(mode, count, pool, tasks){
  S.mode = mode; S.tasks = tasks || (singleTopic() && !pool ? singleTopicTasks(mode, universe()) : buildTasks(mode, count, pool, universe())); S.ti = 0; S.results = [];
  S.clock = { acc: 0, since: Date.now() };
  S.limitMs = LIMITS[S.limit].b ? S.tasks.reduce((a, t) => a + budgetOf(t), 0) : 0;
  S.totalMs = 0; S.timeout = false; S.autoPaused = false; S.prevCmp = null;
  S.screen = "task"; S.confirmExit = false; S.lastPool = pool ? pool.map(f => f.id) : null;
  initTask(); render(); window.scrollTo({ top: 0 });
}
function initTask(){
  const t = S.tasks[S.ti];
  const t0 = clockNow();
  const lead = S.limitMs ? S.tasks.slice(0, S.ti).reduce((a, x) => a + budgetOf(x), 0) - t0 : 0;
  if (t.type === "build"){
    const f = byId[t.f];
    const nd = f.ans.length >= 7 ? 2 : 3;
    const tokens = shuffle([...f.ans, ...distractors(f, nd)]);
    S.cur = { kind: "build", tokens, slots: Array(f.ans.length).fill(null), active: 0, checked: false, ok: null,
      opts: derivedOptions(f), sel: [], cchecked: false, cok: null,
      t0, lead, tb: 0, tc: 0, tEnd: null };
  } else {
    S.cur = { kind: "match", names: shuffle(t.fs), forms: shuffle(t.fs), pairs: [], pick: null, checked: false, t0, lead, tEnd: null };
  }
}
const formulasTotal = () => S.tasks.reduce((n, t) => n + (t.type === "build" ? 1 : t.fs.length), 0);
const formulasDone = () => S.tasks.slice(0, S.ti).reduce((n, t) => n + (t.type === "build" ? 1 : t.fs.length), 0);

/* ----- сборка ----- */
function nextEmpty(from){
  const sl = S.cur.slots, n = sl.length;
  for (let k = 1; k <= n; k++){ const j = (from + k) % n; if (sl[j] == null) return j; }
  return -1;
}
function placeToken(i, s){
  const c = S.cur; if (c.checked) return;
  if (c.slots.includes(i)) return;
  if (s == null || s < 0) s = c.active;
  if (s == null || s < 0) s = c.slots.findIndex(x => x == null);
  if (s < 0) return;
  c.slots[s] = i;
  c.active = nextEmpty(s);
}
function clickSlot(s){
  const c = S.cur; if (c.checked) return;
  if (c.slots[s] != null) c.slots[s] = null;
  c.active = s;
}
function checkBuild(){
  const c = S.cur, t = S.tasks[S.ti], f = byId[t.f];
  if (c.checked || c.slots.some(x => x == null)) return;
  const keys = c.slots.map(i => c.tokens[i]);
  c.ok = checkAssembly(f, keys); c.checked = true; c.active = -1;
  c.tb = clockNow() - c.t0;
  const other = c.ok ? null : assembledOther(f, keys);
  c.alt = other ? other.id : null;
  S.results.push({ type: "build", f: f.id, keys, alt: c.alt, ok: c.ok, opts: c.opts, sel: [], cok: null, tb: c.tb, tc: 0, ms: c.tb });
}
function toggleOpt(i){
  const c = S.cur; if (c.cchecked) return;
  const k = c.sel.indexOf(i);
  if (k >= 0) c.sel.splice(k, 1); else c.sel.push(i);
}
function checkConcl(){
  const c = S.cur; if (c.cchecked || !c.sel.length) return;
  c.cok = c.opts.every((o, i) => o.ok === c.sel.includes(i));
  c.cchecked = true; c.tEnd = clockNow();
  c.tc = c.tEnd - c.t0 - c.tb;
  const r = S.results[S.results.length - 1];
  r.sel = c.sel.slice(); r.cok = c.cok; r.tc = c.tc; r.ms = c.tb + c.tc;
}
/* ----- сопоставление ----- */
function clickMI(side, id){
  const c = S.cur; if (c.checked) return;
  const col = side === "n" ? 0 : 1;
  const pi = c.pairs.findIndex(p => p[col] === id);
  if (!c.pick || c.pick.side === side){
    if (c.pick && c.pick.id === id){ c.pick = null; return; }
    if (pi >= 0) c.pairs.splice(pi, 1);
    c.pick = { side, id }; return;
  }
  const nameId = side === "n" ? id : c.pick.id;
  const formId = side === "f" ? id : c.pick.id;
  c.pairs = c.pairs.filter(p => p[0] !== nameId && p[1] !== formId);
  c.pairs.push([nameId, formId]); c.pick = null;
}
function checkMatch(){
  const c = S.cur; if (c.checked || c.pairs.length < c.names.length) return;
  c.checked = true; c.pick = null; c.tEnd = clockNow();
  const g = c.tEnd - c.t0, share = g / c.names.length;
  c.names.forEach(id => {
    const p = c.pairs.find(x => x[0] === id);
    S.results.push({ type: "match", f: id, chosen: p ? p[1] : null, ok: !!p && p[1] === id, ms: share, gms: g, gsize: c.names.length });
  });
}
function nextTask(){
  S.ti++;
  if (S.ti >= S.tasks.length){ finish(false); return; }
  initTask(); render();
  const el = document.getElementById("app"); if (el) el.scrollIntoView({ block: "start" });
}
/* timeout = true: время вышло, всё недоделанное засчитывается как «не успели» */
function finish(timeout){
  const now = clockNow(); pauseClock();
  const c = S.cur;
  const missed = (type, id, ms) => S.results.push({ type, f: id, missed: true, ok: false, cok: false, ms, tb: ms, tc: 0, keys: [], opts: [], sel: [] });
  if (c && S.ti < S.tasks.length){
    const t = S.tasks[S.ti];
    if (c.kind === "build"){
      if (c.checked && !c.cchecked){
        const r = S.results[S.results.length - 1];
        r.cok = false; r.skipped = true; r.tc = now - c.t0 - c.tb; r.ms = r.tb + r.tc;
      } else if (!c.checked && timeout) missed("build", t.f, now - c.t0);
    } else if (!c.checked && timeout){
      c.names.forEach(id => missed("match", id, (now - c.t0) / c.names.length));
    }
    if (timeout) S.tasks.slice(S.ti + 1).forEach(x => (x.type === "build" ? [x.f] : x.fs).forEach(id => missed(x.type, id, 0)));
  }
  S.totalMs = now; S.timeout = !!timeout;
  S.screen = "result"; S.confirmExit = false;
  S.filter = S.results.some(r => !resOK(r)) ? "err" : "all";
  recordHistory();
  render(); window.scrollTo({ top: 0 });
}
const resOK = r => r.type === "build" ? (r.ok && r.cok) : r.ok;
function stats(){
  const R = S.results;
  const b = R.filter(r => r.type === "build"), m = R.filter(r => r.type === "match");
  const bOk = b.filter(r => r.ok).length, cOk = b.filter(r => r.cok).length, mOk = m.filter(r => r.ok).length;
  const pts = bOk + cOk + mOk, max = b.length * 2 + m.length;
  return { b, m, bOk, cOk, mOk, pts, max, pct: max ? Math.round(pts / max * 100) : 0, answered: R.filter(r => !r.missed) };
}
function recordHistory(){
  if (!S.results.length) return;
  const st = stats(), done = st.answered.length;
  const h = loadHist();
  S.prevCmp = [...h].reverse().find(x => x.mode === S.mode && x.done > 0) || null;
  h.push({ d: Date.now(), mode: S.mode, lim: S.limit, t: S.tasks.length, top: topicsLabel(), n: S.results.length, done, pct: st.pct, ms: S.totalMs, avg: done ? S.totalMs / done : 0, to: S.timeout });
  saveHist(h);
}
