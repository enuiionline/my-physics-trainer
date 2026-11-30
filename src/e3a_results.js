
/* ===================== Экран: результат ===================== */
function legendHTML(f){
  const keys = [...new Set(f.ans)];
  return "где " + keys.map(k => `${M(varTex(k))} — ${esc(V[k] ? V[k][1] : k)}`).join("; ");
}
function viewResultItem(r){
  const f = byId[r.f];
  const good = resOK(r);
  let pills = "", body = "";
  const tPill = r.missed ? "" : `<span class="pill time" title="Время на формулу">⏱ ${fmtTime(r.ms)}</span>`;
  if (r.missed){
    pills = `<span class="pill bad">⏱ Не успели</span>`;
  } else if (r.type === "build"){
    pills = `${tPill}<span class="pill ${r.ok ? "ok" : "bad"}">Сборка ${r.ok ? "✓" : "✕"}</span><span class="pill ${r.cok ? "ok" : "bad"}">Выводы ${r.cok ? "✓" : "✕"}</span>`;
    body += `<div class="row"><span class="lbl">Время:</span><span class="muted">сборка ${fmtTime(r.tb)}${r.skipped ? "" : ` · выводы ${fmtTime(r.tc)}`}</span></div>`;
    if (!r.ok) body += `<div class="row"><span class="lbl">Ваш вариант:</span><span class="strike">${formulaHTML(f, r.keys)}</span></div>`;
    if (!r.ok && r.alt) body += `<div class="row"><span class="muted">Это верная формула «${esc(byId[r.alt].name)}», а в задании нужна «${esc(f.name)}».</span></div>`;
    if (r.skipped) body += `<div class="row"><span class="lbl">Выводы:</span><span class="muted">тест завершён до проверки выводов</span></div>`;
    else if (!r.cok){
      const lines = r.opts.map((o, i) => {
        const on = r.sel.includes(i);
        if (o.ok && !on) return `<li><span class="tag miss">пропущен</span><span>${richHTML(o.t)}</span></li>`;
        if (!o.ok && on) return `<li><span class="tag false">лишний</span><span>${richHTML(o.t)} <span class="muted">— это неверно</span></span></li>`;
        return "";
      }).join("");
      body += `<div class="row"><span class="lbl">Ошибки в выводах:</span></div><ul class="minis">${lines}</ul>`;
    }
  } else {
    pills = `${tPill}<span class="pill ${r.ok ? "ok" : "bad"}">Сопоставление ${r.ok ? "✓" : "✕"}</span>`;
    body += `<div class="row"><span class="lbl">Время:</span><span class="muted">группа из ${r.gsize} ${plural(r.gsize, "пары", "пар", "пар")} за ${fmtTime(r.gms)}, в среднем ${fmtTime(r.ms)} на пару</span></div>`;
    if (!r.ok && r.chosen){
      const ch = byId[r.chosen];
      body += `<div class="row"><span class="lbl">Вы выбрали:</span><span class="strike">${formulaHTML(ch)}</span><span class="muted">— это «${esc(ch.name)}»</span></div>`;
    }
  }
  return `<article class="item ${good ? "good" : "bad"}">
    <div class="item-h"><div style="display:flex;flex-direction:column;gap:6px;min-width:0">
      <span class="chip" style="align-self:flex-start"><span class="code">${f.topic}</span>${esc(TOPICS[f.topic])}</span>
      <b>${esc(f.name)}</b></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${pills}</div></div>
    <div class="formula">${formulaHTML(f)}</div>
    <div class="legend">${legendHTML(f)}</div>
    ${body}
  </article>`;
}
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
/* карточка времени: показатели + «где ушло больше всего времени» */
function viewTimeCard(st){
  const A = st.answered;
  const ab = A.filter(r => r.type === "build"), am = A.filter(r => r.type === "match");
  const per = A.length ? S.totalMs / A.length : 0;
  const tiles = [];
  tiles.push([fmtTime(S.totalMs), S.limitMs ? `из ${fmtTime(S.limitMs)} по лимиту` : "общее время без пауз"]);
  tiles.push([A.length ? fmtTime(per) : "—", "в среднем на формулу"]);
  if (ab.length) tiles.push([fmtTime(avg(ab.map(r => r.tb))), "на сборку формулы"]);
  const ac = ab.filter(r => !r.skipped);
  if (ac.length) tiles.push([fmtTime(avg(ac.map(r => r.tc))), "на выбор выводов"]);
  if (am.length) tiles.push([fmtTime(avg(am.map(r => r.ms))), "на одну пару"]);
  let cmp = "";
  const P = S.prevCmp;
  if (P && P.avg && A.length){
    const d = per - P.avg;
    if (Math.abs(d) < 1000) cmp = `<span class="delta same"><b aria-hidden="true">●</b> Темп как в прошлый раз (${fmtTime(P.avg)} на формулу)</span>`;
    else if (d < 0) cmp = `<span class="delta up"><b aria-hidden="true">▲</b> Быстрее прошлой попытки на ${fmtTime(-d)} на формулу (было ${fmtTime(P.avg)})</span>`;
    else cmp = `<span class="delta down"><b aria-hidden="true">▼</b> Медленнее прошлой попытки на ${fmtTime(d)} на формулу (было ${fmtTime(P.avg)})</span>`;
  }
  const top = A.filter(r => r.ms > 0).slice().sort((x, y) => y.ms - x.ms).slice(0, 8);
  const maxMs = top.length ? top[0].ms : 1;
  const avgMs = avg(A.map(r => r.ms));
  const avgPos = Math.min(100, avgMs / maxMs * 100);
  const chart = top.length >= 3 ? `
    <div class="tchart">
      <div class="tchart-h"><h3>Дольше всего думали</h3><span class="muted" style="font-size:13px"><span class="avg-key" aria-hidden="true"></span>среднее ${fmtTime(avgMs)}</span></div>
      <div class="trows" role="list">
        ${top.map(r => {
          const f = byId[r.f], ok = resOK(r);
          const det = r.type === "build" ? `сборка ${fmtTime(r.tb)}${r.skipped ? "" : ` · выводы ${fmtTime(r.tc)}`}` : `сопоставление, группа ${fmtTime(r.gms)}`;
          return `<div class="trow" role="listitem" tabindex="0">
            <span class="tname"><span class="st ${ok ? "ok" : "bad"}" aria-label="${ok ? "верно" : "с ошибкой"}">${ok ? "✓" : "✕"}</span><span class="tn">${esc(f.name)}</span></span>
            <span class="ttrack"><span class="tfill" style="--w:${(r.ms / maxMs).toFixed(4)}"></span><span class="tval">${fmtTime(r.ms)}</span><span class="tavg" style="left:calc((100% - 52px) * ${(avgPos / 100).toFixed(4)})" aria-hidden="true"></span></span>
            <span class="ttip" role="tooltip"><b>${esc(f.name)}</b><span>${fmtTime(r.ms)} · ${det}</span><span>${ok ? "✓ решено верно" : "✕ есть ошибки"}</span></span>
          </div>`;
        }).join("")}
      </div>
    </div>` : "";
  return `<section class="card timecard">
    <div class="tc-h"><h2>Время выполнения</h2>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${LIMITS[S.limit].b ? `<span class="pill time">⏱ ${esc(LIMITS[S.limit].t)}</span>` : ""}${S.timeout ? `<span class="pill bad">Время вышло</span>` : ""}</div></div>
    <div class="kv" style="--kvn:${Math.min(tiles.length, 5)}">${tiles.map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join("")}</div>
    ${cmp}
    ${chart}
  </section>`;
}
function viewResult(){
  const st = stats();
  const R = S.results;
  const { b, m, bOk, cOk, mOk, pts, max, pct } = st;
  const errs = R.filter(r => !resOK(r));
  const missedN = R.filter(r => r.missed).length;
  const msg = pct >= 90 ? "Отлично: формулы и их смысл под контролем." : pct >= 70 ? "Хороший результат. Разберите ошибки ниже." : pct >= 45 ? "Есть пробелы — повторите формулы с ошибками." : "Стоит повторить эти темы и пройти тест ещё раз.";
  const secs = {};
  R.forEach(r => {
    const sc = byId[r.f].sec, s = (secs[sc] = secs[sc] || { p: 0, m: 0 });
    if (r.type === "build"){ s.p += (r.ok ? 1 : 0) + (r.cok ? 1 : 0); s.m += 2; } else { s.p += r.ok ? 1 : 0; s.m += 1; }
  });
  const C = 2 * Math.PI * 54;
  const kv = [];
  if (b.length){ kv.push([`${bOk}/${b.length}`, "формул собрано верно"]); kv.push([`${cOk}/${b.length}`, "наборов выводов без ошибок"]); }
  if (m.length) kv.push([`${mOk}/${m.length}`, "пар сопоставлено верно"]);
  const shown = S.filter === "err" ? errs : S.filter === "slow" ? R.slice().sort((x, y) => y.ms - x.ms) : R;
  return `
  <div class="res-top">
    <section class="card score">
      <div class="ring" role="img" aria-label="Результат ${pct} процентов">
        <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="none" stroke="var(--line)" stroke-width="10"/>
        <circle cx="60" cy="60" r="54" fill="none" stroke="${pct >= 70 ? "var(--ok)" : pct >= 45 ? "#d48a1d" : "var(--bad)"}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(C * pct / 100).toFixed(1)} ${C.toFixed(1)}"/></svg>
        <div class="v"><div><b>${pct}%</b><small>${pts} из ${max} баллов</small></div></div>
      </div>
      <div class="score-txt">
        <span class="eyebrow">Результат</span>
        <span class="big">${msg}</span>
        <span class="muted" style="font-size:14px">${R.length} ${plural(R.length, "формула", "формулы", "формул")} · ошибок в ${errs.length}${missedN ? ` · не успели ${missedN}` : ""}</span>
      </div>
    </section>
    <section class="card secs">
      <div class="kv" style="--kvn:${kv.length}">${kv.map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join("")}</div>
      ${Object.keys(SECTIONS).filter(k => secs[k]).map(k => {
        const s = secs[k], p = Math.round(s.p / s.m * 100);
        return `<div class="sec-row"><span class="nm">${esc(SECTIONS[k])}</span><span class="val">${s.p}/${s.m} · ${p}%</span>
          <div class="bar"><i class="${p >= 70 ? "hi" : p >= 45 ? "mid" : "lo"}" style="width:${Math.max(p, 2)}%"></i></div></div>`;
      }).join("")}
    </section>
  </div>
  ${viewTimeCard(st)}
  <section class="card res-list">
    <div class="res-list-h"><h2>Разбор ответов</h2>
      <div class="seg" role="group" aria-label="Фильтр">
        <button data-act="filter" data-f="err" aria-pressed="${S.filter === "err"}">Ошибки · ${errs.length}</button>
        <button data-act="filter" data-f="all" aria-pressed="${S.filter === "all"}">Все · ${R.length}</button>
        <button data-act="filter" data-f="slow" aria-pressed="${S.filter === "slow"}">По времени</button>
      </div></div>
    ${shown.length ? shown.map(viewResultItem).join("") : `<div class="empty">${R.length ? "Ошибок нет — все формулы и выводы верны." : "Тест завершён до первого ответа."}</div>`}
  </section>
  <div class="res-actions">
    ${errs.length ? `<button class="btn primary" data-act="retryErr">Повторить формулы с ошибками (${errs.length})</button>` : ""}
    <button class="btn ${errs.length ? "" : "primary"}" data-act="again">Новый тест · ${plan().tasks} ${plural(plan().tasks, "задание", "задания", "заданий")}</button>
    <button class="btn ghost" data-act="settings">Изменить настройки</button>
  </div>`;
}
