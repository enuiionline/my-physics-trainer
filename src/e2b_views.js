
function estMinutes(p){
  return Math.max(2, Math.round(p.build * 1.2 + p.matchF * 0.36));
}
function countNote(){
  const p = plan(), U = universe(), topicsN = new Set(U.map(f => f.topic)).size;
  if (p.single){
    const nm = `${p.single} ${TOPICS[p.single]}`;
    const what = S.mode === "build" ? `${p.tasks} ${plural(p.tasks, "задание", "задания", "заданий")} на сборку`
      : S.mode === "match" ? `${p.match} ${plural(p.match, "сопоставление", "сопоставления", "сопоставлений")} (${p.sizes.join(" + ")} ${plural(p.sizes[p.sizes.length - 1], "формула", "формулы", "формул")})`
      : p.match ? `${p.build} ${plural(p.build, "задание", "задания", "заданий")} на сборку и сопоставление на ${p.matchF} ${plural(p.matchF, "формулу", "формулы", "формул")}`
      : `${p.tasks} ${plural(p.tasks, "задание", "задания", "заданий")} на сборку (для сопоставления в теме мало формул)`;
    return `Выбрана одна тема — «${nm}», в ней ${U.length} ${plural(U.length, "формула", "формулы", "формул")}. Количество заданий задаёт тема: ${what}, каждая формула встретится один раз.`;
  }
  const n = S.count, c = composition(S.mode, n), F = p.formulas;
  const rep = F > U.length ? ` В выбранных темах ${U.length} ${plural(U.length, "формула", "формулы", "формул")}, поэтому часть встретится повторно: как можно реже и, где это возможно, не в соседних заданиях.` : "";
  const tp = S.mode !== "build" && topicsN < GROUP ? ` Выбрано ${topicsN} ${plural(topicsN, "тема", "темы", "тем")}, поэтому в сопоставлении темы будут повторяться.` : "";
  if (S.mode === "build") return `Одно задание — одна формула: соберите её и выберите верно выраженные из неё величины.${rep}`;
  if (S.mode === "match") return `В каждом задании 5 формул${topicsN >= GROUP ? ", по возможности из разных тем" : ""} — всего ${F} пар.${rep}${tp}`;
  return `${c.build} ${plural(c.build, "задание", "задания", "заданий")} на сборку и ${c.match} ${plural(c.match, "сопоставление", "сопоставления", "сопоставлений")} по 5 формул — всего ${F} ${plural(F, "формула", "формулы", "формул")}.${rep}${tp}`;
}
function topicNote(){
  const U = universe(), all = S.topics.length === Object.keys(TOPICS).length;
  const rule = "Формулы чередуются: сначала из тем, которые реже встречались в тесте; одна и та же формула по возможности не идёт подряд.";
  if (all) return `Выбраны все 16 тем. ${rule}`;
  if (singleTopic()) return "Выбрана одна тема: в тест войдут все её формулы, каждая по одному разу.";
  return `Выбрано тем: ${S.topics.length}, формул: ${U.length}. ${rule}`;
}
function estimateText(){
  const p = plan(), lim = planLimit(p, S.limit);
  return `${p.tasks} ${plural(p.tasks, "задание", "задания", "заданий")} · ${MODES[S.mode].t.toLowerCase()} · ${p.formulas} ${plural(p.formulas, "формула", "формулы", "формул")} · ` +
    (lim ? `лимит ${fmtTime(lim)}` : `примерно ${estMinutes(p)} мин`);
}
function viewTopicPicker(){
  const all = Object.keys(TOPICS);
  return `<div class="tsel" role="group" aria-label="Разделы и темы для теста">
    ${Object.keys(SECTIONS).map(sk => {
      const tops = all.filter(t => t.split(".")[0] === sk);
      const onN = tops.filter(t => S.topics.includes(t)).length;
      const nF = FORMULAS.filter(f => f.sec === sk).length;
      const state = onN === tops.length ? "true" : onN ? "mixed" : "false";
      return `<div class="tsec ${onN ? "on" : ""}">
        <button class="tsec-h" role="checkbox" aria-checked="${state}" data-act="secT" data-sec="${sk}" id="secT-${sk}">
          <span class="sb-box" aria-hidden="true"></span><span class="sb-t"><b>${esc(SECTIONS[sk])}</b><small>${nF} ${plural(nF, "формула", "формулы", "формул")} · выбрано ${onN} из ${tops.length} ${plural(tops.length, "темы", "тем", "тем")}</small></span></button>
        <div class="tlist">${tops.map(t => {
          const on = S.topics.includes(t), n = FORMULAS.filter(f => f.topic === t).length;
          return `<button class="tbtn" role="checkbox" aria-checked="${on}" data-act="topic" data-t="${t}" id="tp-${t.replace(".", "-")}">
            <span class="sb-box" aria-hidden="true"></span><span class="tcode">${t}</span><span class="tname2">${esc(TOPICS[t])}</span><span class="tcnt">${n}</span></button>`;
        }).join("")}</div>
      </div>`;
    }).join("")}
  </div>
  <p class="muted" style="margin:12px 0 0;font-size:14px" id="topicNote">${topicNote()}${S.topics.length < all.length ? ` <button class="linkbtn" data-act="topicsAll">Выбрать все темы</button>` : ""}</p>`;
}
function limitSub(k){
  const L = LIMITS[k];
  if (!L.b) return "Секундомер с паузой: время только считается";
  return `${fmtTime(L.b * 1000)} на сборку с выводами, ${fmtTime(L.m * 1000)} на пару`;
}
const fmtDate = d => { try { return new Date(d).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } };
function viewHistory(){
  const h = loadHist();
  if (!h.length) return "";
  const rows = h.slice(-8).reverse();
  const done = h.filter(x => x.done > 0);
  const bestPct = Math.max(...h.map(x => x.pct));
  const bestAvg = done.length ? Math.min(...done.map(x => x.avg)) : 0;
  return `<section class="card hist" aria-label="История попыток">
    <div class="hist-h"><div><h2>Ваши попытки</h2><span class="muted" style="font-size:13.5px">Хранятся только в этом браузере</span></div>
      <button class="btn ghost sm" data-act="clearHist">${S.confirmClear ? "Точно очистить? Нажмите ещё раз" : "Очистить историю"}</button></div>
    <div class="kv" style="--kvn:3">
      <div><b>${bestPct}%</b><small>лучший результат</small></div>
      <div><b>${bestAvg ? fmtTime(bestAvg) : "—"}</b><small>лучший темп на формулу</small></div>
      <div><b>${h.length}</b><small>${plural(h.length, "попытка", "попытки", "попыток")} всего</small></div>
    </div>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Дата</th><th>Режим</th><th class="num">Заданий</th><th class="num">Результат</th><th class="num">Время</th><th class="num">На формулу</th></tr></thead>
      <tbody>${rows.map(x => `<tr>
        <td>${fmtDate(x.d)}</td>
        <td>${esc(MODES[x.mode] ? MODES[x.mode].s : x.mode)}${LIMITS[x.lim] && LIMITS[x.lim].b ? ` <span class="tag-t">⏱ ${esc(LIMITS[x.lim].s)}</span>` : ""}${x.to ? ` <span class="tag-t bad">время вышло</span>` : ""}${x.top ? ` <span class="tag-t">${esc(x.top)}</span>` : x.secs ? ` <span class="tag-t">разделы ${esc(x.secs.replace(/,/g, ", "))}</span>` : ""}</td>
        <td class="num">${x.t != null ? x.t : x.n}</td>
        <td class="num">${x.pct}%</td>
        <td class="num">${fmtTime(x.ms)}</td>
        <td class="num">${x.done ? fmtTime(x.avg) : "—"}</td></tr>`).join("")}</tbody>
    </table></div>
  </section>`;
}
function viewChPromo(){
  /* иллюстрация: брусок на наклонной плоскости, цветами Чертёжника: силы — красные, скорость — синяя, ускорение — зелёное */
  const ill = `<svg viewBox="0 0 260 160" role="img" aria-label="Чертёж: брусок на наклонной плоскости с силами, скоростью и ускорением">
    <defs>${[["r", "#d1263b"], ["b", "#1f5bd8"], ["g", "#0e7f57"]].map(([k, c]) => `<marker id="ah-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="${c}"/></marker>`).join("")}</defs>
    <line x1="14" y1="138" x2="246" y2="138" stroke="#0f1d33" stroke-width="2"/>
    <path d="M24 138L232 138L232 42Z" fill="#e9f0fd" stroke="#0f1d33" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M58 138A34 34 0 0 0 56 124" fill="none" stroke="#0f1d33" stroke-width="1.3"/><text x="64" y="132" font-family="STIX Two Text,serif" font-style="italic" font-size="14" fill="#0f1d33">α</text>
    <g transform="translate(140 80) rotate(-24.8)"><rect x="-19" y="-24" width="38" height="24" rx="2" fill="#e9f0fd" stroke="#0f1d33" stroke-width="1.8"/></g>
    <line x1="135" y1="70" x2="135" y2="116" stroke="#d1263b" stroke-width="2.4" marker-end="url(#ah-r)"/>
    <line x1="135" y1="70" x2="120" y2="38" stroke="#d1263b" stroke-width="2.4" marker-end="url(#ah-r)"/>
    <line x1="145" y1="66" x2="178" y2="51" stroke="#d1263b" stroke-width="2.4" marker-end="url(#ah-r)"/>
    <line x1="120" y1="58" x2="88" y2="73" stroke="#0e7f57" stroke-width="2.4" marker-end="url(#ah-g)"/>
    <line x1="112" y1="44" x2="72" y2="62" stroke="#1f5bd8" stroke-width="2.4" marker-end="url(#ah-b)"/>
    <g font-family="STIX Two Text,serif" font-style="italic" font-size="14"><text x="140" y="120" fill="#d1263b">mg</text><text x="104" y="36" fill="#d1263b">N</text><text x="181" y="48" fill="#d1263b">F<tspan dy="4" font-size="10" font-style="normal">тр</tspan></text><text x="82" y="88" fill="#0e7f57">a</text><text x="62" y="58" fill="#1f5bd8">υ</text></g>
  </svg>`;
  return `<section class="card chpromo" aria-label="Чертёжник">
    <div class="chp-ill">${ill}</div>
    <div class="chp-txt">
      <span class="eyebrow">Новое · Чертёжник</span>
      <h2>Нарисует задачу и проверит ответ</h2>
      <p class="muted">Вставьте условие задачи ЕГЭ: Чертёжник построит чертёж с силами, скоростями и проекциями, а после решения проверит ваш ответ — не показывая решения. ${CH_TYPES.length} ${plural(CH_TYPES.length, "тип", "типа", "типов")} задач: от бросков и наклонной плоскости до импульса, энергии, колебаний, цепей и линз. А во вкладке «Опыт» — ${CH_EXPS.length} ${plural(CH_EXPS.length, "знаменитый опыт", "знаменитых опыта", "знаменитых опытов")}, от Галилея до Чедвика: рисунок, история и вопросы для самопроверки. Рядом — формулы из этого тренажёра.</p>
      <div class="chp-pens"><span><i style="background:#d1263b"></i>силы</span><span><i style="background:#1f5bd8"></i>скорости</span><span><i style="background:#0e7f57"></i>ускорения</span></div>
      <div class="hero-cta"><a class="btn primary" href="chertezhnik/index.html">Открыть Чертёжник →</a><a class="btn" href="chertezhnik/index.html#x-galileo">Знаменитые опыты</a></div>
    </div>
  </section>`;
}
function viewStart(){
  const single = !!singleTopic();
  const sample = ["Закон Ома для участка цепи", "Уравнение Менделеева — Клапейрона", "Период математического маятника", "Уравнение Эйнштейна для фотоэффекта"]
    .map(nm => FORMULAS.find(f => f.name === nm)).filter(Boolean);
  const slotMini = () => '<span class="mini-slot"></span>';
  const ill = {
    build: M("I = \\frac{[0]}{[1]}", slotMini),
    match: `<span class="chip" style="font-size:12px;padding:2px 8px">Закон Ома</span><span style="color:var(--blue)">⟷</span>${M("I = \\frac{U}{R}")}`,
    mixed: `${M("[0] = [1][2]", slotMini)}<span style="color:var(--blue)">+</span><span style="color:var(--blue)">⟷</span>`
  };
  return `
  <section class="hero">
    <div class="hero-txt">
      <span class="eyebrow">ЕГЭ · Физика · 11 класс</span>
      <h1>Формулы, которые вы понимаете</h1>
      <p class="muted">${FORMULAS.length} ${plural(FORMULAS.length, "формула", "формулы", "формул")} из 16 тем кодификатора ЕГЭ 2027 — от кинематики до физики ядра. Собирайте формулы из физических величин, отмечайте верные выводы, сопоставляйте названия с записью и следите, сколько времени уходит на каждую формулу. Ниже — полный справочник для заучивания.</p>
      <div class="hero-cta"><button class="btn primary" data-act="goSetup">Начать тренировку</button><button class="btn" data-act="goRef">Открыть справочник</button></div>
    </div>
    <div class="card board" aria-label="Примеры формул">
      ${sample.map(f => `<div class="board-row">${formulaHTML(f)}<span class="chip"><span class="code">${f.topic}</span>${esc(TOPICS[f.topic])}</span></div>`).join("")}
    </div>
  </section>
  <section class="card setup" id="setup">
    <div>
      <div class="step-h"><span class="n">1</span><h2>Тип тренировки</h2></div>
      <div class="modes" role="radiogroup" aria-label="Тип тренировки">
        ${Object.entries(MODES).map(([k, m]) => `
          <button class="mode" role="radio" aria-checked="${S.mode === k}" data-act="mode" data-mode="${k}" id="mode-${k}">
            <span class="tick" aria-hidden="true"></span>
            <span class="mode-ill" aria-hidden="true">${ill[k]}</span>
            <span class="mtxt"><b>${m.t}</b><span class="d">${m.d}</span></span>
          </button>`).join("")}
      </div>
    </div>
    <div>
      <div class="step-h"><span class="n">2</span><h2>Разделы и темы</h2></div>
      ${viewTopicPicker()}
    </div>
    <div>
      <div class="step-h"><span class="n">3</span><h2>Количество заданий</h2></div>
      <div class="count-row">
        <output class="count-num" id="countOut" for="countRange">${single ? plan().tasks : S.count}</output>
        <div class="count-ctrl ${single ? "locked" : ""}">
          <input type="range" id="countRange" min="10" max="45" step="1" value="${S.count}" aria-label="Количество заданий от 10 до 45"${single ? " disabled" : ""}>
          <div class="ticks"><span>10</span><span>20</span><span>30</span><span>45</span></div>
          <div class="presets">${[10, 15, 20, 30, 45].map(n => `<button data-act="preset" data-n="${n}" aria-pressed="${!single && S.count === n}"${single ? " disabled" : ""}>${n}</button>`).join("")}</div>
          <p class="count-note muted" id="countNote">${countNote()}</p>
        </div>
      </div>
    </div>
    <div>
      <div class="step-h"><span class="n">4</span><h2>Время</h2></div>
      <div class="limits" role="radiogroup" aria-label="Режим времени">
        ${Object.entries(LIMITS).map(([k, L]) => `
          <button class="lim" role="radio" aria-checked="${S.limit === k}" data-act="limit" data-lim="${k}" id="lim-${k}">
            <span class="lim-ic" aria-hidden="true">${L.b ? "⏱" : "◷"}</span>
            <span class="lim-t"><b>${L.t}</b><span>${limitSub(k)}</span></span>
          </button>`).join("")}
      </div>
      <p class="muted" style="margin:12px 0 0;font-size:14px">${S.limit === "off"
        ? "Время каждой формулы всё равно засекается: в итогах будет видно, где вы думали дольше всего. Если отойти от вкладки, секундомер встанет на паузу сам."
        : "Таймер идёт без пауз, как на экзамене. Когда время выйдет, тест закончится, а нерешённые формулы засчитаются как ошибки."}</p>
    </div>
    <div class="start-foot">
      <span class="muted" id="estimate">${estimateText()}</span>
      <button class="btn primary lg" data-act="start" id="startBtn">Начать тест →</button>
    </div>
  </section>
  ${viewChPromo()}
  ${viewHistory()}
  ${viewRef()}`;
}

/* ===================== Экран: задание — панель времени ===================== */
function taskDone(){ const c = S.cur; return c && ((c.kind === "build" && c.cchecked) || (c.kind === "match" && c.checked)); }
function paceHTML(){
  if (!S.limitMs) return "";
  const lead = S.cur.lead;
  if (S.ti === 0) return `<span class="pace">Норма: ${fmtTime(budgetOf(S.tasks[0]))} на это задание</span>`;
  if (lead >= 5000) return `<span class="pace ok"><b aria-hidden="true">▲</b> Опережаете норму на ${fmtTime(lead)}</span>`;
  if (lead <= -5000) return `<span class="pace bad"><b aria-hidden="true">▼</b> Отстаёте от нормы на ${fmtTime(-lead)}</span>`;
  return `<span class="pace ok"><b aria-hidden="true">●</b> Идёте точно в норму</span>`;
}
function viewProgress(){
  const tot = S.tasks.length, done = formulasDone(), all = formulasTotal();
  const curW = S.tasks[S.ti].type === "build" ? 1 : S.tasks[S.ti].fs.length;
  const finished = taskDone() ? curW : 0;
  const pct = Math.round((done + finished) / all * 100);
  const now = clockNow();
  const bud = S.limitMs ? budgetOf(S.tasks[S.ti]) : 0;
  const tTask = (S.cur.tEnd != null ? S.cur.tEnd : now) - S.cur.t0;
  const left = S.limitMs ? Math.max(0, S.limitMs - now) : 0;
  return `<section class="clock card" aria-label="Время">
    <div class="clk-row">
      <div class="clk-cell">
        <span class="clk-lbl">${S.limitMs ? "Осталось" : "Время теста"}</span>
        <span class="clk-val ${S.limitMs && left < 60000 ? "warn" : ""}" id="clkTotal">${fmtTime(S.limitMs ? left : now)}</span>
      </div>
      <div class="clk-cell">
        <span class="clk-lbl">Это задание${bud ? ` · норма ${fmtTime(bud)}` : ""}</span>
        <span class="clk-val sm ${bud && tTask > bud ? "over" : ""}" id="clkTask">${fmtTime(tTask)}</span>
      </div>
      <div class="clk-side">
        ${paceHTML()}
        ${S.limitMs ? `<span class="muted" style="font-size:12.5px">Пауза недоступна</span>` : isPaused() ? "" : `<button class="btn ghost sm" data-act="pause" aria-label="Поставить тест на паузу"><span aria-hidden="true">❚❚</span> Пауза</button>`}
      </div>
    </div>
    ${S.limitMs ? `<div class="tleft" aria-hidden="true"><i id="clkLeftBar" class="${left < 60000 ? "warn" : ""}" style="width:${(left / S.limitMs * 100).toFixed(2)}%"></i></div>` : ""}
  </section>
  <div class="prog">
    <div class="prog-top"><span class="lbl">Задание ${S.ti + 1} из ${tot}</span><span class="lbl">Формул пройдено: ${done + finished} / ${all}</span></div>
    <div class="bar" role="progressbar" aria-label="Пройдено формул" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
  </div>`;
}
function viewPause(){
  return `<div class="card paused">
    <div class="pz-ic" aria-hidden="true">❚❚</div>
    <h2>Тест на паузе</h2>
    <p class="muted">${S.autoPaused ? "Пауза включилась сама, пока вкладка была скрыта. " : ""}Время стоит, а задание скрыто, чтобы пауза не давала форы. Сейчас на часах ${fmtTime(clockNow())}.</p>
    <button class="btn primary lg" data-act="resume" id="resumeBtn">Продолжить</button>
  </div>`;
}
function viewTask(){
  if (isPaused()) return viewProgress() + viewPause();
  return viewProgress() + (S.cur.kind === "build" ? viewBuild() : viewMatch());
}
