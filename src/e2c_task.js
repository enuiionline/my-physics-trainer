
function viewBuild(){
  const t = S.tasks[S.ti], f = byId[t.f], c = S.cur;
  const keys = c.slots.map(i => i == null ? null : c.tokens[i]);
  const slotFn = k => {
    const i = c.slots[k];
    let cls = i != null ? "filled" : "";
    if (!c.checked && c.active === k) cls += " active";
    if (c.checked) cls = c.ok ? "right" : (keys[k] === f.ans[k] ? "right" : "wrong");
    const content = i != null ? texHTML(varTex(c.tokens[i])) : "";
    return `<button class="slot ${cls}" data-act="slot" data-s="${k}" ${c.checked ? "disabled" : ""} aria-label="Ячейка ${k + 1}${i != null ? ": заполнена" : ": пустая"}">${content}</button>`;
  };
  const allFilled = c.slots.every(x => x != null);
  let html = `<div class="card task">
    <div class="task-h">
      <div class="meta"><span class="chip"><span class="code">${f.topic}</span>${esc(TOPICS[f.topic])}</span><span class="kind">Сборка формулы</span></div>
      <div class="fname">${esc(f.name)}</div>
      ${c.checked ? "" : `<div class="muted" style="font-size:14.5px">Нажмите на величину — она встанет в выделенную ячейку. Нажмите на заполненную ячейку, чтобы освободить её. Среди величин есть лишние.</div>`}
    </div>
    <div class="stage">${M(f.tpl, slotFn)}</div>`;
  if (!c.checked){
    html += `<div class="bank-h"><span class="kind">Величины · ${c.tokens.length}</span></div>
    <div class="bank">${c.tokens.map((k, i) => {
      const used = c.slots.includes(i);
      return `<button class="tok ${used ? "used" : ""}" data-act="tok" data-i="${i}" draggable="${!used}" ${used ? 'aria-disabled="true" tabindex="-1"' : ""} aria-label="Величина ${esc(varTex(k))}">${M(varTex(k))}</button>`;
    }).join("")}</div>
    <div class="actions">
      <button class="btn ghost" data-act="reset">Очистить</button>
      <div class="r"><button class="btn primary" data-act="checkBuild" ${allFilled ? "" : "disabled"}>Проверить формулу</button></div>
    </div>`;
  } else {
    const canon = keys.every((k, i) => k === f.ans[i]);
    html += c.ok
      ? `<div class="verdict ok"><span class="ic">✓</span><div class="body"><b>Формула собрана верно</b>${canon ? "" : `<div class="fl">Ваша запись равносильна стандартной: ${formulaHTML(f)}</div>`}</div></div>`
      : `<div class="verdict bad"><span class="ic">✕</span><div class="body"><b>Формула собрана неверно</b>
          <div class="fl"><span>Ваш вариант:</span><span class="strike">${formulaHTML(f, keys)}</span></div>
          ${c.alt ? `<span class="altnote">Это верная формула «${esc(byId[c.alt].name)}», но в этом задании нужна другая.</span>` : ""}
          <div class="fl"><span>Правильно:</span>${formulaHTML(f)}</div></div></div>`;
    html += viewConcl(f);
  }
  return html + `</div>`;
}
function viewConcl(f){
  const c = S.cur;
  const last = S.ti === S.tasks.length - 1;
  let html = `<div class="concl" id="concl">
    <div class="concl-h"><h3>Выразите величины: какие формулы получены верно?</h3>
      <span class="muted" style="font-size:14.5px">Отметьте все верные выражения — их может быть несколько.</span></div>
    <div class="opts" role="group" aria-label="Выражения величин">`;
  c.opts.forEach((o, i) => {
    const on = c.sel.includes(i);
    let cls = "", tag = "";
    if (c.cchecked){
      if (on && o.ok){ cls = "r-hit"; tag = '<span class="tag hit">верно</span>'; }
      else if (!on && o.ok){ cls = "r-miss"; tag = '<span class="tag miss">пропущен</span>'; }
      else if (on && !o.ok){ cls = "r-false"; tag = '<span class="tag false">неверный</span>'; }
      else cls = "r-none";
    }
    html += `<button class="opt ${cls}" role="checkbox" aria-checked="${on}" data-act="opt" data-i="${i}" ${c.cchecked ? "disabled" : ""}>
      <span class="box" aria-hidden="true"></span><span class="txt">${richHTML(o.t)}</span>${tag}</button>`;
  });
  html += `</div>`;
  if (c.cchecked){
    const nOk = c.opts.filter(o => o.ok).length;
    html += c.cok
      ? `<div class="verdict ok"><span class="ic">✓</span><div class="body"><b>Все верные выводы найдены</b></div></div>`
      : `<div class="verdict bad"><span class="ic">✕</span><div class="body"><b>Выводы отмечены с ошибками</b><span>Верных выводов здесь ${nOk}: они отмечены зелёным.</span></div></div>`;
    html += `<div class="actions"><div class="r"><button class="btn primary" data-act="next" id="nextBtn">${last ? "Посмотреть результат" : "Следующее задание →"}</button></div></div>`;
  } else {
    html += `<div class="actions"><span class="muted" style="font-size:14px">Отмечено: ${c.sel.length}</span><div class="r"><button class="btn primary" data-act="checkConcl" ${c.sel.length ? "" : "disabled"}>Проверить выводы</button></div></div>`;
  }
  return html + `</div>`;
}
function viewMatch(){
  const c = S.cur, last = S.ti === S.tasks.length - 1;
  const N = c.names.length;
  const pairIdx = (col, id) => c.pairs.findIndex(p => p[col] === id);
  const topicN = new Set(c.names.map(id => byId[id].topic)).size;
  const secN = new Set(c.names.map(id => byId[id].sec)).size;
  const nameItem = id => {
    const pi = pairIdx(0, id), p = c.pairs[pi];
    let cls = p ? "paired" : "";
    if (c.pick && c.pick.side === "n" && c.pick.id === id) cls += " sel";
    let badge = p ? pi + 1 : "";
    let chosen = p ? `<span class="chosen">${formulaHTML(byId[p[1]])}</span>` : `<span class="chosen hint-pick">выбрать формулу →</span>`;
    let extra = "";
    if (c.checked){
      const ok = !!p && p[1] === id;
      cls = ok ? "ok" : "bad"; badge = ok ? "✓" : "✕";
      if (!ok){
        chosen = p ? `<span class="chosen"><span class="strike">${formulaHTML(byId[p[1]])}</span></span>` : "";
        extra = `<span class="fix">Верно: ${formulaHTML(byId[id])}</span>`;
      }
    }
    return `<button class="mi ${cls}" data-act="mi" data-side="n" data-id="${id}" ${c.checked ? "disabled" : ""} aria-pressed="${cls.includes("sel")}">
      <span class="badge" aria-hidden="true">${badge}</span><span class="lab">${esc(byId[id].name)}${chosen}${extra}</span></button>`;
  };
  const formItem = id => {
    const pi = pairIdx(1, id), p = c.pairs[pi];
    let cls = p ? "paired" : "";
    if (c.pick && c.pick.side === "f" && c.pick.id === id) cls += " sel";
    let badge = p ? pi + 1 : "";
    if (c.checked){ const ok = !!p && p[0] === p[1]; cls = ok ? "ok" : "bad"; badge = ok ? "✓" : "✕"; }
    return `<button class="mi ${cls}" data-act="mi" data-side="f" data-id="${id}" ${c.checked ? "disabled" : ""} aria-pressed="${cls.includes("sel")}">
      <span class="badge" aria-hidden="true">${badge}</span><span class="lab m">${texHTML(formulaTex(byId[id]))}</span></button>`;
  };
  let sheet = "";
  if (c.sheet && !c.checked){
    const cur = c.pairs.find(p => p[0] === c.sheet);
    sheet = `<div class="sheet-bg" data-act="sheetClose"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Выбор формулы">
      <div class="sheet-h"><div><span class="kind">Формула для названия</span><b>${esc(byId[c.sheet].name)}</b></div>
        <button class="btn ghost sm" data-act="sheetClose" aria-label="Закрыть">✕</button></div>
      <div class="sheet-list">${c.forms.map(fid => {
        const pi = pairIdx(1, fid), mine = !!cur && cur[1] === fid;
        return `<button class="mi ${mine ? "paired sel" : pi >= 0 ? "taken" : ""}" data-act="sheetPick" data-id="${fid}">
          <span class="badge" aria-hidden="true">${pi >= 0 ? pi + 1 : ""}</span><span class="lab m">${texHTML(formulaTex(byId[fid]))}</span></button>`;
      }).join("")}</div>
      ${cur ? `<button class="btn ghost" data-act="sheetUnpair">Убрать выбранную формулу</button>` : `<span class="muted" style="font-size:13px">Формулы с номером уже выбраны для других названий — их можно переназначить.</span>`}
    </div>`;
  }
  let html = `<div class="card task">
    <div class="task-h">
      <div class="meta"><span class="chip"><span class="code">${N}</span>${plural(N, "пара", "пары", "пар")}</span><span class="chip">${topicN} ${plural(topicN, "тема", "темы", "тем")} · ${secN} ${plural(secN, "раздел", "раздела", "разделов")}</span><span class="kind">Сопоставление</span></div>
      <div class="fname">Соедините каждое название с его формулой</div>
      ${c.checked ? "" : `<div class="muted" style="font-size:14.5px"><span class="only-desk">Нажмите на название слева, затем на формулу справа — пара получит общий номер.${N > 6 ? " Списки прокручиваются отдельно." : ""} Нажмите на элемент пары, чтобы её разорвать.</span><span class="only-mob">Нажмите на название и выберите для него формулу из списка.</span></div>`}
    </div>
    <div class="match big">
      <div class="col"><div class="col-h">Названия · ${N}</div><div class="pane" id="paneN" data-keep-scroll>${c.names.map(nameItem).join("")}</div></div>
      <div class="col col-f"><div class="col-h">Формулы · ${N}</div><div class="pane" id="paneF" data-keep-scroll>${c.forms.map(formItem).join("")}</div></div>
    </div>`;
  if (c.checked){
    const ok = c.names.filter(id => { const p = c.pairs.find(x => x[0] === id); return p && p[1] === id; }).length;
    html += `<div class="verdict ${ok === N ? "ok" : "bad"}"><span class="ic">${ok === N ? "✓" : "✕"}</span>
      <div class="body"><b>Верно сопоставлено: ${ok} из ${N}</b>${ok < N ? "<span>Под ошибочными названиями показана правильная формула.</span>" : ""}</div></div>
      <div class="actions"><div class="r"><button class="btn primary" data-act="next" id="nextBtn">${last ? "Посмотреть результат" : "Следующее задание →"}</button></div></div>`;
  } else {
    const done = c.pairs.length === N;
    html += `<div class="actions match-actions"><span class="hint"><span class="dot"></span>Пар составлено: ${c.pairs.length} из ${N}</span>
      <div class="r"><button class="btn ghost" data-act="clearPairs" ${c.pairs.length ? "" : "disabled"}>Сбросить пары</button>
      <button class="btn primary" data-act="checkMatch" ${done ? "" : "disabled"}>Проверить</button></div></div>`;
  }
  return html + `</div>` + sheet;
}
