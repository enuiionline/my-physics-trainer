
/* ===================== Рендер и события ===================== */
function render(){
  const keep = {};
  document.querySelectorAll("[data-keep-scroll]").forEach(el => { keep[el.id] = el.scrollTop; });
  const app = document.getElementById("app");
  app.innerHTML = S.screen === "start" ? viewStart() : S.screen === "task" ? viewTask() : viewResult();
  const tr = document.getElementById("topRight");
  tr.innerHTML = S.screen === "task"
    ? `<button class="btn ghost" data-act="exit">${S.confirmExit ? "Точно завершить? Нажмите ещё раз" : "Завершить тест"}</button>`
    : S.screen === "result" ? `<button class="btn ghost" data-act="settings">Настройки</button>`
    : "";
  const nav = document.getElementById("topNav");
  if (nav) nav.hidden = S.screen === "task";
  if (S.screen === "start") applyRefFilter();
  Object.keys(keep).forEach(id => { const el = document.getElementById(id); if (el) el.scrollTop = keep[id]; });
}
function focusAfter(sel){ const el = document.querySelector(sel); if (el) el.focus({ preventScroll: true }); }

document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;
  if (act !== "exit" && S.confirmExit){ S.confirmExit = false; }
  if (act !== "clearHist" && S.confirmClear){ S.confirmClear = false; }
  switch (act){
    case "home": e.preventDefault(); if (S.screen !== "task"){ S.screen = "start"; render(); } return;
    case "navHome": e.preventDefault(); if (S.screen !== "task"){ S.screen = "start"; render(); window.scrollTo({ top: 0, behavior: "smooth" }); } return;
    case "mode": S.mode = el.dataset.mode; saveSettings(); render(); focusAfter(`#mode-${S.mode}`); return;
    case "preset": if (singleTopic()) return; S.count = +el.dataset.n; saveSettings(); render(); return;
    case "secT": {
      const sk = el.dataset.sec, tops = Object.keys(TOPICS).filter(t => t.split(".")[0] === sk);
      const allOn = tops.every(t => S.topics.includes(t));
      const next = allOn ? S.topics.filter(t => !tops.includes(t)) : Object.keys(TOPICS).filter(t => tops.includes(t) || S.topics.includes(t));
      if (!next.length) return;
      S.topics = next; saveSettings(); render(); focusAfter(`#secT-${sk}`); return;
    }
    case "topic": {
      const t = el.dataset.t, on = S.topics.includes(t);
      if (on && S.topics.length === 1) return;
      S.topics = on ? S.topics.filter(x => x !== t) : Object.keys(TOPICS).filter(x => x === t || S.topics.includes(x));
      saveSettings(); render(); focusAfter(`#tp-${t.replace(".", "-")}`); return;
    }
    case "topicsAll": S.topics = Object.keys(TOPICS); saveSettings(); render(); return;
    case "limit": S.limit = el.dataset.lim; saveSettings(); render(); focusAfter(`#lim-${S.limit}`); return;
    case "pause": if (S.screen === "task" && !S.limitMs){ pauseClock(); S.autoPaused = false; render(); focusAfter("#resumeBtn"); } return;
    case "resume": resumeClock(); S.autoPaused = false; render(); return;
    case "clearHist":
      if (!S.confirmClear){ S.confirmClear = true; render(); setTimeout(() => { if (S.confirmClear){ S.confirmClear = false; if (S.screen === "start") render(); } }, 3500); }
      else { S.confirmClear = false; saveHist([]); try { localStorage.removeItem(LS_HIST); } catch (e) {} render(); }
      return;
    case "start": startTest(S.mode, S.count); return;
    case "tok": placeToken(+el.dataset.i); render(); return;
    case "slot": clickSlot(+el.dataset.s); render(); return;
    case "reset": S.cur.slots = S.cur.slots.map(() => null); S.cur.active = 0; render(); return;
    case "checkBuild": checkBuild(); render(); { const c = document.getElementById("concl"); if (c) setTimeout(() => c.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60); } return;
    case "opt": toggleOpt(+el.dataset.i); render(); focusAfter(`[data-act="opt"][data-i="${el.dataset.i}"]`); return;
    case "checkConcl": checkConcl(); render(); focusAfter("#nextBtn"); return;
    case "next": nextTask(); return;
    case "sheetPick": { const c = S.cur; if (!c.sheet) return; const nm = c.sheet; c.pick = { side: "n", id: nm }; clickMI("f", el.dataset.id); c.sheet = null; render(); focusAfter(`[data-act="mi"][data-side="n"][data-id="${nm}"]`); return; }
    case "sheetClose": { const nm = S.cur.sheet; S.cur.sheet = null; render(); if (nm) focusAfter(`[data-act="mi"][data-side="n"][data-id="${nm}"]`); return; }
    case "sheetUnpair": { const c = S.cur, nm = c.sheet; c.pairs = c.pairs.filter(p => p[0] !== nm); c.sheet = null; render(); focusAfter(`[data-act="mi"][data-side="n"][data-id="${nm}"]`); return; }
    case "mi":
      if (el.dataset.side === "n" && window.matchMedia("(max-width: 760px)").matches){ S.cur.pick = null; S.cur.sheet = el.dataset.id; render(); focusAfter(".sheet-list .mi"); return; }
      clickMI(el.dataset.side, el.dataset.id); render(); focusAfter(`[data-act="mi"][data-side="${el.dataset.side}"][data-id="${el.dataset.id}"]`); return;
    case "clearPairs": S.cur.pairs = []; S.cur.pick = null; render(); return;
    case "checkMatch": checkMatch(); render(); focusAfter("#nextBtn"); return;
    case "exit":
      if (!S.confirmExit){ S.confirmExit = true; render(); setTimeout(() => { if (S.confirmExit){ S.confirmExit = false; if (S.screen === "task") render(); } }, 3500); }
      else finish(false);
      return;
    case "filter": S.filter = el.dataset.f; render(); return;
    case "again": startTest(S.mode, S.count); return;
    case "settings": S.screen = "start"; render(); window.scrollTo({ top: 0 }); return;
    case "retryErr": {
      const pool = [...new Set(S.results.filter(r => !resOK(r)).map(r => r.f))].map(id => byId[id]);
      if (!pool.length) return;
      const tasks = tasksForPool(S.mode, pool, universe());
      startTest(S.mode, tasks.length, pool, tasks);
      return;
    }
  }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && S.cur && S.cur.sheet){ const nm = S.cur.sheet; S.cur.sheet = null; render(); focusAfter(`[data-act="mi"][data-side="n"][data-id="${nm}"]`); }
});
document.addEventListener("input", e => {
  if (e.target.id === "countRange"){
    S.count = +e.target.value; saveSettings();
    const out = document.getElementById("countOut"); if (out) out.textContent = S.count;
    const est = document.getElementById("estimate"); if (est) est.textContent = estimateText();
    const cn = document.getElementById("countNote"); if (cn) cn.textContent = countNote();
    document.querySelectorAll('[data-act="preset"]').forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.n === S.count)));
  }
});
/* перетаскивание величин в ячейки (мышь) */
document.addEventListener("dragstart", e => {
  const t = e.target.closest && e.target.closest(".tok");
  if (!t || t.classList.contains("used")) return;
  e.dataTransfer.setData("text/plain", t.dataset.i);
  e.dataTransfer.effectAllowed = "move";
});
document.addEventListener("dragover", e => {
  const s = e.target.closest && e.target.closest(".slot");
  if (!s || s.disabled) return;
  e.preventDefault();
  document.querySelectorAll(".slot.drop").forEach(x => x !== s && x.classList.remove("drop"));
  s.classList.add("drop");
});
document.addEventListener("dragleave", e => { const s = e.target.closest && e.target.closest(".slot"); if (s) s.classList.remove("drop"); });
document.addEventListener("drop", e => {
  const s = e.target.closest && e.target.closest(".slot");
  if (!s || s.disabled || !S.cur || S.cur.kind !== "build") return;
  e.preventDefault();
  const i = +e.dataTransfer.getData("text/plain");
  if (Number.isNaN(i)) return;
  const k = +s.dataset.s;
  if (S.cur.slots.includes(i)) return;
  S.cur.slots[k] = i; S.cur.active = nextEmpty(k);
  render();
});

/* ход часов: обновляем только цифры, без перерисовки задания */
setInterval(() => {
  if (S.screen !== "task" || isPaused() || !S.cur) return;
  const now = clockNow();
  if (S.limitMs && now >= S.limitMs){ finish(true); return; }
  const tot = document.getElementById("clkTotal");
  if (tot){
    const left = S.limitMs - now;
    tot.textContent = fmtTime(S.limitMs ? left : now);
    if (S.limitMs) tot.classList.toggle("warn", left < 60000);
  }
  const tk = document.getElementById("clkTask");
  if (tk){
    const tt = (S.cur.tEnd != null ? S.cur.tEnd : now) - S.cur.t0;
    tk.textContent = fmtTime(tt);
    const bud = S.limitMs ? budgetOf(S.tasks[S.ti]) : 0;
    tk.classList.toggle("over", !!bud && tt > bud);
  }
  const lb = document.getElementById("clkLeftBar");
  if (lb){ const left = Math.max(0, S.limitMs - now); lb.style.width = (left / S.limitMs * 100).toFixed(2) + "%"; lb.classList.toggle("warn", left < 60000); }
}, 250);
/* без лимита: если ученик ушёл со вкладки, секундомер встаёт на паузу */
document.addEventListener("visibilitychange", () => {
  if (document.hidden && S.screen === "task" && !S.limitMs && !isPaused()){ pauseClock(); S.autoPaused = true; render(); }
});

/* фоновые физические величины */
(function deco(){
  const items = [
    ["F = ma", 3, 9, 30], ["λ", 92, 7, 64], ["Ω", 6, 38, 52], ["ε₀", 95, 33, 40], ["pV = νRT", 1, 68, 26],
    ["hν", 90, 60, 46], ["Φ", 8, 88, 58], ["ΔU", 93, 86, 38], ["υ₀", 46, 2, 30], ["ω", 70, 95, 44],
    ["E = hν", 78, 20, 24], ["q", 20, 96, 40], ["μ", 55, 97, 34], ["ℰ", 97, 47, 48], ["g", 2, 52, 36], ["T = 2π√(l/g)", 30, 99, 20]
  ];
  document.getElementById("deco").innerHTML = items.map(([t, x, y, s]) => `<span style="left:${x}%;top:${y}%;font-size:${s}px;transform:translate(-${x}%,-${y}%)">${esc(t)}</span>`).join("");
})();

/* запуск (с сохранением состояния при обновлении страницы в просмотрщике) */
window.claude?.hot?.snapshot?.(() => ({ S }));
function boot(data){
  if (data && data.S && data.S.screen) S = data.S;
  ensureRef();
  render();
  handleHash();
}
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
