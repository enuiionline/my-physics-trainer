
/* ===================== Справочник формул ===================== */
const LS_LEARN = "ftr-learned-v1";
function getLearned(){ try { const a = JSON.parse(localStorage.getItem(LS_LEARN) || "[]"); return new Set(Array.isArray(a) ? a : []); } catch (e) { return new Set(); } }
function setLearned(set){ try { localStorage.setItem(LS_LEARN, JSON.stringify([...set])); } catch (e) {} }
let LEARNED = getLearned();
function ensureRef(){ if (!S.ref) S.ref = { q: "", sec: "all", hide: false, todo: false }; if (S.confirmRefReset == null) S.confirmRefReset = false; }
ensureRef();
const norm = s => String(s).toLowerCase().replace(/ё/g, "е");
const plainTex = t => t.replace(/\\[a-z]+/g, "").replace(/[{}_^\\]/g, "");
const REF_Q = Object.fromEntries(FORMULAS.map(f => [f.id, " " + norm([
  f.name, f.topic, TOPICS[f.topic], SECTIONS[f.sec],
  ...[...new Set(f.ans)].map(k => V[k] ? V[k][1] + " " + plainTex(V[k][0]) : k),
  plainTex(formulaTex(f))
].join(" ")).replace(/[^a-zа-я0-9.α-ωℰ]+/g, " ")]));
/* короткое слово ищем с начала слова («ома» → «закон Ома»), длинное — и внутри («ёмкость» → «электроёмкость») */
const refMatch = (text, w) => w.length >= 5 ? text.includes(w) : text.includes(" " + w);

function refCard(f){
  const learned = LEARNED.has(f.id);
  const ok = (DERIVED[f.name] || { ok: [] }).ok.map(o => o[0]);
  return `<article class="rcard ${learned ? "learned" : ""}" id="rc-${f.id}" data-id="${f.id}" data-sec="${f.sec}">
    <div class="rc-h"><span class="rc-name">${esc(f.name)}</span>
      <button class="rc-learn" data-act="learn" data-id="${f.id}" aria-pressed="${learned}" aria-label="Отметить «${esc(f.name)}» как выученную"><span class="ck" aria-hidden="true">✓</span><span>Выучил</span></button></div>
    <div class="rc-f">
      <span class="rc-formula">${formulaHTML(f)}</span>
      <button class="rc-cover" data-act="reveal" data-id="${f.id}">Вспомните формулу и нажмите, чтобы проверить</button>
    </div>
    <div class="rc-leg">${legendHTML(f)}</div>
    ${chLinks(f)}
    <details class="rc-more"><summary>Как выразить величины · ${ok.length}</summary>
      <ul class="rc-list rc-der">${ok.map(t => `<li>${M(t)}</li>`).join("")}</ul>
    </details>
  </article>`;
}
function viewRef(){
  ensureRef();
  const R = S.ref;
  const total = FORMULAS.length, done = FORMULAS.filter(f => LEARNED.has(f.id)).length;
  const secNames = { "1": "Механика", "2": "МКТ и термодинамика", "3": "Электродинамика", "4": "Квантовая физика" };
  const bySec = {};
  FORMULAS.forEach(f => ((bySec[f.sec] = bySec[f.sec] || {})[f.topic] = (bySec[f.sec][f.topic] || [])).push(f));
  const todoN = total - done;
  return `<section class="ref ${R.hide ? "hidef" : ""}" id="ref" aria-label="Справочник формул">
    <div class="ref-head">
      <div>
        <span class="eyebrow">Справочник · раздел 2 кодификатора</span>
        <h2 class="ref-title">Все формулы ЕГЭ по физике</h2>
        <p class="muted">${total} ${plural(total, "формула", "формулы", "формул")} по 16 темам: запись, расшифровка величин и то, как выразить из формулы каждую величину. Включите «Скрыть формулы», чтобы проверять себя как по карточкам, и отмечайте выученное.</p>
      </div>
      <div class="card ref-prog">
        <div class="rp-top"><span class="clk-lbl">Выучено</span><span class="rp-num"><b id="refDone">${done}</b> из ${total}</span></div>
        <div class="bar"><i id="refBar" style="width:${(done / total * 100).toFixed(1)}%;background:var(--ok)"></i></div>
        <div class="rp-act">
          <button class="btn primary sm" data-act="refTrain" id="refTrainBtn" ${todoN ? "" : "disabled"}>Тренировать невыученные · <span id="refTodoN">${todoN}</span></button>
          <button class="btn ghost sm" data-act="refReset" id="refResetBtn" ${done ? "" : "disabled"}>${S.confirmRefReset ? "Точно сбросить?" : "Сбросить отметки"}</button>
        </div>
      </div>
    </div>
    <div class="ref-bar">
      <div class="ref-row">
        <label class="search"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5"/><path d="M11 11l3.5 3.5"/></svg>
          <input type="search" id="refSearch" placeholder="Поиск: закон, величина, тема…" aria-label="Поиск по справочнику" value="${esc(R.q)}" autocomplete="off"></label>
        <button class="tgl" data-act="refHide" id="refHideBtn" aria-pressed="${R.hide}"><span class="sw" aria-hidden="true"></span>Скрыть формулы</button>
        <button class="tgl" data-act="refTodo" id="refTodoBtn" aria-pressed="${R.todo}"><span class="sw" aria-hidden="true"></span><span class="lt-long">Только невыученные</span><span class="lt-short">Невыученные</span></button>
      </div>
      <div class="secchips" role="group" aria-label="Раздел">
        ${[["all", "Все разделы"], ...Object.keys(SECTIONS).map(k => [k, secNames[k]])].map(([k, t]) =>
          `<button data-act="refSec" data-sec="${k}" aria-pressed="${R.sec === k}">${esc(t)}</button>`).join("")}
        <span class="ref-count muted" id="refCount"></span>
      </div>
    </div>
    <nav class="tjump" aria-label="Темы">
      ${Object.keys(TOPICS).map(t => `<button data-act="refJump" data-t="${t}" title="${esc(TOPICS[t])}">${t} <span>${esc(TOPICS[t])}</span></button>`).join("")}
    </nav>
    ${Object.keys(SECTIONS).map(sk => `
      <div class="rsec" data-sec="${sk}">
        <div class="rsec-h"><span class="num">${sk}</span><h3>${esc(SECTIONS[sk])}</h3>
          <span class="cnt">${Object.values(bySec[sk]).flat().length} ${plural(Object.values(bySec[sk]).flat().length, "формула", "формулы", "формул")} · выучено <b data-secdone="${sk}">${Object.values(bySec[sk]).flat().filter(f => LEARNED.has(f.id)).length}</b></span></div>
        ${Object.keys(bySec[sk]).sort((a, b) => parseFloat(a.split(".")[1]) - parseFloat(b.split(".")[1])).map(tk => `
          <div class="rtopic" id="rt-${tk.replace(".", "-")}">
            <div class="rtopic-h"><span class="code">${tk}</span><h4>${esc(TOPICS[tk])}</h4><span class="muted" style="font-size:13px">${bySec[sk][tk].length}</span></div>
            <div class="rgrid">${bySec[sk][tk].map(refCard).join("")}</div>
          </div>`).join("")}
      </div>`).join("")}
    <div class="empty card" id="refEmpty" hidden>Ничего не найдено. Попробуйте другое слово или сбросьте фильтры.</div>
  </section>`;
}
function applyRefFilter(){
  const root = document.getElementById("ref"); if (!root) return;
  const q = norm(S.ref.q.trim());
  const words = q ? q.split(/\s+/) : [];
  let shown = 0;
  root.querySelectorAll(".rcard").forEach(c => {
    const id = c.dataset.id;
    const ok = (S.ref.sec === "all" || c.dataset.sec === S.ref.sec) && words.every(w => refMatch(REF_Q[id], w)) && (!S.ref.todo || !LEARNED.has(id));
    c.hidden = !ok; if (ok) shown++;
  });
  root.querySelectorAll(".rtopic").forEach(t => { t.hidden = !t.querySelector(".rcard:not([hidden])"); });
  root.querySelectorAll(".rsec").forEach(t => { t.hidden = !t.querySelector(".rcard:not([hidden])"); });
  root.querySelectorAll('[data-act="refJump"]').forEach(b => { const t = document.getElementById("rt-" + b.dataset.t.replace(".", "-")); b.disabled = !t || t.hidden; });
  const em = document.getElementById("refEmpty"); if (em) em.hidden = shown > 0;
  const cnt = document.getElementById("refCount"); if (cnt) cnt.textContent = `Показано: ${shown}`;
}
function updateRefProgress(){
  const total = FORMULAS.length, done = FORMULAS.filter(f => LEARNED.has(f.id)).length;
  const d = document.getElementById("refDone"); if (d) d.textContent = done;
  const b = document.getElementById("refBar"); if (b) b.style.width = (done / total * 100).toFixed(1) + "%";
  const n = document.getElementById("refTodoN"); if (n) n.textContent = total - done;
  const tb = document.getElementById("refTrainBtn"); if (tb) tb.disabled = done === total;
  const rb = document.getElementById("refResetBtn"); if (rb) rb.disabled = done === 0;
  document.querySelectorAll("[data-secdone]").forEach(el => { el.textContent = FORMULAS.filter(f => f.sec === el.dataset.secdone && LEARNED.has(f.id)).length; });
}
function scrollToRef(){
  const go = () => { const el = document.getElementById("ref"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); };
  if (S.screen !== "start"){ S.screen = "start"; render(); setTimeout(go, 30); } else go();
}
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;
  if (act !== "refReset" && S.confirmRefReset){ S.confirmRefReset = false; const rb = document.getElementById("refResetBtn"); if (rb) rb.textContent = "Сбросить отметки"; }
  switch (act){
    case "goRef": e.preventDefault(); scrollToRef(); return;
    case "goSetup": { const s = document.getElementById("setup"); if (s) s.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    case "refSec":
      S.ref.sec = el.dataset.sec;
      document.querySelectorAll('[data-act="refSec"]').forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sec === S.ref.sec)));
      applyRefFilter(); return;
    case "refHide": {
      S.ref.hide = !S.ref.hide;
      const root = document.getElementById("ref");
      root.classList.toggle("hidef", S.ref.hide);
      root.querySelectorAll(".rcard.reveal").forEach(c => c.classList.remove("reveal"));
      el.setAttribute("aria-pressed", String(S.ref.hide)); return;
    }
    case "refTodo": S.ref.todo = !S.ref.todo; el.setAttribute("aria-pressed", String(S.ref.todo)); applyRefFilter(); return;
    case "reveal": { const c = document.getElementById("rc-" + el.dataset.id); if (c) c.classList.add("reveal"); return; }
    case "learn": {
      const id = el.dataset.id;
      if (LEARNED.has(id)) LEARNED.delete(id); else LEARNED.add(id);
      setLearned(LEARNED);
      const on = LEARNED.has(id);
      el.setAttribute("aria-pressed", String(on));
      const c = document.getElementById("rc-" + id); if (c) c.classList.toggle("learned", on);
      updateRefProgress();
      if (S.ref.todo && on) setTimeout(applyRefFilter, 350);
      return;
    }
    case "refJump": { const t = document.getElementById("rt-" + el.dataset.t.replace(".", "-")); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    case "refReset":
      if (!S.confirmRefReset){ S.confirmRefReset = true; el.textContent = "Точно сбросить? Нажмите ещё раз"; setTimeout(() => { if (S.confirmRefReset){ S.confirmRefReset = false; const rb = document.getElementById("refResetBtn"); if (rb) rb.textContent = "Сбросить отметки"; } }, 3500); }
      else {
        S.confirmRefReset = false; LEARNED = new Set(); setLearned(LEARNED);
        el.textContent = "Сбросить отметки";
        document.querySelectorAll(".rcard.learned").forEach(c => c.classList.remove("learned"));
        document.querySelectorAll('[data-act="learn"]').forEach(b => b.setAttribute("aria-pressed", "false"));
        updateRefProgress(); applyRefFilter();
      }
      return;
    case "refTrain": {
      const all = FORMULAS.filter(f => !LEARNED.has(f.id));
      if (!all.length) return;
      const inSecs = all.filter(f => S.topics.includes(f.topic));
      const pool = inSecs.length ? inSecs : all;
      const U = [...new Set([...universe(), ...pool])];
      if (tasksToCover(S.mode, pool) > S.count) startTest(S.mode, S.count, pool, buildTasks(S.mode, S.count, pool, U));
      else { const tasks = tasksForPool(S.mode, pool, U); startTest(S.mode, tasks.length, pool, tasks); }
      return;
    }
  }
});
document.addEventListener("input", e => {
  if (e.target.id === "refSearch"){ S.ref.q = e.target.value; applyRefFilter(); }
});

/* ===================== Переходы по адресу (из Чертёжника) =====================
   #ref — справочник, #f74 — формула в справочнике, #train-f13-f17 — тест на сборку из этих формул */
/* ссылки из карточки справочника в Чертёжник: задача, где нужна формула, и опыт, к которому она относится */
function chLinks(f){
  const t = CH_BY_FORMULA[f.id], x = CH_EXP_BY_FORMULA[f.id];
  if (!t && !x) return "";
  return `<div class="rc-chs">${t ? `<a class="rc-ch" href="chertezhnik/index.html#${t.type}">Задача с чертежом: ${esc(t.name)} →</a>` : ""}${x ? `<a class="rc-ch" href="chertezhnik/index.html#x-${x.id}">${esc(x.name)} →</a>` : ""}</div>`;
}
function clearHash(){ try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} }
function showRefCard(id){
  ensureRef();
  S.ref.q = ""; S.ref.sec = "all"; S.ref.todo = false;
  S.screen = "start"; render();
  setTimeout(() => {
    const card = document.getElementById("rc-" + id); if (!card) return;
    card.classList.add("reveal", "flash");
    const more = card.querySelector("details"); if (more) more.open = true;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => card.classList.remove("flash"), 2600);
  }, 60);
}
function handleHash(){
  const h = location.hash.slice(1);
  if (!h || S.screen === "task") return;
  if (h === "ref"){ scrollToRef(); return; }
  if (/^f\d+$/.test(h) && byId[h]){ showRefCard(h); return; }
  if (/^train(-f\d+)+$/.test(h)){
    const pool = h.split("-").slice(1).map(id => byId[id]).filter(Boolean);
    if (!pool.length) return;
    clearHash();
    const keep = S.mode, tasks = tasksForPool("build", pool, pool);
    startTest("build", tasks.length, pool, tasks);
    S.mode = keep;
  }
}
window.addEventListener("hashchange", handleHash);
