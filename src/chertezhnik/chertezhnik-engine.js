/* Чертёжник — движок: разбор условия, классификатор (наивный Байес), решатель и проверка ответа.
   Не зависит от браузера: работает и в Node.js.
   Браузер: window.ChertezhnikEngine. Node: const E = require('./chertezhnik-engine.js'). */
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ChertezhnikEngine = factory();
})(typeof self !== 'undefined' ? self : this, function (){
'use strict';
/* ---------- local AI: text parsing ---------- */
const D2R = Math.PI / 180;
const SUPM = {'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁻':'-','⁺':''};
const prep = s => String(s || '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, m => '^' + [...m].map(c => SUPM[c]).join('')).replace(/ё/g, 'е').replace(/Ё/g, 'Е').replace(/[   ]/g, ' ').replace(/[⁠­\u0301]/g, '').replace(/−/g, '-').replace(/[⋅∙]/g, '·')
  .replace(/кг\s*[·*]\s*м\s*\/\s*с(?![а-я])/g, 'кг·м/с').replace(/Н\s*[·*]\s*с(?![а-я])/g, 'Н·с').replace(/м\s*\/\s*c(?![a-zа-я])/g, 'м/с').replace(/м\s*\/\s+с(?![а-я])/g, 'м/с').replace(/(\d)\s*c(?=[\s.,;)?]|$)/g, '$1 с').replace(/(=|равн[а-я]*)\s*10\s+(\d{1,2})\s+(?=[А-ЯA-Z]|к?г\s|к?м[\s\/]|с[м\s])/g, (m, a, n) => a + ' ' + String(10 ** +n) + ' ').replace(/м\s*\/\s*с\s*(2|в\s+квадрате)(?![\d.,])/g, 'м/с^2').replace(/(^|[\s(,])([a-zA-Zυνωμ])\s+(\d)(?=\s*=)/g, '$1$2_$3');
const supS = s => String(s).replace(/\^\(?(-?\d+)\)?/g, (m, e) => [...e].map(c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join(''));
const nf = x => { if (!Number.isFinite(x)) return '∞'; const a = Math.abs(x); if (a !== 0 && (a < 1e-3 || a >= 1e5)){ const e = Math.floor(Math.log10(a)); return String(+(x / 10 ** e).toPrecision(3)).replace('.', ',') + '·10' + supS('^' + e); } return String(+x.toPrecision(3)).replace('.', ','); };
const UNITS = [
 ['кг·м/с','mom',1],['кг*м/с','mom',1],['кг∙м/с','mom',1],['Н·с','mom',1],['Н*с','mom',1],['Н∙с','mom',1],
 ['м/с^2','acc',1],['м/с2','acc',1],['км/ч','vel',1/3.6],['км/с','vel',1000],['м/с','vel',1],['см/с','vel',0.01],['рад/с','omega',1],
 ['мкКл','q',1e-6],['нКл','q',1e-9],['пКл','q',1e-12],['мКл','q',1e-3],['Кл','q',1],['кл','q',1],
 ['мкТл','B',1e-6],['мТл','B',1e-3],['Тл','B',1],['тл','B',1],
 ['МОм','R',1e6],['кОм','R',1e3],['Ом','R',1],['ом','R',1],
 ['кВт','P',1e3],['Вт','P',1],['кВ','U',1e3],['мВ','U',1e-3],['В','U',1],
 ['мкА','I',1e-6],['мА','I',1e-3],['А','I',1],
 ['Н/м','k',1],['кН','F',1e3],['мН','F',1e-3],['Н','F',1],
 ['кДж','E',1e3],['МДж','E',1e6],['мДж','E',1e-3],['Дж','E',1],
 ['МПа','p',1e6],['кПа','p',1e3],['Па','p',1],
 ['мкФ','C',1e-6],['нФ','C',1e-9],['пФ','C',1e-12],['Ф','C',1],
 ['кГц','nu',1e3],['МГц','nu',1e6],['Гц','nu',1],['дптр','D',1],
 ['м^3','V',1],['дм^3','V',1e-3],['см^3','V',1e-6],['л','V',1e-3],
 ['килограмм','m',1,1],['грамм','m',1e-3,1],['тонн','m',1000,1],['кг','m',1],['мг','m',1e-6],['г','m',1e-3],['т','m',1000],
 ['километр','len',1000,1],['сантиметр','len',0.01,1],['миллиметр','len',1e-3,1],['метр','len',1,1],
 ['км','len',1000],['дм','len',0.1],['см','len',0.01],['мм','len',1e-3],['мкм','len',1e-6],['нм','len',1e-9],['м','len',1],
 ['секунд','time',1,1],['мин','time',60,1],['час','time',3600,1],['мс','time',1e-3],['ч','time',3600],['с','time',1],
 ['°C','T',null],['°С','T',null],['К','T',1],['°','ang',1],['градус','ang',1,1],
 ['килоджоул','E',1e3,1],['джоул','E',1,1],['килоньютон','F',1e3,1],['ньютон','F',1,1],['киловатт','P',1e3,1],['ватт','P',1,1],['киловольт','U',1e3,1],['вольт','U',1,1],
 ['миллиампер','I',1e-3,1],['ампер','I',1,1],['микрокулон','q',1e-6,1],['нанокулон','q',1e-9,1],['кулон','q',1,1],['миллитесл','B',1e-3,1],['тесл','B',1,1],['килопаскал','p',1e3,1],['паскал','p',1,1],
 ['H','F',1],['мкс','time',1e-6],['нА','I',1e-9],['мегаджоул','E',1e6,1],['миллиджоул','E',1e-3,1],['микроньютон','F',1e-6,1],['миллиньютон','F',1e-3,1],['наноньютон','F',1e-9,1],['мкН','F',1e-6],['нН','F',1e-9],['микрокулон','q',1e-6,1],['килогерц','nu',1e3,1],['герц','nu',1,1],['диоптри','D',1,1],['килоом','R',1e3,1],['миллисекунд','time',1e-3,1]
];
const UNITRE = UNITS.map(([s, dim, f, sfx]) => ({s, dim, f, re:new RegExp('^' + s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + (sfx ? '[а-я]*' : '') + '(?![A-Za-zА-Яа-я0-9])')}));
const unitBy = s => UNITRE.find(u => u.s === prep(s));
function scan(s){
  const qs = [], lo = s.toLowerCase(), re = /\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?![\d.,]\d)|\d+(?:[.,]\d+)?/g; let m, prevEnd = 0;
  while ((m = re.exec(s))){
    const st = m.index; if (st > 0 && /[A-Za-zА-Яа-я_]/.test(s[st - 1])) continue;
    let val = parseFloat(m[0].replace(/[ \u00a0\u202f]/g, '').replace(',', '.')), end = st + m[0].length, mm, mult = 1;
    const dec = (m[0].split(/[.,]/)[1] || '').length, rest = s.slice(end);
    if ((mm = rest.match(/^\s*[·*×xх]\s*10\s*(?:\^\s*\(?\s*(-?\s*\d+)\s*\)?|(-\d+)|\s(\d{1,2})(?![\d.,]))/))){ mult = 10 ** +String(mm[1] ?? mm[2] ?? mm[3]).replace(/\s/g, ''); end += mm[0].length; }
    else if ((mm = rest.match(/^\s*\^\s*\(?\s*(-?\d+)\s*\)?/))){ val = val ** +mm[1]; end += mm[0].length; }
    val *= mult;
    let neg = st > 0 && s[st - 1] === '-' && (st < 2 || /[\s=(:]/.test(s[st - 2]));
    if (neg) val = -val;
    let unit = null; const ws = s.slice(end).match(/^\s*/)[0].length;
    for (const U of UNITRE){ const um = s.slice(end + ws).match(U.re); if (um){ unit = U; end += ws + um[0].length; break; } }
    re.lastIndex = end;
    const ctx = lo.slice(prevEnd, st).split(/[.;!?](?:\s|$)/).pop();
    qs.push({val, si:unit && unit.f != null ? val * unit.f : val, dim:unit ? unit.dim : null, f:unit && unit.f != null ? unit.f : 1, unit:unit ? unit.s : '', st, end, ctx, after:lo.slice(end, end + 30), str:supS(s.slice(st - (neg ? 1 : 0), end).trim()), tolRaw:0.5 * 10 ** -dec * mult});
    prevEnd = end;
  }
  for (let i = qs.length - 2; i >= 0; i--){ const a = qs[i], b = qs[i + 1]; if (!a.dim && b.dim && /^\s*(до|и|или|-|–)\s*$/.test(s.slice(a.end, b.st))){ a.dim = b.dim; a.f = b.f; a.unit = b.unit; a.si = a.val * b.f; a.str += ' ' + b.unit; a.tolRaw *= 1; } }
  return qs;
}
const QW = /(на сколько|найди|найти|определи|вычисли|рассчита|чему\s+равн|каков|какой|какую|какая|каково|какое|каких|сколько|что покажет|во сколько|на како|на каком|с какой|за какое|через какое|где )/;
function parseQ(text){
  const s = prep(text), lo = s.toLowerCase(), qs = scan(s);
  let qStart = -1;
  for (const m of lo.matchAll(/[^.!?]+[.!?]?/g)){ const k = m[0].search(QW); if (k >= 0) qStart = m.index + k; }
  if (qStart < 0){ const k = lo.slice(0, -1).lastIndexOf('. '); qStart = k >= 0 ? k + 2 : 0; }
  let g = 10; const gm = lo.match(/g\s*=\s*(9[.,]8\d?|10)/); if (gm) g = parseFloat(gm[1].replace(',', '.'));
  let au = null; const am = s.match(/[Оо]твет\S*\s+(?:дайте|выразите|запишите|приведите|укажите)?\s*в\s+([^.;)]{1,60})/);
  if (am){
    const w = am[1].toLowerCase().trim(), PH = [[/^километр\S*\s+в\s+час/, 'км/ч'], [/^метр\S*\s+в\s+секунду\s+в\s+квадрате/, 'м/с^2'], [/^метр\S*\s+в\s+секунду/, 'м/с'], [/^сантиметр\S*\s+в\s+секунду/, 'см/с'], [/^килограмм\S*\s+(на\s+|·\s*)?метр\S*\s+в\s+секунду|^кг\s*[·*∙]?\s*м\/с/, 'кг·м/с'], [/^ньютон\S*\s+(на\s+)?секунд|^н\s*[·*∙]\s*с/, 'Н·с'], [/^ньютон\S*\s+на\s+метр|^н\/м/, 'Н/м']];
    const ph = PH.find(([re]) => re.test(w));
    if (ph) au = UNITRE.find(u => u.s === ph[1]) || null;
    else { const w1 = am[1].trim().split(/[\s,]+/)[0].replace(/\.$/, ''); au = UNITRE.find(u => u.f != null && u.re.test(w1)) || null; }
  }
  if (!au){ const m2 = lo.match(/сколько\s+(сантиметр|миллиметр|метр|километр|секунд|минут|джоул|ньютон|килоджоул|миллиньютон)\S*/); if (m2) au = UNITRE.find(u => u.f != null && u.re.test(m2[1] + (m2[1].endsWith('р') ? 'ов' : ''))) || null; }
  const question = lo.slice(qStart);
  return {raw:text, s, lo, qs, qStart, question, qmain:question.split('?')[0].split(/,?\s+если\s/)[0], g, au};
}
function take(Q, dim, re, opt = {}){
  const c = Q.qs.filter(q => q.dim === dim && !q.used);
  let q = re ? c.find(q => re.test(q.ctx.slice(-48)) || (opt.after && opt.after.test(q.after))) : null;
  if (!q && !opt.strict) q = c.find(q => !opt.not || !opt.not.test(q.ctx.slice(-48)));
  if (q) q.used = true;
  return q || null;
}
const dimless = (Q, re) => { const q = Q.qs.find(q => !q.dim && !q.used && re.test(q.ctx.slice(-40))); if (q) q.used = true; return q || null; };
const gq = (s, q, d) => ({s, v:q.str, d});
const gx = (s, v) => ({s, v, d:'нет в условии — взял для рисунка', x:true});
const gG = Q => ({s:'g', v:nf(Q.g) + ' м/с²', d:'ускорение свободного падения'});
const noMu = lo => /гладк|без трени|трение отсутств|трением пренебр|трения нет/.test(lo) ? 'трения нет' : 'трение не указано — считаю μ = 0';
const TYPES = [], def = o => (TYPES.push(o), o);

/* ---------- kinematics: throw and fall ---------- */
function kinS(p, g){
  const a = p.al * D2R, vx = Math.abs(p.v0 * Math.cos(a)) < 1e-9 ? 0 : p.v0 * Math.cos(a), vy = p.v0 * Math.sin(a), up = Math.max(vy, 0);
  const tf = (vy + Math.sqrt(vy * vy + 2 * g * p.h0)) / g, vyl = vy - g * tf;
  return {vx, vy, tup:up / g, tf, hmax:p.h0 + up * up / (2 * g), L:Math.abs(vx) * tf, vland:Math.hypot(vx, vyl), vtop:Math.abs(vx), beta:Math.atan2(Math.abs(vyl), Math.abs(vx)) / D2R};
}
def({id:'kin', name:'Бросок и падение',
 seeds:['Камень бросили с поверхности земли со скоростью 20 м/с под углом 30° к горизонту. Найдите дальность полёта камня.',
  'Мяч брошен под углом 45° к горизонту с начальной скоростью 15 м/с. Какой максимальной высоты он достигнет? Сопротивлением воздуха пренебречь.',
  'С балкона высотой 20 м горизонтально бросили мяч со скоростью 5 м/с. На каком расстоянии от дома мяч упадёт на землю?',
  'Тело свободно падает с высоты 45 м без начальной скорости. Сколько времени длится падение?',
  'Тело брошено вертикально вверх со скоростью 30 м/с. На какую высоту оно поднимется? Через какое время упадёт на землю?',
  'Снаряд вылетает из орудия под углом к горизонту. Время полёта, траектория, дальность полёта снаряда, скорость в верхней точке траектории.',
  'Камень падает с крыши дома. С какой скоростью камень упадёт на землю? Сопротивление воздуха не учитывать.'],
 read(Q){
  const lo = Q.lo, given = [], miss = new Set();
  const v = take(Q, 'vel', /скорост|брос|брош|вылет|запущ|выпущ|бьет|удар|лет/), a = take(Q, 'ang', /угл|горизонт/), hm0 = take(Q, 'len', /(максимальн|наибольш)\S*\s+(\S+\s+){0,3}$|достиг\S*\s+(\S+\s+){0,3}$/, {strict:true}), h = hm0 ? null : take(Q, 'len', /высот|балкон|крыш|обрыв|башн|мост|скал|этаж|окн|стол|вершин/, {strict:true});
  const hm = hm0 || (!h ? take(Q, 'len', /максимальн|наибольш|достиг|поднял|подним/, {strict:true}) : null);
  const p = {v0:v ? Math.abs(v.si) : 0, h0:h ? Math.abs(h.si) : 0}; let src = '';
  if (/энерги/.test(Q.qmain || Q.question)) miss.add('energy'); if (/наклонн|горк|склон|уклон/.test(lo)){ miss.add('slope'); miss.add('slope2'); }
  if (a) p.al = (/вниз|ниже горизонт/.test(a.ctx + a.after) ? -1 : 1) * Math.abs(a.si);
  else if (/горизонтально(?![а-я])/.test(lo)){ p.al = 0; src = 'брошено горизонтально'; }
  else if (/вверх/.test(lo)){ p.al = 90; src = 'вертикально вверх'; }
  else if (/вниз/.test(lo) && v){ p.al = -90; src = 'вертикально вниз'; }
  else if (!v || /свободн|пада|упал|уронил|отпусти|без начальн|сорвал/.test(lo)){ p.al = -90; if (v) src = 'вертикально вниз'; else { p.v0 = 0; src = 'fall'; } }
  else { p.al = 45; miss.add('al'); }
  if (hm){ p.hmaxG = hm.si; given.push(gq('h_max', hm, 'максимальная высота подъёма')); if (!v){ const a0 = (p.al ?? 90) * D2R, sn = Math.sin(a0) || 1; p.v0 = Math.sqrt(2 * Q.g * hm.si) / sn; } }
  if (v) given.push(gq('v_0', v, 'начальная скорость'));
  else if (hm) {}
  else if (src === 'fall') given.push({s:'v_0', v:'0', d:'без начальной скорости'});
  else { p.v0 = 10; miss.add('v0'); given.push(gx('v_0', '10 м/с')); }
  if (a) given.push(gq('α', a, p.al < 0 ? 'угол ниже горизонта' : 'угол к горизонту'));
  else if (miss.has('al')) given.push(gx('α', '45°'));
  else if (src && src !== 'fall') given.push({s:'α', v:p.al + '°', d:src});
  if (h) given.push(gq('h_0', h, 'начальная высота'));
  else if (p.al === -90){ p.h0 = 20; miss.add('h0'); given.push(gx('h_0', '20 м')); }
  given.push(gG(Q));
  return {p, given, miss};
 },
 targets:[[/(с какой|какой была|чему равна|найдите)\s+(\S+\s+)?начальн\S*\s+скорост|начальн\S*\s+скорост\S*\s+(тела|камня|мяча)?\s*\?|с какой\s+(начальной\s+)?скоростью\s+(\S+\s+){0,3}брош/, 'v0'], [/(максимальн|наибольш)\S*\s+высот|высот\S*\s+подъем|на какую (максимальную |наибольшую )?высоту|какой (максимальной |наибольшей )?высоты/, 'hmax'], [/скорост\S*.*(в (верхней|высшей|наивысшей) точке)/, 'vtop'], [/угол.*(падени|приземлен|землей|в момент)/, 'beta'], [/время подъема|за какое время .*подним|время, за которое .*подним/, 'tup'], [/дальност|расстояни|как далеко|на каком расстоянии|на какое расстояние/, 'L'], [/скорост/, 'vland'], [/врем|сколько (времени|секунд)|через какое|за какое|продолжительн/, 'tf']],
 defT:p => p.al === 0 ? 'L' : p.al > 0 ? 'hmax' : 'tf',
 hint:'Разложите движение на две оси: по x оно равномерное, по y — с ускорением g. Включите «Проекции» и посмотрите на v_x и v_y.',
 T:{
  v0:{s:'v_0', u:'м/с', dim:'vel', d:'начальная скорость', uses:['al'], f:p => p.v0},
  hmax:{s:'h_max', u:'м', dim:'len', d:'максимальная высота подъёма', uses:['v0','al'], f:(p, g) => kinS(p, g).hmax, wrong:(p, g) => { const sn = Math.sin(p.al * D2R); return [[p.v0 ** 2 / (2 * g) + p.h0, 'Для высоты подъёма важна только вертикальная проекция скорости v_0·sin α'], [kinS(p, g).hmax - p.h0, 'Не забудьте начальную высоту, с которой брошено тело'], [p.v0 ** 2 * sn / (2 * g) + p.h0, 'Проекция скорости входит в формулу в квадрате: (v_0·sin α)²'], [p.v0 ** 2 * sn * sn / g + p.h0, 'Высота подъёма h = v_y²/(2g) — не забудьте двойку']]; }},
  L:{s:'L', u:'м', dim:'len', d:'дальность полёта', uses:['v0','al','h0'], f:(p, g) => kinS(p, g).L, wrong:(p, g) => { const r = kinS(p, g); return [[p.v0 ** 2 * Math.sin(p.al * D2R) / g, 'В формуле дальности (с земли на землю) стоит sin 2α'], [Math.abs(r.vx) * r.tup, 'Вы взяли только время подъёма — а тело летит ещё и вниз'], [p.v0 * r.tf, 'Дальность считается по горизонтальной проекции скорости v_0·cos α']]; }},
  tf:{s:'t', u:'с', dim:'time', d:'время полёта (падения)', uses:['v0','al','h0'], f:(p, g) => kinS(p, g).tf, wrong:(p, g) => [[kinS(p, g).tup, 'Это время подъёма, а полёт включает и спуск'], [Math.sqrt(2 * p.h0 / g), 'Учтите начальную скорость тела'], [Math.sqrt(p.h0 / g), 'Из h = gt²/2 время t = √(2h/g) — не потеряйте двойку']]},
  tup:{s:'t_{под}', u:'с', dim:'time', d:'время подъёма', uses:['v0','al'], f:(p, g) => kinS(p, g).tup, wrong:(p, g) => [[kinS(p, g).tf, 'Это время всего полёта, а нужно только время подъёма'], [p.v0 / g, 'Для подъёма важна вертикальная проекция скорости v_0·sin α']]},
  vland:{s:'v', u:'м/с', dim:'vel', d:'скорость в момент падения', uses:['v0','al','h0'], f:(p, g) => kinS(p, g).vland, wrong:(p, g) => { const r = kinS(p, g); return [[p.v0, 'При падении скорость тела меняется — учтите её вертикальную проекцию'], [Math.abs(r.vy - g * r.tf), 'Модуль скорости складывается из обеих проекций: v = √(v_x² + v_y²)'], [p.v0 + g * r.tf, 'Скорости складываются как векторы, а не как числа']]; }},
  vtop:{s:'v', u:'м/с', dim:'vel', d:'скорость в верхней точке', uses:['v0','al'], f:(p, g) => kinS(p, g).vtop, wrong:(p, g) => [[0, 'В верхней точке вертикальная проекция равна нулю, но горизонтальная остаётся'], [p.v0, 'Вертикальная проекция скорости в верхней точке исчезает']]},
  beta:{s:'β', u:'°', dim:'ang', d:'угол скорости с горизонтом при падении', uses:['v0','al','h0'], f:(p, g) => kinS(p, g).beta, wrong:(p, g) => [[90 - kinS(p, g).beta, 'Угол отсчитывается от горизонта: tg β = |v_y| / v_x']]},
 },
 scene(p, key, g){
  const r = kinS(p, g), span = Math.max(r.L, 1.25 * r.hmax, 0.5), s = 11 / span, x0 = 0.6, y0 = p.h0 * s + 0.3, Td = 3, ts = r.tf / Td, xl = x0 + r.L * s, vert = r.vx === 0;
  const items = [{t:'ground', x1:-1.6, x2:Math.max(xl + 1.6, 4), y:0}, {t:'path', of:'k'}];
  if (p.h0 > 0) items.push({t:'poly', pts:[[-1.6, 0], [x0 + 0.3, 0], [x0 + 0.3, p.h0 * s], [-1.6, p.h0 * s]], hatch:true}, {t:'dim', a:[-2.1, 0], b:[-2.1, p.h0 * s], label:'h_0'});
  if (p.al > 0 && p.al < 90) items.push({t:'angle', at:[x0, y0], r:1.1, a1:0, a2:p.al, label:'α'});
  if (p.al < 0 && p.al > -90) items.push({t:'angle', at:[x0, y0], r:1.1, a1:p.al, a2:0, label:'α'});
  if (key === 'hmax' && r.vy > 0){ const ax = x0 + r.vx * r.tup * s + (vert ? 1.3 : 0); items.push({t:'dim', a:[ax, 0], b:[ax, r.hmax * s + 0.3], label:'h_max'}); }
  if (key === 'L' && r.L > 0) items.push({t:'dim', a:[x0, 0], b:[xl, 0], off:-0.8, label:'L'});
  items.push({t:'ball', id:'k', x:x0, y:y0, r:0.3});
  let px = 'v_0·cos α', py = 'v_0·sin α − gt', title = 'Бросок под углом к горизонту', notes = ['Включите «Проекции»: v_x не меняет длину, а v_y меняет', 'Ускорение g одинаково во всех точках траектории', 'Остановите анимацию в верхней точке и посмотрите на вектор скорости'];
  if (p.al === 0){ px = 'v_0'; py = '−gt'; title = 'Тело брошено горизонтально'; notes = ['По горизонтали тело летит равномерно — v_x не меняется', 'По вертикали движение такое же, как при свободном падении', 'Сравните, как по ходу полёта меняются v_x и v_y']; }
  else if (vert && p.al > 0){ px = '0'; py = 'v_0 − gt'; title = 'Бросок вертикально вверх'; notes = ['Следите за длиной вектора скорости при подъёме и спуске', 'Ускорение g направлено вниз и при подъёме, и при спуске']; }
  else if (vert){ px = '0'; py = p.v0 ? '−(v_0 + gt)' : '−gt'; title = p.v0 ? 'Бросок вертикально вниз' : 'Свободное падение'; notes = ['Скорость растёт равномерно — с ускорением g', 'Ускорение направлено вниз всё время падения']; }
  else if (p.al < 0){ py = '−v_0·sin α − gt'; title = 'Бросок под углом вниз'; }
  return {title, items,
   vectors:[{on:'k', k:'v', s:'v', live:true, len:2.2, comp:!vert, d:'Скорость — по касательной к траектории', px, py},
    {on:'k', off:vert ? [0.6, 0] : [0, 0], k:'a', s:'g', angle:-90, len:1.1, d:'Ускорение свободного падения — всё время вниз', px:'0', py:'−g'}],
   axes:[{at:[x0, y0], angle:0, len:1.8, x:'x', y:'y', d:'Начало координат — точка броска: ось x — по горизонтали, ось y — вверх.'}],
   motions:[{id:'k', t:[0, Td], type:'kin', v:[r.vx * s * ts, r.vy * s * ts], a:[0, -g * s * ts * ts]}], T:Td + 0.3, notes};
 }});

/* ---------- inclined plane ---------- */
function incS(p, g){
  const a = p.al * D2R, sn = Math.sin(a), cs = Math.cos(a), N = p.m * g * cs;
  if (p.up){ const a1 = g * (sn + p.mu * cs), back = Math.tan(a) > p.mu + 1e-12, a2 = back ? g * (sn - p.mu * cs) : 0; return {N, Ftr:p.mu * N, a:a1, a2, back, s:p.v0 ** 2 / (2 * a1), t:p.v0 / a1, v:0}; }
  if (!p.v0 && Math.tan(a) <= p.mu + 1e-12) return {N, Ftr:p.m * g * sn, a:0, rest:true, v:0, s:0, t:null};
  const ac = g * (sn - p.mu * cs); let v = null, t = null, s = null;
  if (p.tg != null){ t = p.tg; v = p.v0 + ac * t; s = p.v0 * t + ac * t * t / 2; }
  else if (p.L){ s = p.L; v = Math.sqrt(Math.max(0, p.v0 ** 2 + 2 * ac * p.L)); t = Math.abs(ac) > 1e-9 ? (v - p.v0) / ac : p.L / p.v0; }
  else if (p.vEnd != null && ac > 0){ v = p.vEnd; s = v * v / (2 * ac); t = v / ac; }
  if (p.h != null && !p.mu && v == null) v = Math.sqrt(2 * g * p.h);
  return {N, Ftr:p.mu * N, a:Math.abs(ac), v, s, t};
}
def({id:'incline', name:'Наклонная плоскость',
 seeds:['Брусок соскальзывает с наклонной плоскости с углом наклона 30°. Коэффициент трения бруска о плоскость 0,2. Найдите ускорение бруска.',
  'Шайбу толкнули вверх по наклонной плоскости со скоростью 4 м/с. Угол наклона плоскости 30°. Какой путь пройдёт шайба до остановки?',
  'Тело лежит на наклонной плоскости, угол наклона 20°. Найдите силу трения покоя, действующую на тело.',
  'Санки скатываются с горки высотой 5 м, угол наклона горки 30° к горизонту. Трение отсутствует. Найдите скорость у подножия горки.',
  'С какой силой брусок давит на наклонную плоскость? Наклонная плоскость длиной 2 м, угол при основании.',
  'Автомобиль с выключенным двигателем имеет скорость 20 м/с. Какое расстояние он проедет до полной остановки вверх по склону горы под углом 30° к горизонту? Шайба соскальзывает с гладкой наклонной плоскости высотой 80 см.'],
 read(Q){
  const lo = Q.lo, p = {}, given = [], miss = new Set();
  const a = take(Q, 'ang', /угл|наклон/), m = take(Q, 'm', null), v = take(Q, 'vel', null), L = take(Q, 'len', /длин|путь|расстоян|пройд|скатыв|съезж|спуст|проехав|прокатив|проеха/, {strict:true}), h = take(Q, 'len', /высот/, {strict:true}), tq = take(Q, 'time', null, {strict:false});
  const mu = dimless(Q, /трени|μ|мю/);
  if (m){ p.m = m.si; given.push(gq('m', m, 'масса тела')); } else { p.m = 1; miss.add('m'); }
  if (a){ p.al = a.si; given.push(gq('α', a, 'угол наклона')); } else { p.al = 30; miss.add('al'); given.push(gx('α', '30°')); }
  if (mu){ p.mu = mu.val; given.push({s:'μ', v:mu.str, d:'коэффициент трения'}); } else { p.mu = 0; given.push({s:'μ', v:'0', d:noMu(lo)}); }
  p.v0 = v ? Math.abs(v.si) : 0; if (v) given.push(gq('v_0', v, 'начальная скорость'));
  p.up = !!v && /вверх/.test(lo);
  if (L){ p.L = L.si; given.push(gq('L', L, 'путь вдоль плоскости')); } else if (h){ p.h = h.si; p.L = a ? h.si / Math.sin(p.al * D2R) : null; given.push(gq('h', h, 'высота')); } else { p.L = null; miss.add('L'); }
  if (tq){ p.tg = tq.si; given.push(gq('t', tq, 'время движения')); }
  if (v && !p.up && /горизонтальн\S*\s+участ|у основани|внизу|у подножи/.test(v.ctx.slice(-100))){ p.vEnd = p.v0; p.v0 = 0; }
  given.push(gG(Q));
  return {p, given, miss};
 },
 targets:[[/ускорени/, 'a'], [/сил\S*\s+трени/, 'Ftr'], [/реакци|нормальн|давит|давлени|вес\S*\s/, 'N'], [/путь|расстоян|как далеко|на какое/, 's'], [/скорост/, 'v'], [/врем|сколько секунд|через какое|за какое/, 't']],
 defT:() => 'a',
 hint:'Запишите второй закон Ньютона в проекциях на оси x и y. Включите «Проекции» и сверьтесь с рисунком.',
 T:{
  a:{s:'a', u:'м/с²', dim:'acc', d:'модуль ускорения тела', uses:['al'], f:(p, g) => incS(p, g).a, wrong:(p, g) => { const sn = Math.sin(p.al * D2R), cs = Math.cos(p.al * D2R); return p.up ? [[g * (sn - p.mu * cs), 'При движении вверх сила трения направлена вниз — вместе с проекцией mg'], [g * sn, 'Не забудьте силу трения']] : [[g * sn, 'Вы не учли силу трения'], [g * (sn + p.mu * cs), 'Сила трения направлена против движения — вверх вдоль плоскости'], [g * (cs - p.mu * sn), 'Похоже, перепутаны sin α и cos α в проекциях mg'], [g * (sn - p.mu), 'Сила трения равна μN, а N = mg·cos α']]; }},
  Ftr:{s:'F_тр', u:'Н', dim:'F', d:'сила трения', uses:['al','m'], f:(p, g) => incS(p, g).Ftr, wrong:(p, g) => [[p.mu * p.m * g, 'На наклонной плоскости N = mg·cos α, а не mg'], [p.mu * p.m * g * Math.sin(p.al * D2R), 'Проекция mg на нормаль — mg·cos α'], [p.mu * p.m * g * Math.cos(p.al * D2R), 'Тело покоится — действует сила трения покоя, она не равна μN']]},
  N:{s:'N', u:'Н', dim:'F', d:'сила реакции опоры (сила давления)', uses:['al','m'], f:(p, g) => incS(p, g).N, wrong:(p, g) => [[p.m * g, 'На наклонной плоскости N = mg·cos α, а не mg'], [p.m * g * Math.sin(p.al * D2R), 'Перепутаны sin α и cos α']]},
  s:{s:'s', u:'м', dim:'len', d:'путь', uses:p => p.up || p.vEnd != null ? ['al'] : p.tg != null ? ['al'] : ['al','L'], f:(p, g) => incS(p, g).s, wrong:(p, g) => [[p.v0 ** 2 / (2 * g * Math.sin(p.al * D2R)), 'Вы не учли силу трения'], [2 * (incS(p, g).s || 0), 'Путь до остановки s = v_0²/(2a) — не потеряйте двойку в знаменателе']]},
  v:{s:'v', u:'м/с', dim:'vel', d:'скорость в конце пути', uses:p => p.h != null && !p.mu ? [] : p.tg != null ? ['al'] : ['al','L'], f:(p, g) => incS(p, g).v, wrong:(p, g) => [[Math.sqrt(2 * g * (p.L || 0) * Math.sin(p.al * D2R)), 'Вы не учли силу трения'], [Math.sqrt(2 * g * (p.L || 0)), 'Тело опускается не на L, а на высоту L·sin α']]},
  t:{s:'t', u:'с', dim:'time', d:'время движения', uses:p => p.up ? ['al'] : ['al','L'], f:(p, g) => incS(p, g).t, wrong:(p, g) => [[Math.sqrt((p.L || 0) * 2 / (g * Math.sin(p.al * D2R))), 'Вы не учли силу трения']]},
 },
 scene(p, key, g){
  const r = incS(p, g), al = Math.min(72, Math.max(8, p.al)), A = al * D2R, S = 11, u = [Math.cos(A), Math.sin(A)], n = [-Math.sin(A), Math.cos(A)];
  const at = s => [s * u[0] + 0.5 * n[0], s * u[1] + 0.5 * n[1]], base = S * u[0], hgt = S * u[1], sn = Math.sin(A), cs = Math.cos(A);
  const items = [{t:'ground', x1:-1, x2:base + 1.5, y:0}, {t:'poly', pts:[[0, 0], [base, 0], [base, hgt]]}, {t:'angle', at:[0, 0], r:1.5, a1:0, a2:al, label:'α'}];
  if (p.h) items.push({t:'dim', a:[base + 0.7, 0], b:[base + 0.7, hgt], label:'h'});
  const c0 = at(p.up ? 1.6 : S - 1.6); items.push({t:'box', id:'b', x:c0[0], y:c0[1], w:1.6, h:1, rot:al, label:'m'});
  const cp = [-0.5 * n[0], -0.5 * n[1]], dn = al + 180, mg = 2.2, aOff = [n[0] * 1.7, n[1] * 1.7], vOff = [n[0] * 0.95, n[1] * 0.95];
  const fl = Math.max(0.45, mg * (r.rest ? sn : p.mu * cs)), motions = [];
  const vec = [{on:'b', k:'F', s:'mg', angle:-90, len:mg, comp:true, d:'Сила тяжести — приложена к центру тела, направлена вертикально вниз', px:p.up ? '−mg·sin α' : 'mg·sin α', py:'−mg·cos α'},
   {on:'b', off:cp, k:'F', s:'N', angle:al + 90, len:mg * cs, d:'Сила реакции опоры — перпендикулярно плоскости', px:'0', py:'N'}];
  let T = 0, title = 'Брусок соскальзывает с наклонной плоскости', notes;
  if (r.rest){
    title = 'Брусок на наклонной плоскости';
    vec.push({on:'b', off:cp, k:'F', s:'F_тр', angle:al, len:fl, d:'Сила трения покоя — вверх вдоль плоскости, удерживает тело', px:'−F_тр', py:'0'});
    notes = ['Тело покоится: сумма сил равна нулю', 'Включите «Проекции» и сравните F_тр с проекцией mg на ось x'];
  } else if (p.up){
    title = 'Тело движется вверх по наклонной плоскости';
    const D1 = S - 4.2, T1 = 2.2, v0d = 2 * D1 / T1, a1d = v0d / T1; T = T1 + 0.4;
    motions.push({id:'b', t:[0, T1], type:'kin', v:[v0d * u[0], v0d * u[1]], a:[-a1d * u[0], -a1d * u[1]]});
    if (p.mu > 0) vec.push({on:'b', off:cp, k:'F', s:'F_тр', angle:dn, len:fl, when:[0, T1], d:'При подъёме: сила трения — вниз вдоль плоскости', px:'−F_тр', py:'0'});
    vec.push({on:'b', off:aOff, k:'a', s:'a', angle:dn, len:1.3, when:[0, T1], d:'При подъёме: ускорение — вниз вдоль плоскости', px:'−a', py:'0'});
    if (r.back){
      const a2d = a1d * r.a2 / r.a, T2 = Math.min(Math.sqrt(2 * (D1 - 0.2) / a2d), 4), t2 = T1 + 0.3; T = t2 + T2;
      motions.push({id:'b', t:[t2, T], type:'kin', v:[0, 0], a:[-a2d * u[0], -a2d * u[1]]});
      if (p.mu > 0) vec.push({on:'b', off:cp, k:'F', s:'F_тр', angle:al, len:fl, when:[t2, T], d:'При спуске: сила трения — вверх вдоль плоскости', px:'F_тр', py:'0'});
      vec.push({on:'b', off:aOff, k:'a', s:'a', angle:dn, len:1.3 * r.a2 / r.a, when:[t2, T], d:'При спуске: ускорение тоже вниз, но меньше', px:'−a', py:'0'});
    } else if (p.mu > 0) vec.push({on:'b', off:cp, k:'F', s:'F_тр', angle:al, len:Math.max(0.45, mg * sn), when:[T1 + 0.01, 99], d:'После остановки — сила трения покоя, вверх вдоль плоскости', px:'F_тр', py:'0'});
    notes = ['При подъёме и сила трения, и проекция mg направлены вниз вдоль плоскости', r.back ? 'Досмотрите анимацию: после остановки сила трения меняет направление' : 'Досмотрите анимацию: что происходит после остановки?', 'Ось x направлена по начальной скорости — вверх вдоль плоскости'];
  } else {
    const D = S - 3, Td = 2.6, v0d = p.v0 ? 0.35 * D / Td : 0, ad = 2 * (D - v0d * Td) / (Td * Td); T = Td + 0.4;
    motions.push({id:'b', t:[0, Td], type:'kin', v:[-v0d * u[0], -v0d * u[1]], a:[-ad * u[0], -ad * u[1]]});
    if (p.mu > 0) vec.push({on:'b', off:cp, k:'F', s:'F_тр', angle:al, len:fl, d:'Сила трения скольжения — вдоль плоскости, против скорости', px:'−F_тр', py:'0'});
    vec.push({on:'b', off:aOff, k:'a', s:'a', angle:dn, len:1.3, d:'Ускорение — вниз вдоль плоскости', px:'a', py:'0'});
    notes = ['Ось x направлена вдоль плоскости вниз — туда, куда движется тело', p.mu > 0 ? 'Сила трения лежит вдоль плоскости и направлена против скорости' : 'Трения нет: вдоль плоскости действует только проекция mg', 'Включите «Проекции», чтобы разложить mg по осям'];
  }
  if (motions.length) vec.push({on:'b', off:vOff, k:'v', s:'v', live:true, len:1.8, d:'Скорость — вдоль плоскости, по движению', px:p.up ? 'v (вверх), −v (вниз)' : 'v', py:'0'});
  const ap = [2.4 * u[0] + 3.2 * n[0], 2.4 * u[1] + 3.2 * n[1]];
  return {title, items, vectors:vec, motions, T, notes,
   axes:[{at:ap, angle:p.up ? al : dn, ay:al + 90, len:1.5, x:'x', y:'y', d:p.up ? 'Ось x — вверх вдоль плоскости (по начальной скорости), ось y — перпендикулярно плоскости.' : 'Ось x — вниз вдоль плоскости (по движению), ось y — перпендикулярно плоскости.'}]};
 }});

/* ---------- horizontal surface, pulling force ---------- */
function pullS(p, g){
  const b = p.be * D2R, cs = Math.cos(b), sn = Math.sin(b);
  if (p.uni){ const F = p.F ?? p.mu * p.m * g / (cs + p.mu * sn), N = p.m * g - F * sn; return {F, N, Ftr:p.mu * N, a:0}; }
  const F = p.F || 0, N = p.m * g - F * sn, fx = F * cs, fmax = p.mu * N;
  if (fx <= fmax + 1e-12) return {F, N, Ftr:fx, a:0, rest:true};
  return {F, N, Ftr:fmax, a:(fx - fmax) / p.m};
}
def({id:'pull', name:'Тело тянут по горизонтали',
 seeds:['Ящик массой 20 кг тянут по горизонтальному полу с силой 100 Н, направленной под углом 30° к горизонту. Коэффициент трения 0,3. Найдите ускорение ящика.',
  'Брусок массой 2 кг равномерно тянут по горизонтальной поверхности с помощью динамометра. Коэффициент трения 0,25. Что показывает динамометр?',
  'К телу массой 5 кг, лежащему на горизонтальной поверхности, приложили горизонтальную силу 20 Н. Определите ускорение тела, если коэффициент трения 0,1.',
  'Санки тянут за верёвку с силой тяги под углом к горизонту. Сила трения скольжения санок о снег. С какой силой нужно тянуть санки, чтобы они двигались равномерно?'],
 read(Q){
  const lo = Q.lo, p = {}, given = [], miss = new Set();
  const Fsd = (q => { if (q) q.used = true; return q || null; })(Q.qs.find(q => q.dim === 'F' && /сдвину|стронуть/.test(q.ctx.slice(-110))));
  const fpos = [...lo.matchAll(/сил\S*\s+трени/g)].map(m => m.index).find(i => i < Q.qStart);
  const Ft = take(Q, 'F', /сил\S*\s+трени\S*\s+(\S+\s+){0,3}$|трени\S*\s+(равн|составля)\S*\s*$/, {strict:true}) || (fpos == null ? null : (q => { if (q) q.used = true; return q || null; })(Q.qs.find(q => q.dim === 'F' && !q.used && q.st > fpos && q.st - fpos < 160 && q.st < Q.qStart))), Nq = take(Q, 'F', /давлени\S*\s+(\S+\s+){0,2}$|реакци\S*\s+(\S+\s+){0,2}$/, {strict:true}) || (q => { if (q) q.used = true; return q || null; })(Q.qs.find(q => q.dim === 'F' && !q.used && /нормальн\S*\s+(\S+\s+){0,7}$/.test(q.ctx.slice(-90))));
  if (/после\s+(уменьш|увелич)|(уменьш|увелич)\S*\s+(\S+\s+){0,4}в\s+\d+(?:[.,]\d+)?\s+раз|в\s+\d+(?:[.,]\d+)?\s+раз\S*\s+(больш|меньш)|вдвое|втрое/.test(lo)) miss.add('scale');
  const m = take(Q, 'm', null), Fa = take(Q, 'F', /сил|тяг|тян|приложен|действ|динамометр|толка/), Fb = take(Q, 'F', null), [F, F2] = Fa && Fb && Fa.st > Fb.st ? [Fb, Fa] : [Fa, Fb], b = take(Q, 'ang', /угл|горизонт/), mu = dimless(Q, /трени|μ|мю/);
  if (Ft){ p.Ftr = Ft.si; given.push(gq('F_тр', Ft, 'сила трения')); } if (Nq){ p.Nq = Nq.si; given.push(gq('N', Nq, 'сила нормального давления')); } if (F2){ p.F2 = F2.si; given.push(gq('F_2', F2, 'новая сила тяги')); }
  p.uni = /равномерн|с постоянной скорост/.test(lo);
  if (m){ p.m = m.si; given.push(gq('m', m, 'масса тела')); } else { p.m = 1; if (!Ft || !Nq) miss.add('m'); }
  if (F){ p.F = F.si; given.push(gq('F', F, 'сила тяги')); } else { p.F = null; if (!p.uni && !Ft) miss.add('F'); }
  if (b){ p.be = /^\s*(\S+\s+){0,3}\(?сверху\s+вниз|^\s*(\S+\s+){0,3}вниз/.test(b.after) ? -b.si : b.si; given.push(gq('β', b, 'угол между силой и горизонтом')); } else p.be = 0;
  const mu2 = mu ? null : (q => { if (q) q.used = true; return q || null; })(Q.qs.find(q => !q.dim && !q.used && /коэффициент\S*\s+трени/.test(q.ctx.slice(-120)) && !/\d/.test(q.ctx.slice(q.ctx.search(/коэффициент\S*\s+трени\S*\s*[^.]*$/)))));
  if (mu || mu2){ p.mu = (mu || mu2).val; given.push({s:'μ', v:(mu || mu2).str, d:'коэффициент трения'}); } else if (Fsd){ p.mu = Fsd.si / (p.m * Q.g); given.push(gq('F_max', Fsd, 'сила, нужная, чтобы сдвинуть тело')); } else { p.mu = 0; given.push({s:'μ', v:'0', d:noMu(lo)}); }
  if (p.uni) given.push({s:'v', v:'const', d:'движение равномерное'});
  given.push(gG(Q));
  return {p, given, miss};
 },
 targets:[[/коэффициент/, 'mu'], [/ускорени/, 'a'], [/сил\S*\s+трени/, 'Ftr'], [/реакци|давлени|нормальн|давит/, 'N'], [/(как\S*|с какой)\s+сил|сил\S*\s+тяги|динамометр|сил\S*,?\s+(котор|необходим|нужн|надо)/, 'F'], [/масс/, 'm']],
 defT:p => p.uni ? 'F' : 'a',
 hint:'Разложите силу тяги на проекции и запишите второй закон Ньютона для осей x и y. Сила трения равна μN.',
 T:{
  a:{s:'a', u:'м/с²', dim:'acc', d:'ускорение тела', uses:['m'], f:(p, g) => p.uni && p.F != null && p.F2 != null ? (p.F2 - p.F) / p.m : p.uni ? 0 : pullS(p, g).a, wrong:(p, g) => { const b = p.be * D2R; return [[p.F / p.m, 'Вы не учли силу трения'], [(p.F * Math.cos(b) - p.mu * p.m * g) / p.m, 'При тяге под углом N = mg − F·sin β, а не mg'], [(p.F - p.mu * p.m * g) / p.m, 'Ускорение создаёт только горизонтальная проекция силы F·cos β']]; }},
  Ftr:{s:'F_тр', u:'Н', dim:'F', d:'сила трения', uses:['m'], f:(p, g) => pullS(p, g).Ftr, wrong:(p, g) => [[p.mu * p.m * g, 'При тяге под углом N ≠ mg — вертикальная проекция силы уменьшает давление на опору']]},
  N:{s:'N', u:'Н', dim:'F', d:'сила реакции опоры', uses:['m'], f:(p, g) => pullS(p, g).N, wrong:(p, g) => [[p.m * g, 'Вертикальная проекция силы тяги F·sin β уменьшает N']]},
  mu:{s:'μ', u:'', dim:null, d:'коэффициент трения', uses:[], f:(p, g) => p.Ftr != null ? p.Ftr / (p.Nq ?? p.m * g) : p.uni && p.F != null ? p.F * Math.cos(p.be * D2R) / (p.m * g - p.F * Math.sin(p.be * D2R)) : null, wrong:(p, g) => [[p.Ftr != null ? p.Ftr / p.m : NaN, 'Коэффициент трения μ = F_тр / N, где N = mg — не забудьте g']]},
  m:{s:'m', u:'кг', dim:'m', d:'масса', uses:[], f:(p, g) => p.uni && p.F != null && p.mu ? p.F / (p.mu * g) : null},
  F:{s:'F', u:'Н', dim:'F', d:'сила тяги', uses:['m'], f:(p, g) => p.uni ? pullS(p, g).F : null, wrong:(p, g) => [[p.mu * p.m * g, 'Сила направлена под углом: по горизонтали работает только F·cos β, и она же уменьшает N']]},
 },
 scene(p, key, g){
  const r = pullS(p, g), b = Math.max(-60, Math.min(60, p.be)), Fm = Math.max(p.m * g, r.F || 0, 1e-9), L = F => Math.max(0.45, 2.2 * F / Fm);
  const items = [{t:'ground', x1:-1, x2:13, y:0}, {t:'box', id:'b', x:2.6, y:0.65, w:2, h:1.3, label:'m'}];
  const vec = [{on:'b', k:'F', s:'mg', angle:-90, len:L(p.m * g), d:'Сила тяжести', px:'0', py:'−mg'},
   {on:'b', off:[-0.4, 0], k:'F', s:'N', angle:90, len:L(r.N), d:'Сила реакции опоры', px:'0', py:'N'},
   {on:'b', off:[1, 0.25], k:'F', s:'F', angle:b, len:L(r.F || 0), comp:!!b, d:b ? 'Сила тяги — под углом β к горизонту' : 'Сила тяги — горизонтально', px:b ? 'F·cos β' : 'F', py:b ? 'F·sin β' : '0'}];
  if (p.mu > 0 || r.rest) vec.push({on:'b', off:[0.3, -0.65], k:'F', s:'F_тр', angle:180, len:L(r.Ftr), d:r.rest ? 'Сила трения покоя — против силы тяги' : 'Сила трения скольжения — против движения', px:'−F_тр', py:'0'});
  const motions = []; let T = 0;
  if (!r.rest){
    const D = 7.5, Td = 2.6; T = Td + 0.4;
    motions.push(p.uni ? {id:'b', t:[0, Td], type:'kin', v:[D / Td, 0], a:[0, 0]} : {id:'b', t:[0, Td], type:'kin', v:[0, 0], a:[2 * D / Td / Td, 0]});
    vec.push({on:'b', off:[-0.5, 1.05], k:'v', s:'v', live:true, len:1.6, d:p.uni ? 'Скорость — постоянна' : 'Скорость — растёт', px:'v', py:'0'});
    if (!p.uni) vec.push({on:'b', off:[-0.5, 1.6], k:'a', s:'a', angle:0, len:1.2, d:'Ускорение — по направлению движения', px:'a', py:'0'});
  }
  return {title:p.uni ? 'Равномерное движение под действием силы тяги' : 'Тело тянут по горизонтальной поверхности', items, vectors:vec, motions, T,
   axes:[{at:[-0.6, 2.8], angle:0, len:1.3, x:'x', y:'y', d:'Ось x — по движению, ось y — вверх.'}],
   notes:[b ? 'Включите «Проекции»: сила тяги раскладывается на F·cos β и F·sin β' : 'Сила тяги направлена горизонтально', b ? 'Сравните длины N и mg — они не равны' : 'Сила трения направлена против движения', p.uni ? 'Скорость постоянна — значит, ускорение равно нулю' : 'Ускорение направлено туда же, куда равнодействующая']};
 }});

/* ---------- table and pulley ---------- */
function tabS(p, g){
  const drive = p.m2 * g - p.mu * p.m1 * g;
  if (drive <= 1e-12) return {a:0, T:p.m2 * g, Ftr:p.m2 * g, rest:true, t:null, v:0};
  const a = drive / (p.m1 + p.m2), T = p.m2 * (g - a);
  let t = null, v = null;
  if (p.tg != null){ t = p.tg; v = a * t; } else if (p.L){ t = Math.sqrt(2 * p.L / a); v = a * t; }
  return {a, T, Ftr:p.mu * p.m1 * g, t, v};
}
def({id:'table', name:'Брусок на столе и груз',
 seeds:['Брусок массой 3 кг лежит на гладком горизонтальном столе и связан нитью, перекинутой через блок, укреплённый на краю стола, с грузом массой 1 кг. Найдите силу натяжения нити.',
  'На столе лежит брусок, к нему привязана нить, перекинутая через неподвижный блок на краю стола, на другом конце нити подвешен груз. Коэффициент трения бруска о стол 0,2. Найдите ускорение.',
  'Тележка на горизонтальном столе соединена невесомой нерастяжимой нитью через блок с висящим грузом. За какое время груз опустится?'],
 read(Q){
  const lo = Q.lo, p = {}, given = [], miss = new Set();
  const m1 = take(Q, 'm', /брус|стол|тележ|лежит|тело|шайб/, {strict:true}), m2 = take(Q, 'm', /груз|подвеш|вис/, {strict:true});
  const a1 = m1 || take(Q, 'm', null), a2 = m2 || take(Q, 'm', null), mu = dimless(Q, /трени|μ|мю/), L = take(Q, 'len', null, {strict:false}), tq = take(Q, 'time', null);
  if (a1){ p.m1 = a1.si; given.push(gq('m_1', a1, 'тело на столе')); } else { p.m1 = 2; miss.add('m1'); given.push(gx('m_1', '2 кг')); }
  if (a2){ p.m2 = a2.si; given.push(gq('m_2', a2, 'подвешенный груз')); } else { p.m2 = 1; miss.add('m2'); given.push(gx('m_2', '1 кг')); }
  if (mu){ p.mu = mu.val; given.push({s:'μ', v:mu.str, d:'трение о стол'}); } else { p.mu = 0; given.push({s:'μ', v:'0', d:noMu(lo)}); }
  if (L){ p.L = L.si; given.push(gq('L', L, 'пройденный путь')); } else miss.add('L');
  if (tq){ p.tg = tq.si; given.push(gq('t', tq, 'время движения')); }
  given.push(gG(Q));
  return {p, given, miss};
 },
 targets:[[/ускорени/, 'a'], [/натяжени/, 'T'], [/сил\S*\s+трени/, 'Ftr'], [/скорост/, 'v'], [/врем|через какое|за какое/, 't']],
 defT:() => 'a',
 hint:'Запишите второй закон Ньютона отдельно для каждого тела. Нить нерастяжима — ускорения тел равны по модулю.',
 T:{
  a:{s:'a', u:'м/с²', dim:'acc', d:'ускорение тел', uses:['m1','m2'], f:(p, g) => tabS(p, g).a, wrong:(p, g) => [[g * p.m2 / p.m1, 'Ускоряются оба тела — в знаменателе масса m_1 + m_2'], [g * p.m2 / (p.m1 + p.m2), 'Не забудьте силу трения бруска о стол'], [g, 'Груз падает не свободно — его тормозит нить']]},
  T:{s:'T', u:'Н', dim:'F', d:'сила натяжения нити', uses:['m1','m2'], f:(p, g) => tabS(p, g).T, wrong:(p, g) => [[p.m2 * g, 'Груз движется с ускорением — натяжение нити меньше m_2g'], [p.m1 * g, 'Натяжение не равно весу бруска — посмотрите на силы вдоль нити']]},
  Ftr:{s:'F_тр', u:'Н', dim:'F', d:'сила трения', uses:['m1','m2'], f:(p, g) => tabS(p, g).Ftr, wrong:(p, g) => [[p.mu * (p.m1 + p.m2) * g, 'Трение действует только на тело на столе: F_тр = μm_1g']]},
  v:{s:'v', u:'м/с', dim:'vel', d:'скорость тел', uses:p => p.tg != null ? ['m1','m2'] : ['m1','m2','L'], f:(p, g) => tabS(p, g).v, wrong:(p, g) => [[Math.sqrt(2 * g * (p.L || 0)), 'Груз падает не свободно — его ускорение меньше g']]},
  t:{s:'t', u:'с', dim:'time', d:'время движения', uses:['m1','m2','L'], f:(p, g) => tabS(p, g).t, wrong:(p, g) => [[Math.sqrt(2 * (p.L || 0) / g), 'Груз падает не свободно — его ускорение меньше g']]},
 },
 scene(p, key, g){
  const r = tabS(p, g), Fm = Math.max(p.m1, p.m2) * g, L = F => Math.max(0.4, 2 * F / Fm), s2 = 0.65 + 0.35 * Math.min(1, p.m2 / p.m1);
  const items = [{t:'ground', x1:-1, x2:11.5, y:0}, {t:'poly', pts:[[-0.5, 4.6], [9, 4.6], [9, 5], [-0.5, 5]], hatch:true}, {t:'line', pts:[[0, 4.6], [0, 0]]}, {t:'line', pts:[[8.5, 4.6], [8.5, 0]]}, {t:'line', pts:[[9, 4.8], [9.4, 5.1]]},
   {t:'box', id:'b1', x:4, y:5.5, w:1.6, h:1, label:'m_1'}, {t:'rope', pts:['b1:right', [9.4, 5.5], [9.8, 5.1], 'b2:top']}, {t:'pulley', id:'p', x:9.4, y:5.1, r:0.4}, {t:'box', id:'b2', x:9.8, y:3.4, w:s2, h:s2, label:'m_2'}];
  const vec = [{on:'b1', k:'F', s:'m_1g', angle:-90, len:L(p.m1 * g), d:'Сила тяжести тела на столе', px:'0', py:'−m_1g'},
   {on:'b1', k:'F', s:'N', angle:90, len:L(p.m1 * g), d:'Сила реакции стола', px:'0', py:'N'},
   {on:'b1', off:[0.8, 0], k:'F', s:'T', angle:0, len:L(r.T), d:'Натяжение нити — вдоль нити к блоку', px:'T', py:'0'},
   {on:'b2', k:'F', s:'m_2g', angle:-90, len:L(p.m2 * g), d:'Сила тяжести груза', px:'0', py:'−m_2g'},
   {on:'b2', off:[0, s2 / 2], k:'F', s:'T', angle:90, len:L(r.T), d:'Натяжение нити на груз — вверх', px:'0', py:'T'}];
  if (p.mu > 0) vec.push({on:'b1', off:[-0.3, -0.5], k:'F', s:'F_тр', angle:180, len:L(r.Ftr), d:r.rest ? 'Сила трения покоя' : 'Сила трения о стол — против движения', px:'−F_тр', py:'0'});
  const motions = []; let T = 0;
  if (!r.rest){
    motions.push({id:'b1', t:[0, 2], type:'kin', v:[0, 0], a:[1.4, 0]}, {id:'b2', t:[0, 2], type:'kin', v:[0, 0], a:[0, -1.4]}, {id:'p', t:[0, 2], type:'spin', w:0, e:-3.5}); T = 2.4;
    vec.push({on:'b1', off:[0.3, 0.8], k:'a', s:'a', angle:0, len:1, d:'Ускорение тела на столе — к блоку', px:'a', py:'0'}, {on:'b2', off:[-s2 / 2 - 0.3, 0], k:'a', s:'a', angle:-90, len:0.9, d:'Ускорение груза — вниз', px:'0', py:'−a'});
  }
  return {title:'Брусок на столе, нить и блок', items, vectors:vec, motions, T,
   axes:[{at:[-0.3, 6.6], angle:0, len:1.3, x:'x', y:'y', d:'Оси общие: x — вправо, y — вверх. Для груза удобно взять ось вниз — попробуйте.'}],
   notes:['Нить нерастяжима: тела проходят одинаковые пути за одно время', 'Сравните длины стрелок m_2g и T у висящего груза', p.mu > 0 ? 'Трение действует только на тело на столе' : 'Сила N уравновешивает m_1g — по вертикали брусок не движется']};
 }});

/* ---------- Atwood machine ---------- */
const atS = (p, g) => { const a = g * Math.abs(p.m1 - p.m2) / (p.m1 + p.m2), T = 2 * p.m1 * p.m2 * g / (p.m1 + p.m2); let t = null, v = null; if (p.L && a){ t = Math.sqrt(2 * p.L / a); v = a * t; } return {a, T, F:2 * T, t, v}; };
def({id:'atwood', name:'Два груза через блок',
 seeds:['Через неподвижный блок перекинута нить, к концам которой подвешены грузы массами 2 кг и 3 кг. Найдите ускорение грузов.',
  'Два груза массами 1 кг и 1,5 кг подвешены на концах нерастяжимой нити, перекинутой через невесомый блок. Найдите силу натяжения нити.',
  'Машина Атвуда: на нити, перекинутой через блок, висят два груза разной массы. С какой силой блок давит на ось?'],
 read(Q){
  const p = {}, given = [], miss = new Set(), a = take(Q, 'm', null), b = take(Q, 'm', null), L = take(Q, 'len', null);
  if (a){ p.m1 = a.si; given.push(gq('m_1', a, 'левый груз')); } else { p.m1 = 2; miss.add('m1'); given.push(gx('m_1', '2 кг')); }
  if (b){ p.m2 = b.si; given.push(gq('m_2', b, 'правый груз')); } else { p.m2 = 3; miss.add('m2'); given.push(gx('m_2', '3 кг')); }
  if (L){ p.L = L.si; given.push(gq('h', L, 'перемещение грузов')); } else miss.add('L');
  given.push(gG(Q));
  return {p, given, miss};
 },
 targets:[[/ускорени/, 'a'], [/ось|подвес|блок давит/, 'F'], [/натяжени/, 'T'], [/скорост/, 'v'], [/врем|через какое|за какое/, 't']],
 defT:() => 'a',
 hint:'Запишите второй закон Ньютона для каждого груза: тяжёлый движется вниз, лёгкий — вверх с тем же по модулю ускорением.',
 T:{
  a:{s:'a', u:'м/с²', dim:'acc', d:'ускорение грузов', uses:['m1','m2'], f:(p, g) => atS(p, g).a, wrong:(p, g) => [[g * Math.abs(p.m1 - p.m2) / Math.max(p.m1, p.m2), 'В знаменателе — суммарная масса грузов m_1 + m_2'], [g * Math.abs(p.m1 - p.m2) / Math.min(p.m1, p.m2), 'В знаменателе — суммарная масса грузов m_1 + m_2'], [g, 'Грузы не падают свободно — их связывает нить']]},
  T:{s:'T', u:'Н', dim:'F', d:'сила натяжения нити', uses:['m1','m2'], f:(p, g) => atS(p, g).T, wrong:(p, g) => [[p.m1 * g, 'Натяжение не равно весу груза — оба груза движутся с ускорением'], [p.m2 * g, 'Натяжение не равно весу груза — оба груза движутся с ускорением'], [(p.m1 + p.m2) * g / 2, 'Среднее арифметическое весов не подходит — запишите законы Ньютона для грузов']]},
  F:{s:'F', u:'Н', dim:'F', d:'сила давления на ось блока', uses:['m1','m2'], f:(p, g) => atS(p, g).F, wrong:(p, g) => [[atS(p, g).T, 'На блок тянут обе ветви нити — сила равна 2T'], [(p.m1 + p.m2) * g, 'Грузы движутся с ускорением, поэтому сила не равна (m_1 + m_2)g']]},
  v:{s:'v', u:'м/с', dim:'vel', d:'скорость грузов', uses:['m1','m2','L'], f:(p, g) => atS(p, g).v},
  t:{s:'t', u:'с', dim:'time', d:'время движения', uses:['m1','m2','L'], f:(p, g) => atS(p, g).t},
 },
 scene(p, key, g){
  const r = atS(p, g), mx = Math.max(p.m1, p.m2), s1 = 0.6 + 0.6 * p.m1 / mx, s2 = 0.6 + 0.6 * p.m2 / mx, Fm = mx * g, L = F => Math.max(0.4, 1.9 * F / Fm);
  const items = [{t:'poly', pts:[[3.4, 9.2], [6.6, 9.2], [6.6, 9.6], [3.4, 9.6]], hatch:true}, {t:'line', pts:[[5, 9.2], [5, 8]]},
   {t:'box', id:'b1', x:4.5, y:4.6, w:s1, h:s1, label:'m_1'}, {t:'box', id:'b2', x:5.5, y:4.6, w:s2, h:s2, label:'m_2'},
   {t:'rope', pts:['b1:top', [4.5, 8]]}, {t:'rope', pts:['b2:top', [5.5, 8]]}, {t:'pulley', id:'p', x:5, y:8, r:0.5}];
  const d = Math.sign(p.m1 - p.m2), motions = []; let T = 0;
  const vec = [{on:'b1', off:[-s1 / 2 - 0.25, 0], k:'F', s:'m_1g', angle:-90, len:L(p.m1 * g), d:'Сила тяжести левого груза', px:'0', py:'−m_1g'},
   {on:'b1', off:[0, s1 / 2], k:'F', s:'T', angle:90, len:L(r.T), d:'Натяжение нити — вверх', px:'0', py:'T'},
   {on:'b2', off:[s2 / 2 + 0.25, 0], k:'F', s:'m_2g', angle:-90, len:L(p.m2 * g), d:'Сила тяжести правого груза', px:'0', py:'−m_2g'},
   {on:'b2', off:[0, s2 / 2], k:'F', s:'T', angle:90, len:L(r.T), d:'Натяжение нити — вверх', px:'0', py:'T'}];
  if (d){
    const ad = 2 * 2.6 / (2.2 * 2.2); T = 2.6;
    motions.push({id:'b1', t:[0, 2.2], type:'kin', v:[0, 0], a:[0, -d * ad]}, {id:'b2', t:[0, 2.2], type:'kin', v:[0, 0], a:[0, d * ad]}, {id:'p', t:[0, 2.2], type:'spin', w:0, e:d * ad / 0.5});
    vec.push({on:'b1', off:[-s1 / 2 - 0.9, 0], k:'a', s:'a', angle:d > 0 ? -90 : 90, len:0.9, d:'Ускорение левого груза', px:'0', py:d > 0 ? '−a' : 'a'}, {on:'b2', off:[s2 / 2 + 0.9, 0], k:'a', s:'a', angle:d > 0 ? 90 : -90, len:0.9, d:'Ускорение правого груза', px:'0', py:d > 0 ? 'a' : '−a'});
  }
  return {title:'Два груза на нити через блок', items, vectors:vec, motions, T,
   axes:[{at:[1.2, 7.2], angle:0, len:1.2, x:'x', y:'y', d:'Ось y — вверх для обоих грузов. Можно направить ось для каждого груза по его ускорению.'}],
   notes:[d ? 'Тяжёлый груз опускается, лёгкий поднимается — с одинаковым по модулю ускорением' : 'Массы равны — грузы в равновесии', 'Натяжение одинаково по всей нити: блок и нить невесомы', 'Сравните стрелки T и mg у каждого груза']};
 }});

/* ---------- collision ---------- */
function colS(p){
  const v2s = p.opp ? -p.v2 : p.v2, M = p.m1 + p.m2, u = (p.m1 * p.v1 + p.m2 * v2s) / M;
  const E0 = p.m1 * p.v1 ** 2 / 2 + p.m2 * p.v2 ** 2 / 2;
  if (p.el){ const w1 = ((p.m1 - p.m2) * p.v1 + 2 * p.m2 * v2s) / M, w2 = ((p.m2 - p.m1) * v2s + 2 * p.m1 * p.v1) / M; return {u, w1, w2, Q:0, E0, P:Math.abs(p.m1 * p.v1 + p.m2 * v2s)}; }
  return {u, w1:u, w2:u, Q:E0 - M * u * u / 2, E0, P:Math.abs(M * u)};
}
def({id:'collision', name:'Удар и импульс',
 seeds:['Пуля массой 9 г, летящая горизонтально со скоростью 400 м/с, попадает в брусок массой 1 кг, лежащий на гладком столе, и застревает в нём. Найдите скорость бруска после удара.',
  'Тележка массой 2 кг, движущаяся со скоростью 3 м/с, сталкивается с неподвижной тележкой массой 1 кг и сцепляется с ней. Найдите скорость тележек после сцепки.',
  'Два шара массами 1 кг и 2 кг движутся навстречу друг другу со скоростями 4 м/с и 1 м/с. После абсолютно неупругого удара шары слипаются. Какое количество теплоты выделилось?',
  'Шар налетает на покоящийся шар. Абсолютно упругий центральный удар. Импульс системы сохраняется.'],
 read(Q){
  const lo = Q.lo, p = {}, given = [], miss = new Set();
  const a = take(Q, 'm', null), b = take(Q, 'm', null), v1 = take(Q, 'vel', null), v2 = take(Q, 'vel', null);
  p.opp = /навстречу/.test(lo); p.el = /упруг/.test(lo.replace(/неупруг/g, ''));
  if (a){ p.m1 = a.si; given.push(gq('m_1', a, 'первое тело')); } else { p.m1 = 1; miss.add('m1'); given.push(gx('m_1', '1 кг')); }
  if (b){ p.m2 = b.si; given.push(gq('m_2', b, 'второе тело')); } else { p.m2 = 1; miss.add('m2'); given.push(gx('m_2', '1 кг')); }
  if (v1){ p.v1 = Math.abs(v1.si); given.push(gq('v_1', v1, 'скорость первого тела')); } else { p.v1 = 2; miss.add('v1'); given.push(gx('v_1', '2 м/с')); }
  const same = /так\S*\s+же\s+(шар|тел|тележк|брус|пластилин|вагон|кубик|мяч)|одинаков\S*\s+(шар|тел|тележк|брус|мяч|вагон|кубик)/.test(lo);
  if (!b && same && a){ p.m2 = p.m1; miss.delete('m2'); given.splice(1, 1, {s:'m_2', v:a.str, d:'второе тело такое же'}); }
  if (!v2 && v1 && /так\S*\s+же\s+(по модулю\s+)?скорост|одинаков\S*\s+(по модулю\s+)?скорост/.test(lo)){ p.v2 = Math.abs(v1.si); given.push({s:'v_2', v:v1.str, d:'такая же по модулю скорость'}); } else
  if (v2){ p.v2 = Math.abs(v2.si); given.push(gq('v_2', v2, p.opp ? 'скорость второго, навстречу' : 'скорость второго тела')); } else { p.v2 = 0; given.push({s:'v_2', v:'0', d:'второе тело покоится'}); }
  given.push({s:'', v:p.el ? 'упругий удар' : 'неупругий удар', d:p.el ? 'тела разлетаются' : 'тела движутся вместе'});
  if (Q.qs.some(q => q.dim === 'time')) miss.add('time');
  return {p, given, miss};
 },
 targets:[[/количеств\S*\s+теплот|выделил|потер|перешл\S*\s+во внутренн|механическ\S*\s+энерги/, 'Q'], [/импульс/, 'P'], [/кинетическ/, 'E'], [/скорост/, 'u']],
 defT:() => 'u',
 hint:'Запишите закон сохранения импульса в проекции на ось x. Следите за знаками скоростей.',
 T:{
  u:{s:'u', u:'м/с', dim:'vel', d:'скорость после удара', uses:['m1','m2','v1'], f:(p, g, Q) => { const r = colS(p); return Math.abs(p.el ? (/втор|покоивш|покоящ|неподвижн/.test(Q.question) ? r.w2 : r.w1) : r.u); }, wrong:p => [[p.m1 * p.v1 / p.m2, 'После удара движутся оба тела — масса m_1 + m_2'], [(p.m1 * p.v1 + p.m2 * p.v2) / (p.m1 + p.m2), 'Тела движутся навстречу — у проекций скоростей разные знаки'], [(p.v1 + p.v2) / 2, 'Среднее значение не подходит — используйте закон сохранения импульса']]},
  Q:{s:'Q', u:'Дж', dim:'E', d:'выделившееся количество теплоты', uses:['m1','m2','v1'], f:p => colS(p).Q, wrong:p => { const r = colS(p); return [[r.E0, 'Не вся энергия переходит в тепло — после удара тела продолжают двигаться'], [(p.m1 + p.m2) * r.u ** 2 / 2, 'Тепло — это разность энергий до и после удара']]; }},
  P:{s:'p', u:'кг·м/с', dim:'mom', d:'импульс системы', uses:['m1','m2','v1'], f:p => colS(p).P, wrong:p => [[p.m1 * p.v1 + p.m2 * p.v2, 'Импульс — вектор: при движении навстречу проекции вычитаются']]},
  E:{s:'E_к', u:'Дж', dim:'E', d:'кинетическая энергия после удара', uses:['m1','m2','v1'], f:p => { const r = colS(p); return p.el ? r.E0 : (p.m1 + p.m2) * r.u ** 2 / 2; }},
 },
 scene(p){
  const r = colS(p), v2s = p.opp ? -p.v2 : p.v2, mx = Math.max(p.v1, Math.abs(v2s), Math.abs(r.w1), Math.abs(r.w2), 1e-9), k = 3.2 / mx, tiny = p.m1 < p.m2 / 15;
  const s1 = tiny ? 0.3 : 0.7 + 0.7 * Math.min(1, p.m1 / Math.max(p.m1, p.m2)), s2 = 0.7 + 0.7 * Math.min(1, p.m2 / Math.max(p.m1, p.m2)), tc = 1.5, X = 6;
  const x1 = X - s1 / 2 - p.v1 * k * tc, x2 = X + s2 / 2 - v2s * k * tc;
  const items = [{t:'ground', x1:Math.min(x1, x2) - 2, x2:X + 8, y:0}];
  items.push(tiny ? {t:'ball', id:'b1', x:x1, y:s2 / 2, r:0.15, label:'m_1'} : {t:'box', id:'b1', x:x1, y:s1 / 2, w:s1, h:s1, label:'m_1'});
  items.push({t:'box', id:'b2', x:x2, y:s2 / 2, w:s2, h:s2, label:'m_2'});
  const motions = [{id:'b1', t:[0, tc], type:'kin', v:[p.v1 * k, 0], a:[0, 0]}, {id:'b2', t:[0, tc], type:'kin', v:[v2s * k, 0], a:[0, 0]},
   {id:'b1', t:[tc, tc + 2], type:'kin', v:[r.w1 * k, 0], a:[0, 0]}, {id:'b2', t:[tc, tc + 2], type:'kin', v:[r.w2 * k, 0], a:[0, 0]}];
  return {title:p.el ? 'Упругий удар' : 'Неупругий удар: тела движутся вместе', items, motions, T:tc + 2,
   vectors:[{on:'b1', off:[0, (tiny ? s2 / 2 : s1 / 2) + 0.5], k:'v', s:'v_1', live:true, len:1.8, d:'Скорость первого тела', px:'v_1', py:'0'},
    {on:'b2', off:[0, s2 / 2 + 0.5], k:'v', s:'v_2', live:true, len:1.8, d:p.opp ? 'Скорость второго тела — навстречу первому' : 'Скорость второго тела', px:p.opp ? '−v_2' : 'v_2', py:'0'}],
   axes:[{at:[Math.min(x1, x2) - 1.2, 2.6], angle:0, len:1.3, x:'x', y:'y', d:'Ось x — по скорости первого тела. Проекции скоростей против оси берутся со знаком «минус».'}],
   notes:['Сравните стрелки скоростей до и после удара', p.el ? 'При упругом ударе сохраняются и импульс, и энергия' : 'После неупругого удара тела движутся как одно целое', p.opp ? 'Тела движутся навстречу — их импульсы частично «гасят» друг друга' : 'Второе тело до удара покоилось или двигалось в ту же сторону']};
 }});

/* ---------- momentum of bodies: p = mv, comparing two bodies, change of momentum ---------- */
const ADJ = /(ого|его|ой|ей|ых|их|ый|ий|ая|яя|ое|ее|ую|юю|ым|им)$/;
const noun5 = g => { const ws = String(g || '').trim().split(/\s+/).filter(w => /^[а-я]+$/.test(w)); const w = ws.filter(w => !ADJ.test(w)).pop() || ws.pop() || ''; return w ? stem(w).slice(0, 5) : ''; };
const REL = [
 [/отношени\S*\s+(?:величин\S*\s+|модул\S*\s+)?импульс\S*\s+(.{2,40}?)\s+к\s+(?:величин\S*\s+|модул\S*\s+)?импульс\S*\s+(.{2,40}?)(?=\s+равн|\s*[,.?=(]|\s+p_|\s+больш|\s*$)/, 'R'],
 [/импульс\S*\s+(.{2,40}?)\s+больше\s+импульс\S*\s+(.{2,40}?)(?=\s+на\s|\s+в\s|\s*[?,.]|\s*$)/, 'cmp'],
 [/отношени\S*\s+скорост\S*\s+(.{2,40}?)\s+к\s+скорост\S*\s+(.{2,40}?)(?=\s+равн|\s*[,.?=(]|\s*$)/, 'rv'],
 [/отношени\S*\s+масс\S*\s+(.{2,40}?)\s+к\s+масс\S*\s+(.{2,40}?)(?=\s+равн|\s*[,.?=(]|\s+m_|\s*$)/, 'rm'],
];
function momS(p, g){
  const k = Object.assign({}, p.k), set = (n, v) => { if (k[n] == null && v != null && Number.isFinite(v)) { k[n] = v; return true; } return false; };
  for (let i = 0; i < 6; i++){
    for (const s of ['A', 'B']){ const m = k['m' + s], v = k['v' + s], q = k['p' + s], E = k['E' + s];
      if (m != null && v != null) set('p' + s, m * v); if (q != null && m) set('v' + s, q / m); if (q != null && v) set('m' + s, q / v);
      if (E != null && m) set('p' + s, Math.sqrt(2 * m * E)); if (E != null && q) { set('v' + s, 2 * E / q); set('m' + s, q * q / (2 * E)); } if (k['p' + s] != null && m) set('E' + s, k['p' + s] ** 2 / (2 * m)); }
    const {pA, pB, mA, mB, vA, vB, R, D, rm, rv} = k;
    if (pA != null && pB != null){ set('R', pA / pB); set('D', pA - pB); }
    if (R != null){ if (pB != null) set('pA', R * pB); if (pA != null) set('pB', pA / R); }
    if (D != null){ if (pB != null) set('pA', pB + D); if (pA != null) set('pB', pA - D); }
    if (mA != null && mB != null) set('rm', mA / mB); if (vA != null && vB != null) set('rv', vA / vB);
    if (rm != null && rv != null) set('R', rm * rv); if (R != null && rm != null) set('rv', R / rm); if (R != null && rv != null) set('rm', R / rv);
    if (rm != null){ if (mB != null) set('mA', rm * mB); if (mA != null) set('mB', mA / rm); }
    if (rv != null){ if (vB != null) set('vA', rv * vB); if (vA != null) set('vB', vA / rv); }
  }
  // change of momentum of one body
  if (p.ch){ const c = p.ch, m = k.mA; let v1 = c.v1, v2 = c.v2;
    if (c.H1 != null) v1 = Math.sqrt(2 * g * c.H1); if (c.H2 != null) v2 = Math.sqrt(2 * g * c.H2);
    if (c.E1 != null && m) v1 = Math.sqrt(2 * c.E1 / m); if (c.E2 != null && m) v2 = Math.sqrt(2 * c.E2 / m);
    if (v2 == null) v2 = c.stop ? 0 : c.rev ? v1 : null;
    if (m != null && v1 != null && v2 != null){ const ang = c.ang != null ? c.ang * D2R : null;
      k.dp = ang != null ? 2 * m * v1 * (c.normal ? Math.cos(ang) : Math.sin(ang)) : m * (c.rev ? v1 + v2 : Math.abs(v2 - v1)); }
    if (c.half && m != null && c.v != null) k.dp = 2 * m * c.v; if (c.quarter && m != null && c.v != null) k.dp = Math.SQRT2 * m * c.v;
  }
  if (p.sys){ const [a, b] = p.sys.ps || [k.pA, k.pB]; if (a != null && b != null) k.ps = p.sys.perp ? Math.hypot(a, b) : p.sys.opp ? Math.abs(a - b) : a + b; }
  return k;
}
def({id:'momentum', name:'Импульс тела',
 seeds:['Танк движется со скоростью 18 км/ч, а грузовик — со скоростью 72 км/ч. Масса танка 36 т. Отношение импульса танка к импульсу грузовика равно 2,25. Чему равна масса грузовика?',
  'Легковой автомобиль и грузовик движутся со скоростями 108 км/ч и 54 км/ч. Во сколько раз импульс грузовика больше импульса легкового автомобиля? На сколько импульс грузовика больше?',
  'Брусок массой 4 кг скользит со скоростью 5 м/с. Каков импульс бруска? Модуль импульса частицы равен 10 кг·м/с, а её кинетическая энергия 25 Дж.',
  'Шарик падает без начальной скорости с высоты 5 м на пол и после отскока поднимается на высоту H/4. Найдите модуль изменения импульса шарика при ударе о пол.',
  'Мяч упруго ударяется о стенку и отскакивает с той же по модулю скоростью. Чему равно изменение импульса мяча? Отношение массы к массе, отношение скоростей, импульс системы двух тел.',
  'Перед столкновением два мяча движутся взаимно перпендикулярно с импульсами 3 кг·м/с и 4 кг·м/с. Чему равен модуль импульса системы мячей?',
  'Тело массой 2 кг имеет кинетическую энергию 400 Дж, затем его кинетическая энергия увеличилась до 900 Дж. На какую величину изменился модуль импульса? Модуль импульса частицы и её кинетическая энергия.'],
 read(Q){
  const lo = Q.lo, p = {k:{}}, given = [], miss = new Set(), qs = Q.qs, k = p.k;
  // two bodies named in a relation phrase
  let ents = null;
  for (const [re, kind] of REL){ const m = lo.match(re); if (m){ const a = noun5(m[1]), b = noun5(m[2]); if (a && b && a !== b){ ents = ents || [a, b]; p.rel = p.rel || kind; } } }
  if (ents){ const pos = e => lo.indexOf(e); p.order = ents.slice().sort((a, b) => pos(a) - pos(b)); }
  const plural = /масс(ами|ы)\s+\d|скорост(ями|и)\s+\d|(два|две|двух)\s+(\S+\s+)?(шар|тел|бруск|автомоб|тележк|шайб|мяч|частиц)/.test(lo);
  const entOf = q => { if (!ents){ if (!plural) return 'A'; return qs.filter(x => x.dim === q.dim).indexOf(q) === 1 ? 'B' : 'A'; } const ix = (q.ctx.match(/[_ ](\d)\)?\s*=?\s*$/) || [])[1]; if (ix === '1' || ix === '2') return ents.indexOf(p.order[+ix - 1]) === 0 ? 'A' : 'B'; const c = q.ctx.slice(-70), ia = c.lastIndexOf(ents[0]), ib = c.lastIndexOf(ents[1]); if (ia < 0 && ib < 0){ const sb = Q.lo.slice(0, q.st), sp = sb.slice(Math.max(sb.lastIndexOf('. '), sb.lastIndexOf('? '), sb.lastIndexOf('! ')) + 1), sa = sp.lastIndexOf(ents[0]), sB = sp.lastIndexOf(ents[1]); if (sa >= 0 || sB >= 0) return sB > sa ? 'B' : 'A'; const ai = q.after.indexOf(ents[0]), bi = q.after.indexOf(ents[1]); return bi >= 0 && (ai < 0 || bi < ai) ? 'B' : 'A'; } return ib > ia ? 'B' : 'A'; };
  const ratio = re => { const q = qs.find(q => !q.dim && !q.used && re.test(q.ctx.slice(-30))); if (q) q.used = true; return q; };
  const rm = ratio(/m_?1\)?\s*\/\s*\(?m_?2\)?\s*=\s*$/), rv = ratio(/v_?1\)?\s*\/\s*\(?v_?2\)?\s*=\s*$/), rp = ratio(/p_?1\)?\s*\/\s*\(?p_?2\)?\s*=\s*$/);
  if (rm){ k.rm = rm.val; given.push({s:'m_1/m_2', v:rm.str, d:'отношение масс'}); } if (rv){ k.rv = rv.val; given.push({s:'v_1/v_2', v:rv.str, d:'отношение скоростей'}); } if (rp){ k.R = rp.val; given.push({s:'p_1/p_2', v:rp.str, d:'отношение импульсов'}); }
  if (rm || rv || rp) p.rel = p.rel || 'R';
  for (const q of qs.filter(q => q.dim === 'm' && !q.used)){ q.used = true; const e = entOf(q); if (k['m' + e] == null){ k['m' + e] = q.si; given.push(gq('m_' + (e === 'A' ? 1 : 2), q, 'масса ' + (e === 'A' ? 'первого' : 'второго') + ' тела')); } }
  const ch = /изменени\S*\s+(модул\S*\s+)?импульс|импульс\S*\s+(мяч|шар|тел|частиц)?\S*\s*измени|изменил\S*.{0,50}импульс/.test(Q.question) || /отскок|отскакив|отража|отлета/.test(lo);
  if (ch){
    const c = p.ch = {rev:/отскок|отскоч|отскакив|отража|отлета|упруго|противоположн|обратн/.test(lo), stop:/останов|прилип|застрял/.test(lo)};
    const vs = qs.filter(q => q.dim === 'vel' && !q.used); vs.forEach(q => q.used = true);
    if (vs[0]){ c.v1 = vs[0].si; c.v = vs[0].si; given.push(gq('v_1', vs[0], 'скорость до')); } if (vs[1]){ c.v2 = vs[1].si; given.push(gq('v_2', vs[1], 'скорость после')); }
    const hs = qs.filter(q => q.dim === 'len' && !q.used && /высот|с высот/.test(q.ctx.slice(-30))); hs.forEach(q => q.used = true);
    if (hs[0]){ c.H1 = hs[0].si; given.push(gq('H', hs[0], 'высота падения')); }
    if (hs[1]){ c.H2 = hs[1].si; given.push(gq('h', hs[1], 'высота подъёма после отскока')); } else { const r = lo.match(/высот\S*\s+h\s*\/\s*(\d+)/i) || lo.match(/высот\S*\s+[hн]\s*\/\s*(\d+)/); if (r && c.H1 != null){ c.H2 = c.H1 / +r[1]; given.push({s:'h', v:'H/' + r[1], d:'высота подъёма после отскока'}); } }
    const Es = qs.filter(q => q.dim === 'E' && !q.used); Es.forEach(q => q.used = true); if (Es[0]){ c.E1 = Es[0].si; given.push(gq('E_1', Es[0], 'кинетическая энергия до')); } if (Es[1]){ c.E2 = Es[1].si; given.push(gq('E_2', Es[1], 'кинетическая энергия после')); c.rev = false; }
    const a = qs.find(q => q.dim === 'ang' && !q.used); if (a){ a.used = true; c.ang = a.si; c.normal = /нормал|перпендикуляр|вертикал/.test(a.ctx + a.after) && !/к стен|к плоскост|к поверхност|к горизонт/.test(a.after); given.push(gq('α', a, c.normal ? 'угол с нормалью' : 'угол с поверхностью')); }
    c.half = /половин\S*\s+(окружност|оборот|период)|пол-?оборот/.test(lo); c.quarter = /четверт/.test(lo);
    if (c.E1 == null && c.H1 == null && c.v1 == null) miss.add('v');
  } else {
    for (const q of qs.filter(q => q.dim === 'vel' && !q.used)){ q.used = true; const e = entOf(q); if (k['v' + e] == null){ k['v' + e] = q.si; given.push(gq('v_' + (e === 'A' ? 1 : 2), q, 'скорость ' + (e === 'A' ? 'первого' : 'второго') + ' тела')); } }
    for (const q of qs.filter(q => q.dim === 'E' && !q.used)){ q.used = true; k.EA = q.si; given.push(gq('E_к', q, 'кинетическая энергия')); }
  }
  const moms = qs.filter(q => q.dim === 'mom' && !q.used);
  if (/перпендикуляр|под прямым углом|навстречу|противоположн|систем/.test(lo) && moms.length >= 2 && !ents){ moms.forEach(q => q.used = true); p.sys = {ps:[moms[0].si, moms[1].si], perp:/перпендикуляр|прямым углом/.test(lo), opp:/навстречу|противоположн/.test(lo)}; given.push(gq('p_1', moms[0], 'импульс первого тела'), gq('p_2', moms[1], 'импульс второго тела')); }
  else for (const q of moms){ q.used = true; if (p.rel === 'cmp' && /на\s*$/.test(q.ctx)){ k.D = q.si; given.push(gq('Δp', q, 'на сколько один импульс больше другого')); } else { const e = entOf(q); if (k['p' + e] == null){ k['p' + e] = q.si; given.push(gq('p_' + (e === 'A' ? 1 : 2), q, 'импульс ' + (e === 'A' ? 'первого' : 'второго') + ' тела')); } } }
  if (!p.sys && /перпендикуляр|под прямым углом|навстречу|противоположн/.test(lo) && /систем/.test(Q.question)){ p.sys = {ps:null, perp:/перпендикуляр|прямым углом/.test(lo), opp:/навстречу|противоположн/.test(lo)}; given.push({s:'', v:p.sys.perp ? 'под прямым углом' : 'навстречу', d:'как направлены скорости'}); }
  if (Q.qs.some(q => q.dim === 'time') && /сил/.test(Q.question)) miss.add('F');
  if (p.rel && k.R == null){ const r = qs.find(q => !q.dim && !q.used && (/равн\S*\s*$|=\s*$/.test(q.ctx.slice(-20)) || /^\s*раз/.test(q.after))); if (r){ r.used = true; k.R = r.val; given.push({s:'p_1/p_2', v:r.str, d:'отношение импульсов'}); } }
  p.ents = ents;
  // which body the question is about
  const qe = s => { if (!ents) return 'A'; const ia = Q.question.lastIndexOf(ents[0]), ib = Q.question.lastIndexOf(ents[1]); return ib > ia ? 'B' : 'A'; };
  p.qe = (() => { if (!ents) return 'A'; const q = Q.qmain || Q.question, ia = q.lastIndexOf(ents[0]), ib = q.lastIndexOf(ents[1]); return ia < 0 && ib < 0 ? qe() : ib > ia ? 'B' : 'A'; })();
  if (!/импульс/.test(lo) && !Q.qs.some(q => q.dim === 'vel' || q.dim === 'mom' || q.dim === 'E')) miss.add('v');
  if (!/импульс|масс|кг|(?<![а-я])г(?![а-я])|(?<![а-я])т(?![а-я])|тонн/.test(lo)) miss.add('mass');
  if (ents && (/во сколько раз|отношени/.test(Q.qmain || Q.question))){ const mm = (Q.qmain || Q.question).match(/(импульс|скорост|масс)\S*\s+(.{2,40}?)\s+(к|больше)\s/); if (mm){ const e1 = noun5(mm[2]); p.flip = !!e1 && e1 === ents[1]; } }
  return {p, given, miss};
 },
 targets:[[/во сколько раз|отношени/, 'ratio'], [/изменени\S*\s+(модул\S*\s+)?импульс|изменил\S*.{0,50}импульс|импульс\S*\s+измени/, 'dp'], [/на сколько/, 'D'], [/импульс\S*\s+систем|суммарн\S*\s+импульс|импульс\S*\s+(двух|системы)/, 'ps'], [/кинетическ/, 'E'], [/масс/, 'm'], [/скорост/, 'v'], [/импульс/, 'p']],
 defT:p => p.ch ? 'dp' : p.sys ? 'ps' : 'p',
 hint:'Импульс — это p = mv. Запишите импульс каждого тела через его массу и скорость и сравните.',
 T:{
  p:{s:'p', u:'кг·м/с', dim:'mom', d:'импульс тела', uses:[], f:(p, g) => momS(p, g)['p' + p.qe], wrong:(p, g) => { const k = momS(p, g), e = p.qe; return [[(k['m' + e] || 0) * (k['v' + e] || 0) * 3.6, 'Скорость нужно перевести в м/с: 1 км/ч = 1/3,6 м/с'], [(k['m' + e] || 0) * (k['v' + e] || 0) ** 2 / 2, 'Это кинетическая энергия; импульс p = mv']]; }},
  m:{s:'m', u:'кг', dim:'m', d:'масса', uses:[], f:(p, g) => momS(p, g)['m' + p.qe], wrong:(p, g) => { const k = momS(p, g), o = p.qe === 'A' ? 'B' : 'A'; return [[k['m' + o] && k.R ? k['m' + o] * k.R : NaN, 'Сравниваются импульсы, а не массы: учтите и скорости тел']]; }},
  v:{s:'v', u:'м/с', dim:'vel', d:'скорость', uses:[], f:(p, g) => momS(p, g)['v' + p.qe]},
  ratio:{s:'p_1/p_2', u:'', dim:null, d:'отношение', uses:[], f:(p, g, Q) => { const k = momS(p, g), q = Q.qmain || Q.question, sp = /скорост/.test(q), ms = /масс/.test(q) && !/импульс/.test(q.replace(/отношени\S*\s+импульс[^,.?]*/, '')); let r = sp ? k.rv : ms ? k.rm : k.R; if (r != null && p.flip) r = 1 / r; return r; }, wrong:(p, g) => { const k = momS(p, g); return [[k.R ? 1 / k.R : NaN, 'Отношение перевёрнуто: проверьте, что в числителе, а что в знаменателе'], [k.rm, 'Импульс зависит и от массы, и от скорости']]; }},
  D:{s:'Δp', u:'кг·м/с', dim:'mom', d:'разность импульсов', uses:[], f:(p, g) => { const k = momS(p, g); return k.D != null ? Math.abs(k.D) : null; }, wrong:(p, g) => { const k = momS(p, g); return [[Math.abs((k.mA || 0) * (k.vA || 0) - (k.mB || 0) * (k.vB || 0)) * 3.6, 'Переведите скорости в м/с']]; }},
  dp:{s:'Δp', u:'кг·м/с', dim:'mom', d:'модуль изменения импульса', uses:['v'], f:(p, g) => momS(p, g).dp, wrong:(p, g) => { const c = p.ch || {}, m = p.k.mA || 0, v1 = c.v1 || 0; return [[m * Math.abs((c.v2 ?? v1) - v1), 'Импульс — вектор: при отскоке скорость меняет направление, и Δp = m(v₁ + v₂)'], [0, 'Модуль скорости не изменился, но направление — да: импульс изменился']]; }},
  ps:{s:'p', u:'кг·м/с', dim:'mom', d:'импульс системы', uses:[], f:(p, g) => momS(p, g).ps, wrong:p => { const [a, b] = p.sys ? p.sys.ps : [0, 0]; return [[a + b, 'Импульсы складываются как векторы, а не как числа']]; }},
  E:{s:'E_к', u:'Дж', dim:'E', d:'кинетическая энергия', uses:[], f:(p, g) => momS(p, g)['E' + p.qe]},
 },
 scene(p, key, g){
  const k = momS(p, g);
  if (p.ch){
    const c = p.ch, rev = c.rev || c.H2 != null, L1 = 1.8, v1 = c.v1 || (c.H1 != null ? Math.sqrt(2 * g * c.H1) : 1), v2 = c.v2 ?? (c.H2 != null ? Math.sqrt(2 * g * c.H2) : rev ? v1 : 0), L2 = L1 * (v2 / (v1 || 1));
    const items = [{t:'ground', x1:-1, x2:6, y:0}, {t:'path', of:'b', grow:true}, {t:'ball', id:'b', x:2, y:6, r:0.35, c:'gold', label:'m'}, TX(8.6, 7.3, 'Δp = p₂ − p₁')];
    const yTop2 = 0.35 + 5.65 * (v2 / v1) ** 2;
    const motions = [{id:'b', t:[0, 1.6], type:'kin', v:[0, 0], a:[0, -2 * 5.65 / 1.6 ** 2]}];
    if (v2 > 0) motions.push({id:'b', t:[1.6, 1.6 + 1.6 * v2 / v1], type:'kin', v:[0, 2 * 5.65 / 1.6 * v2 / v1], a:[0, -2 * 5.65 / 1.6 ** 2]});
    const O = [8.6, 3.2];
    return {title:rev ? 'Изменение импульса при отскоке' : 'Изменение импульса тела', items, motions, T:1.6 + 1.6 * v2 / v1 + 0.3, axes:[],
     vectors:[V0({on:'b', k:'p', s:'p', live:'v', len:1.6, d:'Импульс мяча — направлен как скорость'}),
      V0({at:O, k:'p', s:'p_1', angle:-90, len:L1, d:'Импульс до удара (вниз)', px:'', py:'−mv_1'}), V0({at:O, k:'p', s:'p_2', angle:90, len:L2, d:'Импульс после удара (вверх)', px:'', py:'mv_2'}),
      V0({at:[O[0] + 0.25, O[1] - L1], k:'F', kn:'изменение импульса', s:'Δp', angle:90, len:L1 + L2, d:'Изменение импульса Δp = p₂ − p₁ — направлено вверх, от пола', px:'', py:'m(v_1 + v_2)'})],
     notes:['Импульс — вектор: при отскоке он меняет направление', 'Изменение импульса Δp = p₂ − p₁: посмотрите на треугольник справа', 'Δp направлено туда же, куда сила со стороны пола']};
  }
  if (p.sys){
    const ks = momS(p, g), [a, b] = p.sys.ps || [ks.pA ?? 1, ks.pB ?? 1], mx = Math.max(a, b, 1e-9), A = 2.6 * a / mx, Bv = 2.6 * b / mx, O = [2, 1.5], bAng = p.sys.perp ? 90 : p.sys.opp ? 180 : 0;
    const ex = O[0] + A + Bv * Math.cos(bAng * D2R), ey = O[1] + Bv * Math.sin(bAng * D2R), R = Math.hypot(ex - O[0], ey - O[1]);
    const par = !!p.sys.perp, its = [{t:'dot', x:O[0], y:O[1]}]; if (par) its.push({t:'line', dash:true, pts:[[O[0] + A, O[1]], [ex, ey]]}, {t:'line', dash:true, pts:[[O[0], O[1] + Bv], [ex, ey]]});
    return {title:'Импульс системы тел', items:its, motions:[], T:0, axes:[],
     vectors:[V0({at:O, k:'p', s:'p_1', angle:0, len:A, d:'Импульс первого тела'}), V0({at:par ? O : [O[0] + A, O[1]], k:'p', s:'p_2', angle:bAng, len:Bv, d:'Импульс второго тела'}), V0({at:O, k:'F', kn:'импульс системы', s:'p', angle:Math.atan2(ey - O[1], ex - O[0]) / D2R, len:R, d:'Импульс системы — векторная сумма p = p₁ + p₂'})],
     notes:['Импульс системы равен векторной сумме импульсов тел', p.sys.perp ? 'Векторы перпендикулярны — сумма строится по правилу параллелограмма, модуль — по теореме Пифагора' : p.sys.opp ? 'Векторы противоположны — модули вычитаются' : 'Векторы сонаправлены — модули складываются']};
  }
  const two = !!p.ents, mA = k.mA ?? 1, mB = k.mB ?? 1, vA = k.vA ?? 1, vB = k.vB ?? (two ? 1 : 0), pA = k.pA ?? mA * vA, pB = k.pB ?? mB * vB;
  const mxv = Math.max(vA, vB, 1e-9), mxp = Math.max(pA, pB, 1e-9), sA = 0.8 + 0.8 * Math.cbrt(mA / Math.max(mA, mB)), sB = 0.8 + 0.8 * Math.cbrt(mB / Math.max(mA, mB));
  const items = [{t:'ground', x1:-1, x2:13, y:0}, {t:'box', id:'A', x:1.5, y:sA / 2, w:sA * 1.4, h:sA, c:'blue', label:'m_1'}], motions = [{id:'A', t:[0, 3], type:'kin', v:[3.2 * vA / mxv, 0], a:[0, 0]}];
  const vec = [V0({on:'A', off:[0, sA / 2 + 0.5], k:'v', s:'v_1', angle:0, len:1.6 * vA / mxv, d:'Скорость первого тела'}), V0({on:'A', off:[0, sA / 2 + 1.1], k:'p', s:'p_1', angle:0, len:2.4 * pA / mxp, d:'Импульс первого тела p₁ = m₁v₁ — сонаправлен со скоростью'})];
  if (two){ items.push({t:'ground', x1:-1, x2:13, y:-3.2}, {t:'box', id:'B', x:1.5, y:-3.2 + sB / 2, w:sB * 1.4, h:sB, c:'orange', label:'m_2'}); motions.push({id:'B', t:[0, 3], type:'kin', v:[3.2 * vB / mxv, 0], a:[0, 0]});
   vec.push(V0({on:'B', off:[0, sB / 2 + 0.5], k:'v', s:'v_2', angle:0, len:1.6 * vB / mxv, d:'Скорость второго тела'}), V0({on:'B', off:[0, sB / 2 + 1.1], k:'p', s:'p_2', angle:0, len:2.4 * pB / mxp, d:'Импульс второго тела p₂ = m₂v₂'})); }
  return {title:two ? 'Импульсы двух тел' : 'Импульс тела', items, motions, T:3.2, axes:[], vectors:vec,
   notes:two ? ['Импульс зависит и от массы, и от скорости: p = mv', 'Сравните длины фиолетовых стрелок — это импульсы', 'Скорости в км/ч для отношения переводить не обязательно — они сокращаются'] : ['Импульс p = mv направлен так же, как скорость', 'Единица импульса — кг·м/с']};
 }});

/* ---------- impulse of force: F·Δt = Δp ---------- */
function impS(p, g){
  const k = Object.assign({}, p.k), s = p.dec ? -1 : 1, set = (n, v) => { if (k[n] == null && v != null && Number.isFinite(v)) k[n] = v; };
  for (let i = 0; i < 6; i++){
    if (k.F != null && k.t != null) set('dp', k.F * k.t); if (k.dp != null && k.t) set('F', k.dp / k.t); if (k.dp != null && k.F) set('t', k.dp / k.F);
    if (k.p0 != null && k.p1 != null) set('dp', Math.abs(k.p1 - k.p0)); if (k.p0 != null && k.dp != null) set('p1', k.p0 + s * k.dp); if (k.p1 != null && k.dp != null) set('p0', k.p1 - s * k.dp);
    if (k.m != null && k.v0 != null) set('p0', k.m * k.v0); if (k.m != null && k.v1 != null) set('p1', k.m * k.v1); if (k.m && k.p0 != null) set('v0', k.p0 / k.m); if (k.m && k.p1 != null) set('v1', k.p1 / k.m);
    if (k.m != null && k.dv != null) set('dp', k.m * k.dv); if (k.m && k.dp != null) set('dv', k.dp / k.m); if (k.dv && k.dp != null) set('m', k.dp / k.dv);
    if (p.fall){ if (k.m != null) set('F', k.m * g); if (k.dp != null && k.t) set('m', k.dp / (g * k.t)); }
  }
  if (k.p0 && k.p1 != null) k.ratio = k.p1 / k.p0;
  return k;
}
def({id:'impulse', name:'Импульс силы',
 seeds:['Тело движется по прямой. Под действием постоянной силы 2 Н за 3 с импульс тела увеличился и стал равен 15 кг·м/с. Каков первоначальный импульс тела?',
  'Под действием постоянной силы 5 Н импульс тела уменьшился от 25 кг·м/с до 15 кг·м/с. Сколько секунд потребовалось на это?',
  'Под действием постоянной силы за 10 с импульс тела изменился на 50 кг·м/с. Чему равен модуль силы? Второй закон Ньютона в импульсной форме.',
  'Тело массой 3 кг движется со скоростью 4 м/с. Через какое время под действием силы 6 Н тело остановится? На сколько увеличится импульс тела за 5 с движения?',
  'Шайба после удара клюшкой, длившегося 0,01 с, приобрела скорость 20 м/с. Найдите среднюю силу удара. Время удара, средняя сила, импульс силы F·Δt равен изменению импульса m·Δv.',
  'Тело свободно падает без начальной скорости. Изменение модуля импульса тела за 2 с равно 10 кг·м/с. Чему равна масса тела? Проекция импульса тела изменяется по закону p_x = 2 + 4t. Найдите модуль силы.'],
 read(Q){
  const lo = Q.lo, p = {k:{}}, given = [], miss = new Set(), k = p.k, qs = Q.qs;
  p.dec = /уменьш|тормоз|останов|против движени/.test(lo); p.fall = /свободно пада|падает без начальн/.test(lo);
  const F = take(Q, 'F', null); if (F){ k.F = F.si; given.push(gq('F', F, 'постоянная сила')); }
  const t = take(Q, 'time', null); if (t){ k.t = t.si; given.push(gq('Δt', t, 'время действия силы')); }
  const m = take(Q, 'm', null); if (m){ k.m = m.si; given.push(gq('m', m, 'масса тела')); }
  for (const q of qs.filter(q => q.dim === 'mom' && !q.used)){
    q.used = true; const c = q.ctx.slice(-40), sent = lo.slice(lo.lastIndexOf('.', q.st - 1) + 1, q.st);
    if ((/(на|изменил\S*)\s*$/.test(c) && !/до\s*$/.test(c)) || /изменени\S*[^.]*рав\S*\s*$/.test(sent)){ k.dp = q.si; given.push(gq('Δp', q, 'изменение импульса')); }
    else if (/стал\S*\s*(рав\S*)?\s*$|\sдо\s*$/.test(c)){ k.p1 = q.si; given.push(gq('p', q, 'конечный импульс')); }
    else if (/(\sот|начальн\S*.*равен|был\S*.*равен|имеет импульс)\s*$/.test(c) || (/начальн/.test(c) && k.p0 == null)){ k.p0 = q.si; given.push(gq('p_0', q, 'начальный импульс')); }
    else if (/(до|стал\S*\s*равн\S*|стал\S*)\s*$/.test(c) || k.p0 != null){ k.p1 = q.si; given.push(gq('p', q, 'конечный импульс')); }
    else { k.p0 = q.si; given.push(gq('p_0', q, 'импульс')); }
  }
  const pm = lo.match(/p_?x\s*=\s*(-?\s*\d+(?:[.,]\d+)?)\s*([+-])\s*(\d+(?:[.,]\d+)?)\s*·?\s*t/);
  if (pm){ k.F = parseFloat(pm[3].replace(',', '.')); given.push({s:'p_x(t)', v:pm[0], d:'закон изменения импульса'}); }
  const vs = qs.filter(q => q.dim === 'vel' && !q.used); vs.forEach(q => q.used = true);
  for (const q of vs){ if (/измени|на\s*$/.test(q.ctx.slice(-25))){ k.dv = q.si; given.push(gq('Δv', q, 'изменение скорости')); } else if (k.v0 == null && /(приобр|набрал|разогна\S*\s+до|разгоня\S*\s+до)\S*\s+(\S+\s+){0,2}$/.test(q.ctx.slice(-30))){ k.v0 = 0; k.v1 = q.si; given.push({s:'v_0', v:'0', d:'тело покоилось'}, gq('v', q, 'конечная скорость')); } else if (k.v0 == null){ k.v0 = q.si; given.push(gq('v_0', q, 'начальная скорость')); } else { k.v1 = q.si; given.push(gq('v', q, 'конечная скорость')); } }
  if (/(^|[\s(:])x\s*(\(\s*t\s*\))?\s*=\s*[-+\d.,\s]+t/.test(lo) && !/импульс|сил/.test(lo)) miss.add('eq');
  if (/сдвину|стронуть/.test(lo)){ miss.add('static'); miss.add('static2'); }
  if (/останов/.test(lo)){ k.v1 = 0; k.p1 = 0; p.dec = true; }
  const r = qs.find(q => !q.dim && !q.used && /^\s*раз/.test(q.after)); if (r){ r.used = true; k.ratio = r.val; }
  if (!/импульс|удар|толч|врем|за\s+(\S+\s+)?\d+(?:[.,]\d+)?\s*(с|мс|мин)|через\s+\d|в\s+течени|продолжительн|длительн|\d\s*(с|мс)(?![а-я])|t\s*=|скорост/.test(lo)){ miss.add('imp'); miss.add('imp2'); }
  return {p, given, miss};
 },
 targets:[[/во сколько раз/, 'ratio'], [/первоначальн|начальн\S*\s+импульс|был\S*\s+(равен\s+)?импульс/, 'p0'], [/модул\S*\s+сил|какова\S*\s+сил|равен\S*\s+сил|сил\S*\s*\?|определите\s+модуль\s+этой\s+сил/, 'F'], [/скорост/, 'dv'], [/масс/, 'm'], [/стал\S*\s+(равен\s+)?импульс|станет\S*\s+(модуль\s+)?импульс|чему стал|каким станет/, 'p1'], [/на сколько|на какую величину|изменени\S*\s+(модул\S*\s+)?импульс|модул\S*\s+изменени/, 'dp'], [/врем|сколько секунд|за какое|через какое|потребуется|потребовалось/, 't'], [/сил/, 'F']],
 defT:() => 'dp',
 hint:'Второй закон Ньютона в импульсной форме: F·Δt = Δp = p₂ − p₁. Следите, увеличивается импульс или уменьшается.',
 T:{
  F:{s:'F', u:'Н', dim:'F', d:'сила', uses:[], f:(p, g) => impS(p, g).F, wrong:(p, g) => { const k = impS(p, g); return [[k.dp != null && k.t ? k.dp * k.t : NaN, 'F = Δp / Δt — делить, а не умножать'], [k.p1 && k.t ? k.p1 / k.t : NaN, 'Нужно изменение импульса, а не конечный импульс']]; }},
  t:{s:'Δt', u:'с', dim:'time', d:'время действия силы', uses:[], f:(p, g) => impS(p, g).t, wrong:(p, g) => { const k = impS(p, g); return [[k.p1 && k.F ? k.p1 / k.F : NaN, 'Используйте изменение импульса Δp = p₂ − p₁']]; }},
  dp:{s:'Δp', u:'кг·м/с', dim:'mom', d:'изменение импульса', uses:[], f:(p, g) => impS(p, g).dp, wrong:(p, g) => { const k = impS(p, g); return [[k.F != null && k.t ? k.F / k.t : NaN, 'Δp = F·Δt — умножить, а не делить'], [k.m && k.F != null && k.t ? k.F * k.t / k.m : NaN, 'Это изменение скорости; изменение импульса Δp = F·Δt']]; }},
  p0:{s:'p_0', u:'кг·м/с', dim:'mom', d:'начальный импульс', uses:[], f:(p, g) => impS(p, g).p0, wrong:(p, g) => { const k = impS(p, g); return [[k.p1 != null && k.dp != null ? k.p1 + (p.dec ? -1 : 1) * k.dp : NaN, 'Импульс увеличился — значит, начальный был меньше конечного']]; }},
  p1:{s:'p', u:'кг·м/с', dim:'mom', d:'конечный импульс', uses:[], f:(p, g) => impS(p, g).p1, wrong:(p, g) => { const k = impS(p, g); return [[k.p0 != null && k.dp != null ? k.p0 - (p.dec ? -1 : 1) * k.dp : NaN, 'Проверьте, увеличивается импульс или уменьшается']]; }},
  dv:{s:'Δv', u:'м/с', dim:'vel', d:'изменение скорости', uses:[], f:(p, g) => impS(p, g).dv, wrong:(p, g) => { const k = impS(p, g); return [[k.F != null && k.t ? k.F * k.t : NaN, 'Это изменение импульса; скорость Δv = Δp / m']]; }},
  m:{s:'m', u:'кг', dim:'m', d:'масса', uses:[], f:(p, g) => impS(p, g).m},
  ratio:{s:'p/p_0', u:'', dim:null, d:'во сколько раз изменился импульс', uses:[], f:(p, g) => impS(p, g).ratio},
 },
 scene(p, key, g){
  const k = impS(p, g), dec = p.dec, T1 = 2.6, v0d = k.p0 != null && k.p1 != null && Math.max(k.p0, k.p1) > 0 ? 3.2 * k.p0 / Math.max(k.p0, k.p1) : dec ? 3 : 0.6, v1d = k.p0 != null && k.p1 != null && Math.max(k.p0, k.p1) > 0 ? 3.2 * k.p1 / Math.max(k.p0, k.p1) : dec ? 0 : 3.2, a = (v1d - v0d) / T1;
  return {title:'Импульс силы: F·Δt = Δp', T:T1 + 0.4, axes:[{at:[-0.6, 3.2], angle:0, len:1.3, x:'x', y:'y', d:'Ось x — вдоль движения тела.'}],
   items:[{t:'ground', x1:-1, x2:14, y:0}, {t:'box', id:'b', x:1, y:0.6, w:1.6, h:1.2, c:'blue', label:'m'}, TX(7, 4.3, 'F·Δt = Δp = p − p₀')],
   motions:[{id:'b', t:[0, T1], type:'kin', v:[v0d, 0], a:[a, 0]}],
   vectors:[V0({on:'b', off:[dec ? -0.8 : 0.8, 0], k:'F', s:'F', angle:dec ? 180 : 0, len:1.4, when:[0, T1], d:dec ? 'Постоянная сила — против движения, импульс уменьшается' : 'Постоянная сила — по движению, импульс растёт', px:dec ? '−F' : 'F', py:'0'}),
    V0({on:'b', off:[0, 1.2], k:'p', s:'p', live:'v', len:2.4, d:'Импульс тела p = mv — меняется под действием силы', px:'p', py:'0'})],
   notes:['Сила действует время Δt и меняет импульс тела на F·Δt', dec ? 'Сила направлена против скорости — импульс уменьшается' : 'Сила направлена по скорости — импульс растёт', 'Следите за длиной фиолетовой стрелки — это импульс']};
 }});

/* ---------- recoil, jumps and explosions: momentum is conserved ---------- */
const PROJ = /заряд|дроб|пул[ияюе]|пуля|снаряд|ядр|человек|мальчик|девочк|осколок|осколк|мешоч|кирпич|камен|граната|груз/;
const BASE = /охотник|пушк|ружь|орудие|платформ|лодк|тележк|сан[иоейка]|вагон|ствол|винтовк|пистолет/;
function recS(p, g){
  const {m1, m2, v1, v0, u} = p, c = p.ang != null ? Math.cos(p.ang * D2R) : 1, M = (m1 ?? 0) + (m2 ?? 0);
  const r = {};
  if (p.join){ // a body lands on (or joins) the other: m1·v1x + m2·v0 = (m1 + m2)·u
    if (m1 != null && m2 != null) r.u = (m1 * (v1 ?? 0) * c + m2 * (v0 ?? 0)) / (m1 + m2);
    if (m1 != null && u != null && v1 != null && u) r.m2 = (m1 * (v1 * c - u) + 0) / (u - (v0 ?? 0));
    if (m2 != null && u != null && v1 != null) r.m1 = m2 * (u - (v0 ?? 0)) / (v1 * c - u);
    return r;
  }
  if (p.frag){ // explosion at the top: total M moving horizontally with v0, fragment m1 flies with v1 (vertical or along the line)
    const Mt = p.Mt ?? M; if (Mt && m1 != null && v0 != null && v1 != null){ const m2r = Mt - m1; if (p.vert){ const vx = Mt * v0 / m2r, vy = m1 * v1 / m2r; r.v2 = Math.hypot(vx, vy); } else r.v2 = Math.abs((Mt * v0 - m1 * v1 * (p.back ? -1 : 1)) / m2r); }
    return r;
  }
  const sv = p.back ? -1 : 1;
  if (p.rel){ // projectile speed is given relative to the base: m1(urel − V) = m2·V
    if (m1 != null && m2 != null && v1 != null) r.v2 = m1 * v1 * c / (m1 + m2);
    if (m1 != null && u != null && v1 != null && u) r.m2 = m1 * (v1 * c - u) / u;
    return r;
  }
  if (m1 != null && m2 != null && v1 != null) r.v2 = Math.abs(((m1 + m2) * (v0 ?? 0) - m1 * v1 * c * sv) / m2);
  if (m1 != null && u != null && v1 != null && u) r.m2 = Math.abs(m1 * v1 * c / u);
  if (m2 != null && u != null && v1 != null) r.m1 = Math.abs(m2 * u / (v1 * c));
  if (m1 != null && m2 != null && u != null) r.v1 = Math.abs(m2 * u / (m1 * c));
  return r;
}
def({id:'recoil', name:'Отдача, прыжок, разрыв',
 seeds:['Охотник массой 60 кг, стоящий на гладком льду, стреляет из ружья в горизонтальном направлении. Масса заряда 0,03 кг, скорость дробинок 300 м/с. Какова скорость охотника после выстрела?',
  'С неподвижной лодки массой 60 кг на берег прыгнул мальчик массой 40 кг со скоростью 1,2 м/с. Какую скорость приобрела лодка?',
  'Мальчик массой 50 кг находится на тележке массой 50 кг, движущейся со скоростью 1 м/с. Каким станет модуль скорости тележки, если мальчик прыгнет с неё со скоростью 2 м/с в противоположном направлении?',
  'Из неподвижной пушки массой 250 кг произведён выстрел. Снаряд массой 1,5 кг вылетел горизонтально со скоростью 180 м/с. Какую скорость приобрела пушка? Отдача орудия.',
  'Снаряд разрывается в верхней точке траектории на два осколка. Скорость осколка после разрыва. На тележку сверху опускают мешок с песком. Человек прыгает на сани.'],
 read(Q){
  const lo = Q.lo, p = {}, given = [], miss = new Set(), qs = Q.qs;
  p.join = /прыга\S*\s+на\s|запрыг\S*\s+на\s|вскакива\S*\s+на\s|вскочил\S*\s+на\s|на\s+(сани|тележк|санк|платформ)\S*.*(прыга|опуска|пада)|опускают|падает\s+на\s+тележк|насыпа|прилипа/.test(lo) && !/с\s+(неё|нее|тележк|лодк|санок)/.test(lo);
  p.frag = /разрыва|разорва|осколк/.test(lo); p.rel = /относительно\s+(тележк|пушк|лодк|ствол|санок|платформ)/.test(lo);
  p.back = /противоположн\S*\s+(первоначальн|направлени)|против\s+(движени|направлени)|назад/.test(lo) && !p.frag;
  p.vert = /вертикально/.test(lo) && p.frag;
  const ms = qs.filter(q => q.dim === 'm' && !q.used);
  for (const q of ms){ q.used = true; const c = q.ctx.slice(-50).replace(/(без|кроме)\s+\S+|вместе\s+с\s+\S+/g, ''), ip = Math.max(...[...c.matchAll(new RegExp(PROJ.source, 'g'))].map(m => m.index), -1), ib = Math.max(...[...c.matchAll(new RegExp(BASE.source, 'g'))].map(m => m.index), -1);
   if (p.frag && /снаряд|граната/.test(c.slice(-25))){ p.Mt = q.si; given.push(gq('M', q, 'масса снаряда')); continue; }
   if (ip > ib && p.m1 == null){ p.m1 = q.si; given.push(gq('m_1', q, 'масса ' + (p.frag ? 'осколка' : 'вылетающего тела'))); } else if (p.m2 == null){ p.m2 = q.si; given.push(gq('m_2', q, 'масса ' + (p.join ? 'саней/тележки' : 'второго тела (пушки, лодки, тележки)'))); } else if (p.m1 == null){ p.m1 = q.si; given.push(gq('m_1', q, 'масса вылетающего тела')); } }
  // masses given as a ratio
  const rr = lo.match(/масс\S*,?\s+(?:которых\s+)?относятся\s+как\s+(\d+)\s*:\s*(\d+)/); if (rr && p.frag){ const a = +rr[1], b = +rr[2]; p.Mt = p.Mt ?? (a + b); p.m1 = p.Mt * Math.max(a, b) / (a + b); given.push({s:'m_1 : m_2', v:rr[1] + ' : ' + rr[2], d:'массы осколков'}); }
  if (/двe|две\s+равные|на\s+две\s+равн/.test(lo) && p.frag && p.Mt != null && p.m1 == null) p.m1 = p.Mt / 2;
  const kr = lo.match(/масс\S*\s+(\S+\s+){0,3}в\s+(\d+(?:[.,]\d+)?)\s+раз\S*\s+(меньше|больше)\s+(\S+\s+)?масс/);
  if (kr && (p.m1 == null || p.m2 == null)){ const K = parseFloat(kr[2].replace(',', '.')), small = kr[3] === 'меньше'; if (p.m1 == null && p.m2 == null){ p.m2 = K; p.m1 = 1; if (!small) [p.m1, p.m2] = [K, 1]; } else if (p.m1 == null) p.m1 = small ? p.m2 / K : p.m2 * K; else p.m2 = small ? p.m1 * K : p.m1 / K; given.push({s:'m_1/m_2', v:(small ? '1/' : '') + kr[2], d:'отношение масс'}); }
  const vs = qs.filter(q => q.dim === 'vel' && !q.used);
  for (const q of vs){ q.used = true; const c = q.ctx.slice(-95);
   if (p.v1 == null && !p.join && new RegExp(PROJ.source).test(c.slice(-45)) && !/(движущ|катит|летящ\S*\s+со|перед разрывом)/.test(c.slice(-45))){ p.v1 = q.si; given.push(gq('v_1', q, 'скорость вылетающего тела')); }
   else if (p.frag && /осколок|осколк/.test(c.slice(-50)) && p.v1 == null){ p.v1 = q.si; given.push(gq('v_1', q, 'скорость осколка после разрыва')); }
   else if (/(после|стал\S*|составил\S*|приобрел\S*|откатывается.*приобрета\S*|начинает двигаться)/.test(c) && !/вылет/.test(c.slice(-25))){ p.u = q.si; given.push(gq('u', q, 'скорость после взаимодействия')); }
   else if (/(движущ|катит|движет|едет|по инерции|летящ\S*\s+со|летевш|перед разрывом|снаряда\s+непосредственно)/.test(c) && p.v0 == null && !/(дроб|вылет|прыг)/.test(c.slice(-20))){ p.v0 = q.si; given.push(gq('v_0', q, 'скорость системы до взаимодействия')); }
   else if (p.v1 == null){ p.v1 = q.si; given.push(gq('v_1', q, 'скорость вылетающего тела')); }
   else if (p.v0 == null){ p.v0 = q.si; given.push(gq('v_0', q, 'начальная скорость')); }
   else { p.u = q.si; given.push(gq('u', q, 'скорость')); } }
  const a = qs.find(q => q.dim === 'ang' && !q.used); if (a){ a.used = true; p.ang = a.si; given.push(gq('α', a, 'угол к горизонту')); }
  if (p.m1 == null) miss.add('m1'); if (p.v1 == null && !p.join) miss.add('v1');
  if (Q.qs.some(q => q.dim === 'time') && /сил/.test(Q.question)) miss.add('F');
  given.push({s:'', v:'p = const', d:'импульс системы по горизонтали сохраняется'});
  return {p, given, miss};
 },
 targets:[[/отношени\S*\s+(\(?v|скорост)/, 'rv'], [/масс/, 'm'], [/скорост\S*\s+(осколк|легк|втор|другого)/, 'v2'], [/скорост/, 'v']],
 defT:() => 'v',
 hint:'Импульс системы по горизонтали до взаимодействия равен импульсу после: (m₁ + m₂)v₀ = m₁v₁ + m₂v₂. Учитывайте знаки проекций.',
 T:{
  v:{s:'v', u:'м/с', dim:'vel', d:'скорость после взаимодействия', uses:['m1'], f:(p, g) => { const r = recS(p, g); return p.join ? r.u : r.v2 ?? r.v1; }, wrong:(p, g) => { const c = p.ang != null ? Math.cos(p.ang * D2R) : 1; return [[p.m1 && p.m2 && p.v1 ? p.m1 * p.v1 / p.m2 : NaN, c !== 1 ? 'Сохраняется только горизонтальная проекция импульса: v₁·cos α' : 'Тела двигались до взаимодействия — учтите начальный импульс системы'], [p.m1 && p.m2 && p.v1 ? p.m1 * p.v1 / (p.m1 + p.m2) : NaN, 'После выстрела (прыжка) тела движутся раздельно']]; }},
  v2:{s:'v_2', u:'м/с', dim:'vel', d:'скорость второго тела (осколка)', uses:['m1'], f:(p, g) => recS(p, g).v2},
  rv:{s:'v_1/v_2', u:'', dim:null, d:'отношение скоростей', uses:[], f:p => p.m1 != null && p.m2 != null ? p.m2 / (p.m1 * (p.ang != null ? Math.cos(p.ang * D2R) : 1)) : null},
  m:{s:'m', u:'кг', dim:'m', d:'масса', uses:[], f:(p, g, Q) => { const r = recS(p, g); return /пушк|санок|саней|лодк|тележк|платформ|ствол/.test(Q.question) ? r.m2 : r.m1 ?? r.m2; }},
 },
 scene(p, key, g){
  const r = recS(p, g), m1 = p.m1 ?? 1, m2 = p.m2 ?? 10, s1 = 0.35 + 0.5 * Math.min(1, Math.cbrt(m1 / Math.max(m1, m2))), s2 = 0.9 + 0.6 * Math.cbrt(m2 / Math.max(m1, m2));
  const v1 = p.v1 ?? 1, v2 = p.join ? r.u ?? 0 : r.v2 ?? 0, mx = Math.max(Math.abs(v1), Math.abs(v2), Math.abs(p.v0 ?? 0), 1e-9), K = 3.4 / mx, ang = p.ang ?? 0, c = Math.cos(ang * D2R), sN = Math.sin(ang * D2R);
  const v0 = p.v0 ?? 0, T0 = 1.2, T1 = 2.4;
  if (p.join){
    return {title:'Тело опускается на тележку и движется вместе с ней', T:T0 + T1 + 0.2, axes:[], motions:[{id:'B', t:[0, T0], type:'kin', v:[v0 * K, 0], a:[0, 0]}, {id:'A', t:[0, T0], type:'track', pts:[[v0 * K * T0 - 2.6, 4.2], [v0 * K * T0, s2 + s1 / 2]]}, {id:'B', t:[T0, T0 + T1], type:'kin', v:[v2 * K, 0], a:[0, 0]}, {id:'A', t:[T0, T0 + T1], type:'kin', v:[v2 * K, 0], a:[0, 0]}],
     items:[{t:'ground', x1:-3, x2:16, y:0}, {t:'box', id:'B', x:0, y:s2 / 2, w:s2 * 1.8, h:s2, c:'orange', label:'m_2'}, {t:'box', id:'A', x:v0 * K * T0 - 2.6, y:4.2, w:s1 * 1.3, h:s1, c:'blue', label:'m_1'}],
     vectors:[V0({on:'B', off:[0, s2 / 2 + 1.4], k:'p', s:'p', live:'v', len:2, d:'Импульс тележки (а потом — тележки вместе с телом)'})],
     notes:['Вертикальная скорость падающего тела импульс по горизонтали не меняет', 'После «слипания» масса больше, а горизонтальный импульс тот же — скорость уменьшается', 'Горизонтальный импульс системы сохраняется']};
  }
  const x0 = 4, motions = [{id:'B', t:[0, T0], type:'kin', v:[v0 * K, 0], a:[0, 0]}, {id:'A', t:[0, T0], type:'kin', v:[v0 * K, 0], a:[0, 0]}];
  const dir = p.back ? -1 : 1, v2s = p.frag ? 0 : ((m1 + m2) * v0 - m1 * v1 * c * dir) / m2;
  motions.push({id:'A', t:[T0, T0 + T1], type:'kin', v:[dir * v1 * c * K, p.frag && p.vert ? -v1 * K : v1 * sN * K], a:[0, 0]});
  if (p.frag && p.vert){ const Mt = p.Mt ?? m1 + m2, m2r = Mt - m1; motions.push({id:'B', t:[T0, T0 + T1], type:'kin', v:[Mt * v0 / m2r * K, m1 * v1 / m2r * K], a:[0, 0]}); }
  else motions.push({id:'B', t:[T0, T0 + T1], type:'kin', v:[(p.frag ? r.v2 ?? 0 : v2s) * K, 0], a:[0, 0]});
  const yB = p.frag ? 4 : s2 / 2, yA = p.frag ? 4 : s2 + s1 / 2;
  return {title:p.frag ? 'Разрыв снаряда' : 'Закон сохранения импульса: отдача', T:T0 + T1 + 0.2, axes:[{at:[-1.6, yB + 2.4], angle:0, len:1.3, x:'x', y:'y', d:'Ось x — по горизонтали, по начальному движению.'}],
   items:(p.frag ? [] : [{t:'ground', x1:-5, x2:16, y:0}]).concat([{t:'box', id:'B', x:x0, y:yB, w:s2 * 1.8, h:s2, c:'orange', label:'m_2'}, {t:'ball', id:'A', x:x0 + (p.frag ? 0.6 : 0), y:yA, r:s1 / 2, c:'blue', label:'m_1'}, {t:'spark', a:[x0 + 0.6, yA - 0.2], b:[x0 + 0.6, yA + 0.2], when:[T0 - 0.05, T0 + 0.3]}, {t:'path', of:'A', grow:true}]),
   motions,
   vectors:[V0({on:'A', off:[0, s1 / 2 + 0.6], k:'p', s:'p_1', live:'v', len:1.8 * Math.abs(m1 * v1) / Math.max(Math.abs(m1 * v1), Math.abs(m2 * v2s), Math.abs((m1 + m2) * v0), 1e-9), d:'Импульс вылетевшего тела (осколка, человека)'}),
    V0({on:'B', off:[0, s2 / 2 + 0.7], k:'p', s:'p_2', live:'v', len:1.8 * Math.abs(m2 * v2s || m1 * v1) / Math.max(Math.abs(m1 * v1), Math.abs(m2 * v2s), 1e-9), d:'Импульс второго тела (пушки, лодки, тележки)'})],
   notes:[v0 ? 'До взаимодействия всё двигалось вместе с общей скоростью' : 'До выстрела (прыжка) система покоилась: суммарный импульс равен нулю', 'После — импульсы частей в сумме дают прежний импульс системы', ang ? 'Сохраняется только горизонтальная проекция импульса — вертикальную гасит опора' : 'Чем больше масса, тем меньше скорость отдачи']};
 }});

/* ---------- ballistic pendulum: bullet sticks in a hanging block ---------- */
function balS(p, g){ const r = {}; if (p.m != null && p.M != null){ if (p.v != null){ r.u = p.m * p.v / (p.m + p.M); r.h = r.u ** 2 / (2 * g); } else if (p.h != null){ r.u = Math.sqrt(2 * g * p.h); r.v = r.u * (p.m + p.M) / p.m; } } if (r.h != null && p.L) r.ang = Math.acos(Math.max(-1, 1 - r.h / p.L)) / D2R; return r; }
def({id:'ballistic', name:'Пуля попадает в подвешенный груз',
 seeds:['Пуля массой 10 г, летящая горизонтально со скоростью 500 м/с, попадает в подвешенный на нити деревянный брусок массой 2 кг и застревает в нём. На какую высоту поднимется брусок?',
  'Баллистический маятник: в висящий на нити шар попадает и застревает пуля. Шар отклоняется и поднимается на высоту 5 см. Найдите скорость пули.'],
 read(Q){
  const p = {}, given = [], miss = new Set(), m = take(Q, 'm', /пул|тел|шарик|пластилин/, {strict:true}) || take(Q, 'm', null), M = take(Q, 'm', null), v = take(Q, 'vel', null), L = take(Q, 'len', /нит|длин|подвес/, {strict:true}), h = take(Q, 'len', /высот|подним/, {strict:true});
  if (m){ p.m = m.si; given.push(gq('m', m, 'масса пули')); } else miss.add('m'); if (M){ p.M = M.si; given.push(gq('M', M, 'масса груза')); } else miss.add('m');
  if (v){ p.v = v.si; given.push(gq('v', v, 'скорость пули')); } if (h){ p.h = h.si; given.push(gq('h', h, 'высота подъёма')); } if (L){ p.L = L.si; given.push(gq('l', L, 'длина нити')); }
  if (!v && !h) miss.add('v'); if (!/нит|подвес|вися|маятник/.test(Q.lo)){ miss.add('susp'); miss.add('susp2'); } given.push(gG(Q));
  return {p, given, miss};
 },
 targets:[[/высот/, 'h'], [/угол/, 'ang'], [/скорост\S*\s+(пул|тел|шарик)/, 'v'], [/скорост/, 'u']],
 defT:p => p.v != null ? 'h' : 'v',
 hint:'Сначала — закон сохранения импульса при ударе: mv = (m + M)u. Потом — закон сохранения энергии при подъёме: (m + M)u²/2 = (m + M)gh.',
 T:{
  h:{s:'h', u:'м', dim:'len', d:'высота подъёма', uses:['m', 'v'], f:(p, g) => balS(p, g).h, wrong:(p, g) => [[p.v ** 2 / (2 * g), 'При неупругом ударе часть энергии теряется: сначала найдите скорость после удара по закону сохранения импульса']]},
  v:{s:'v', u:'м/с', dim:'vel', d:'скорость пули', uses:['m', 'v'], f:(p, g) => balS(p, g).v, wrong:(p, g) => [[Math.sqrt(2 * g * (p.h || 0)), 'Это скорость бруска с пулей после удара, а не скорость пули']]},
  u:{s:'u', u:'м/с', dim:'vel', d:'скорость сразу после удара', uses:['m', 'v'], f:(p, g) => balS(p, g).u},
  ang:{s:'α', u:'°', dim:'ang', d:'угол отклонения нити', uses:['m', 'v'], f:(p, g) => balS(p, g).ang},
 },
 scene(p, key, g){
  const L = 6, piv = [5, 8], w = 2 * Math.PI / 2.4, amp = 30;
  return {title:'Баллистический маятник', T:4.4, axes:[],
   items:[{t:'poly', pts:[[3.6, 8], [6.4, 8], [6.4, 8.4], [3.6, 8.4]], hatch:true}, {t:'rope', pts:[piv, 'B']}, {t:'line', pts:[piv, [5, 1.4]], dash:true}, {t:'box', id:'B', x:5, y:2, w:1.3, h:1, c:'orange', label:'M'}, {t:'ball', id:'A', x:-2, y:2, r:0.12, c:'metal', label:'m', when:[0, 1.0]}, {t:'dim', a:[7.6, 2], b:[7.6, 2 + L * (1 - Math.cos(amp * D2R))], label:'h', when:[1.6, 99]}],
   motions:[{id:'A', t:[0, 1], type:'kin', v:[6.35, 0], a:[0, 0]}, {id:'B', t:[1, 4.4], type:'pendsin', pivot:piv, amp, w}],
   vectors:[V0({on:'A', k:'p', s:'p', angle:0, len:1.6, when:[0, 1], d:'Импульс пули до удара mv'}), V0({on:'B', off:[0, 0.9], k:'p', s:'p', live:'v', len:1.6, when:[1, 99], d:'Импульс бруска с пулей сразу после удара — такой же, (m + M)u = mv'})],
   notes:['Удар короткий: импульс системы «пуля + брусок» сохраняется', 'Затем брусок поднимается: кинетическая энергия переходит в потенциальную', 'Механическая энергия при самом ударе не сохраняется — часть уходит в тепло']};
 }});

/* ---------- pendulums ---------- */
const TWO_PI = 2 * Math.PI;
def({id:'pendulum', name:'Математический маятник',
 seeds:['Математический маятник длиной 2,5 м совершает колебания. Найдите период колебаний маятника.',
  'Груз на нити длиной 40 см отклонили от положения равновесия и отпустили. Найдите частоту колебаний маятника.',
  'Сколько колебаний совершит математический маятник длиной 1 м за 1 минуту?',
  'Маятник совершил 20 полных колебаний за 40 с. Найдите длину нити маятника.'],
 read(Q){
  const p = {}, given = [], miss = new Set();
  const l = take(Q, 'len', /длин|нит|подвес|маятник/), per = take(Q, 'time', /период/, {strict:true}), t = take(Q, 'time', null), N = Q.qs.find(q => !q.dim && !q.used && /^\s*(полн\S*\s+)?(колеб|оборот)/.test(q.after));
  if (N) N.used = true;
  if (l){ p.l = l.si; given.push(gq('l', l, 'длина нити')); } else { p.l = null; miss.add('l'); }
  if (per){ p.T0 = per.si; given.push(gq('T', per, 'период')); }
  if (t){ p.t = t.si; given.push(gq('t', t, 'время')); }
  if (N){ p.N = N.val; given.push({s:'N', v:N.str, d:'число колебаний'}); }
  given.push(gG(Q));
  return {p, given, miss};
 },
 targets:[[/циклическ/, 'w'], [/период/, 'T'], [/частот/, 'nu'], [/сколько\s+(полных\s+)?колебан|число\s+(полных\s+)?колебан/, 'N'], [/длин/, 'l']],
 defT:p => p.l == null && (p.T0 || (p.t && p.N)) ? 'l' : 'T',
 hint:'Период математического маятника зависит только от длины нити и g: T = 2π√(l/g).',
 T:{
  T:{s:'T', u:'с', dim:'time', d:'период колебаний', uses:p => p.T0 || (p.t && p.N) ? [] : ['l'], f:(p, g) => p.l != null ? TWO_PI * Math.sqrt(p.l / g) : p.T0 || (p.t && p.N ? p.t / p.N : null), wrong:(p, g) => p.l == null ? [] : [[TWO_PI * Math.sqrt(g / p.l), 'Под корнем l/g, а не g/l'], [Math.sqrt(p.l / g), 'Не забудьте множитель 2π'], [1 / (TWO_PI * Math.sqrt(p.l / g)), 'Вы нашли частоту, а нужен период']]},
  nu:{s:'ν', u:'Гц', dim:'nu', d:'частота колебаний', uses:p => p.T0 || (p.t && p.N) ? [] : ['l'], f:(p, g) => 1 / (p.l != null ? TWO_PI * Math.sqrt(p.l / g) : p.T0 || p.t / p.N), wrong:(p, g) => p.l == null ? [] : [[TWO_PI * Math.sqrt(p.l / g), 'Вы нашли период; частота — обратная величина ν = 1/T'], [Math.sqrt(g / p.l), 'Это циклическая частота ω; ν = ω / 2π']]},
  w:{s:'ω', u:'рад/с', dim:'omega', d:'циклическая частота', uses:['l'], f:(p, g) => p.l != null ? Math.sqrt(g / p.l) : null},
  N:{s:'N', u:'', dim:null, d:'число колебаний', uses:p => p.t ? ['l'] : ['l','t'], f:(p, g) => p.l != null && p.t ? p.t / (TWO_PI * Math.sqrt(p.l / g)) : null},
  l:{s:'l', u:'м', dim:'len', d:'длина нити', uses:[], f:(p, g) => { const T = p.T0 || (p.t && p.N ? p.t / p.N : null); return T ? g * (T / TWO_PI) ** 2 : null; }, wrong:(p, g) => { const T = p.T0 || p.t / p.N; return [[g * T * T / TWO_PI, 'Из T = 2π√(l/g): l = gT²/(4π²) — не забудьте квадрат 2π']]; }},
 },
 scene(){
  const L = 6, a0 = 26 * D2R, bx = 5 + L * Math.sin(a0), by = 8 - L * Math.cos(a0), w = TWO_PI / 2.4;
  return {title:'Математический маятник', T:4.8,
   items:[{t:'poly', pts:[[3.6, 8], [6.4, 8], [6.4, 8.4], [3.6, 8.4]], hatch:true}, {t:'line', pts:[[5, 8], [5, 1.3]], dash:true}, {t:'rope', pts:[[5, 8], 'k'], label:'l'}, {t:'path', of:'k'}, {t:'dot', x:5, y:8}, {t:'ball', id:'k', x:bx, y:by, r:0.35, label:'m'}],
   vectors:[{on:'k', k:'F', s:'mg', angle:-90, len:1.6, d:'Сила тяжести', px:'', py:''}, {on:'k', k:'F', s:'F_н', toward:[5, 8], len:1.5, d:'Сила натяжения нити — вдоль нити к точке подвеса', px:'', py:''}, {on:'k', k:'v', s:'v', live:true, len:1.6, d:'Скорость — по касательной к дуге', px:'', py:''}],
   axes:[], motions:[{id:'k', t:[0, 4.8], type:'pend', pivot:[5, 8], w}],
   notes:['В крайних точках скорость равна нулю, в нижней — максимальна', 'Период не зависит от массы груза', 'Посчитайте: за сколько секунд анимации груз возвращается в исходную точку?']};
 }});
def({id:'spring', name:'Пружинный маятник',
 seeds:['Груз массой 0,4 кг подвешен на пружине жёсткостью 40 Н/м. Найдите период колебаний пружинного маятника.',
  'Пружинный маятник: груз массой 100 г колеблется на пружине жёсткостью 10 Н/м. Найдите частоту колебаний.',
  'Тело на пружине совершает гармонические колебания с амплитудой 5 см. Жёсткость пружины 200 Н/м, масса тела 0,5 кг. Найдите максимальную скорость тела.'],
 read(Q){
  const p = {}, given = [], miss = new Set(), m = take(Q, 'm', null), k = take(Q, 'k', null), A = take(Q, 'len', /амплитуд|отклон|растян|сжал|сжат|оттян/), t = take(Q, 'time', null), N = Q.qs.find(q => !q.dim && !q.used && /^\s*(полн\S*\s+)?колеб/.test(q.after));
  if (m){ p.m = m.si; given.push(gq('m', m, 'масса груза')); } else { p.m = null; miss.add('m'); }
  if (k){ p.k = k.si; given.push(gq('k', k, 'жёсткость пружины')); } else { p.k = null; miss.add('k'); }
  if (A){ p.A = A.si; given.push(gq('A', A, 'амплитуда')); } else miss.add('A');
  if (t){ p.t = t.si; given.push(gq('t', t, 'время')); }
  if (N){ N.used = true; p.N = N.val; given.push({s:'N', v:N.str, d:'число колебаний'}); }
  return {p, given, miss};
 },
 targets:[[/циклическ/, 'w'], [/максимальн\S*\s+скорост/, 'vmax'], [/энерги/, 'E'], [/период/, 'T'], [/частот/, 'nu'], [/сколько\s+(полных\s+)?колебан|число\s+(полных\s+)?колебан/, 'N']],
 defT:() => 'T',
 hint:'Период пружинного маятника: T = 2π√(m/k). Он не зависит от амплитуды.',
 T:{
  T:{s:'T', u:'с', dim:'time', d:'период колебаний', uses:['m','k'], f:p => p.m && p.k ? TWO_PI * Math.sqrt(p.m / p.k) : null, wrong:p => [[TWO_PI * Math.sqrt(p.k / p.m), 'Под корнем m/k, а не k/m'], [Math.sqrt(p.m / p.k), 'Не забудьте множитель 2π'], [1 / (TWO_PI * Math.sqrt(p.m / p.k)), 'Вы нашли частоту, а нужен период']]},
  nu:{s:'ν', u:'Гц', dim:'nu', d:'частота колебаний', uses:['m','k'], f:p => p.m && p.k ? 1 / (TWO_PI * Math.sqrt(p.m / p.k)) : null, wrong:p => [[TWO_PI * Math.sqrt(p.m / p.k), 'Вы нашли период; частота ν = 1/T'], [Math.sqrt(p.k / p.m), 'Это циклическая частота ω; ν = ω / 2π']]},
  w:{s:'ω', u:'рад/с', dim:'omega', d:'циклическая частота', uses:['m','k'], f:p => p.m && p.k ? Math.sqrt(p.k / p.m) : null},
  vmax:{s:'v_max', u:'м/с', dim:'vel', d:'максимальная скорость', uses:['m','k','A'], f:p => p.A && p.m && p.k ? p.A * Math.sqrt(p.k / p.m) : null, wrong:p => [[p.A * p.k / p.m, 'ω = √(k/m) — не забудьте корень']]},
  E:{s:'E', u:'Дж', dim:'E', d:'полная энергия колебаний', uses:['k','A'], f:p => p.k && p.A ? p.k * p.A * p.A / 2 : null, wrong:p => [[p.k * p.A * p.A, 'Энергия пружины kA²/2 — не потеряйте двойку'], [p.k * p.A / 2, 'Амплитуда входит в формулу в квадрате']]},
  N:{s:'N', u:'', dim:null, d:'число колебаний', uses:['m','k'], f:p => p.t && p.m && p.k ? p.t / (TWO_PI * Math.sqrt(p.m / p.k)) : null},
 },
 scene(){
  const w = TWO_PI / 2.4;
  return {title:'Пружинный маятник', T:4.8,
   items:[{t:'ground', x1:0.4, x2:12, y:0}, {t:'poly', pts:[[0, 0], [0.4, 0], [0.4, 2.6], [0, 2.6]], hatch:true}, {t:'line', pts:[[6.6, -0.3], [6.6, 2.4]], dash:true, label:'x = 0'}, {t:'spring', a:[0.4, 0.65], b:'b:left', n:10, label:'k'}, {t:'box', id:'b', x:6.6, y:0.65, w:1.4, h:1.3, label:'m'}],
   vectors:[{on:'b', off:[0, 0.9], k:'F', s:'F_упр', live:'a', len:1.7, d:'Сила упругости — всегда к положению равновесия', px:'−kx', py:'0'}, {on:'b', off:[0, 1.5], k:'v', s:'v', live:true, len:1.7, d:'Скорость груза', px:'v_x', py:'0'}],
   axes:[{at:[9.4, 2.4], angle:0, len:1.3, x:'x', y:'y', d:'Ось x — вдоль пружины, начало — в положении равновесия.'}],
   motions:[{id:'b', t:[0, 4.8], type:'osc', A:[2, 0], w}],
   notes:['Сила упругости направлена к положению равновесия и тем больше, чем дальше груз', 'Скорость максимальна в положении равновесия, а в крайних точках равна нулю', 'Период не зависит от амплитуды']};
 }});

/* ---------- charge in a magnetic field ---------- */
const PART = [[/протон/, 1.6e-19, 1.67e-27, 'протон'], [/электрон/, -1.6e-19, 9.1e-31, 'электрон'], [/альфа|α-частиц|ядр\S* гели/, 3.2e-19, 6.64e-27, 'α-частица'], [/нейтрон/, 0, 1.67e-27, 'нейтрон']];
def({id:'magnetic', name:'Частица в магнитном поле',
 seeds:['Протон влетает в однородное магнитное поле с индукцией 0,1 Тл перпендикулярно линиям индукции со скоростью 10^6 м/с. Найдите радиус окружности, по которой он движется.',
  'Электрон движется в однородном магнитном поле по окружности. Индукция поля 2 мТл. Найдите период обращения электрона.',
  'Заряженная частица влетает в магнитное поле перпендикулярно вектору магнитной индукции. Сила Лоренца, радиус траектории.'],
 read(Q){
  const lo = Q.lo, p = {}, given = [], miss = new Set(), B = take(Q, 'B', null), v = take(Q, 'vel', null), q = take(Q, 'q', null), m = take(Q, 'm', null), pt = PART.find(x => x[0].test(lo));
  if (B){ p.B = B.si; given.push(gq('B', B, 'индукция поля')); } else { p.B = 0.1; miss.add('B'); given.push(gx('B', '0,1 Тл')); }
  if (v){ p.v = Math.abs(v.si); given.push(gq('v', v, 'скорость, v ⊥ B')); } else { p.v = 1e6; miss.add('v'); given.push(gx('v', '10⁶ м/с')); }
  if (q){ p.q = q.si; given.push(gq('q', q, 'заряд частицы')); } else if (pt && pt[1]){ p.q = pt[1]; given.push({s:'q', v:nf(pt[1]) + ' Кл', d:'заряд: ' + pt[3] + ' (табличное значение)'}); } else { p.q = 1.6e-19; miss.add('q'); given.push(gx('q', '1,6·10⁻¹⁹ Кл')); }
  if (m){ p.m = m.si; given.push(gq('m', m, 'масса частицы')); } else if (pt){ p.m = pt[2]; given.push({s:'m', v:nf(pt[2]) + ' кг', d:'масса: ' + pt[3] + ' (табличное значение)'}); } else { p.m = 1.67e-27; miss.add('m'); given.push(gx('m', '1,67·10⁻²⁷ кг')); }
  p.out = /к нам|на нас|из плоскости|к наблюдател/.test(lo);
  return {p, given, miss};
 },
 targets:[[/радиус/, 'R'], [/период/, 'T'], [/частот/, 'nu'], [/ускорени/, 'a'], [/сил/, 'F']],
 defT:() => 'R',
 hint:'Сила Лоренца qvB сообщает частице центростремительное ускорение v²/R.',
 T:{
  R:{s:'R', u:'м', dim:'len', d:'радиус окружности', uses:['B','v','q','m'], f:p => p.m * p.v / (Math.abs(p.q) * p.B), wrong:p => [[Math.abs(p.q) * p.B / (p.m * p.v), 'Формула перевёрнута: R = mv/(qB)'], [p.m * p.v * p.B / Math.abs(p.q), 'Индукция B стоит в знаменателе']]},
  T:{s:'T', u:'с', dim:'time', d:'период обращения', uses:['B','q','m'], f:p => TWO_PI * p.m / (Math.abs(p.q) * p.B), wrong:p => [[p.m / (Math.abs(p.q) * p.B), 'Не забудьте 2π: T = 2πR / v']]},
  nu:{s:'ν', u:'Гц', dim:'nu', d:'частота обращения', uses:['B','q','m'], f:p => Math.abs(p.q) * p.B / (TWO_PI * p.m)},
  F:{s:'F_Л', u:'Н', dim:'F', d:'сила Лоренца', uses:['B','v','q'], f:p => Math.abs(p.q) * p.v * p.B},
  a:{s:'a', u:'м/с²', dim:'acc', d:'ускорение частицы', uses:['B','v','q','m'], f:p => Math.abs(p.q) * p.v * p.B / p.m},
 },
 scene(p){
  const neg = p.q < 0, cw = neg !== p.out, y0 = cw ? 3 : -3;
  return {title:'Заряженная частица в магнитном поле', T:4,
   items:[{t:'field', kind:'B', box:[-4.6, -4.3, 4.6, 4.3], dir:p.out ? 'out' : 'in'}, {t:'path', of:'p'}, {t:'line', pts:[[0, 0], 'p'], dash:true, label:'R'}, {t:'dot', x:0, y:0, label:'O'}, {t:'charge', id:'p', x:0, y:y0, sign:neg ? '-' : '+', label:'q'}],
   vectors:[{on:'p', k:'v', s:'v', live:true, len:1.7, d:'Скорость — по касательной к окружности', px:'', py:''}, {on:'p', k:'F', s:'F_Л', live:'a', len:1.4, d:'Сила Лоренца — перпендикулярна скорости, к центру окружности', px:'', py:''}],
   axes:[], motions:[{id:'p', t:[0, 4], type:'circle', c:[0, 0], w:cw ? -1.5708 : 1.5708}],
   notes:['Сила Лоренца всё время перпендикулярна скорости', 'Модуль скорости не меняется — меняется только направление', (p.out ? '⊙ — линии индукции направлены к нам' : '⊗ — линии индукции направлены от нас') + '; направление силы — по правилу левой руки']};
 }});

/* ---------- Coulomb law ---------- */
def({id:'coulomb', name:'Закон Кулона',
 seeds:['Два точечных заряда 2 нКл и 4 нКл находятся на расстоянии 3 см друг от друга. Найдите силу их взаимодействия.',
  'С какой силой взаимодействуют два точечных заряда 1 мкКл и -2 мкКл, находящиеся в вакууме на расстоянии 10 см?',
  'Два одинаковых заряженных шарика отталкиваются. Закон Кулона, точечные заряды в керосине, диэлектрическая проницаемость.'],
 read(Q){
  const lo = Q.lo, p = {}, given = [], miss = new Set(), a = take(Q, 'q', null), b = take(Q, 'q', null), r = take(Q, 'len', /расстоян|друг от друга|находят/), e = dimless(Q, /проницаем|ε/);
  const sg = q => q && (/отрицат/.test(q.ctx.slice(-30)) || /-\s*$/.test(q.ctx)) ? -Math.abs(q.si) : q ? q.si : null;
  p.contact = /соприкосн|коснул|соединили\s+(\S+\s+)?проволок/.test(lo);
  p.q1 = sg(a); p.q2 = sg(b);
  if (p.q1 == null){ p.q1 = 1e-9; miss.add('q'); given.push(gx('q_1', '1 нКл')); } else given.push(gq('q_1', a, 'первый заряд'));
  if (p.q2 == null){ if (a){ p.q2 = p.q1; given.push({s:'q_2', v:a.str, d:'заряды одинаковые'}); } else { p.q2 = 1e-9; miss.add('q'); given.push(gx('q_2', '1 нКл')); } } else given.push(gq('q_2', b, 'второй заряд'));
  if (r){ p.r = r.si; given.push(gq('r', r, 'расстояние между зарядами')); } else { p.r = 0.1; miss.add('r'); given.push(gx('r', '10 см')); }
  const Fq = take(Q, 'F', null); if (Fq){ p.F = Fq.si; given.push(gq('F', Fq, 'сила взаимодействия')); if (!r) miss.delete('r'); }
  if (p.contact){ given.push({s:'q′', v:'(q₁ + q₂)/2', d:'после соприкосновения заряд делится поровну'}); if (/во сколько раз/.test(Q.question)) miss.delete('r'); }
  p.eps = e ? e.val : /в воде/.test(lo) ? 81 : /керосин/.test(lo) ? 2 : /масл/.test(lo) ? 2.5 : 1;
  given.push({s:'ε', v:nf(p.eps), d:p.eps === 1 ? 'вакуум (воздух)' : 'диэлектрическая проницаемость'}, {s:'k', v:'9·10⁹ Н·м²/Кл²', d:'коэффициент в законе Кулона'});
  return {p, given, miss};
 },
 targets:[[/во сколько раз/, 'ratio'], [/(на каком|каково|найдите|определите|чему равно)\s+(\S+\s+){0,2}расстояни/, 'r'], [/сил/, 'F']],
 defT:() => 'F',
 hint:'Закон Кулона: F = k|q_1||q_2| / (εr²). Переведите все величины в СИ.',
 T:{ratio:{s:'F₁/F₂', u:'', dim:null, d:'отношение сил', uses:[], f:p => { if (!p.contact) return null; const c = (p.q1 + p.q2) / 2, x = Math.abs(p.q1 * p.q2) / (c * c); return Math.max(x, 1 / x); }},
  r:{s:'r', u:'м', dim:'len', d:'расстояние между зарядами', uses:['q'], f:p => p.F != null ? Math.sqrt(9e9 * Math.abs(p.q1 * p.q2) / (p.eps * p.F)) : null},
  F:{s:'F', u:'Н', dim:'F', d:'сила взаимодействия', uses:['q','r'], f:p => { if (p.contact){ const c = (p.q1 + p.q2) / 2; return p.F != null ? p.F * c * c / Math.abs(p.q1 * p.q2) : 9e9 * c * c / (p.eps * p.r * p.r); } return 9e9 * Math.abs(p.q1 * p.q2) / (p.eps * p.r * p.r); }, wrong:p => [[9e9 * Math.abs(p.q1 * p.q2) / (p.eps * p.r), 'Расстояние в законе Кулона стоит в квадрате'], [9e9 * Math.abs(p.q1 * p.q2) / (p.r * p.r), 'Не забудьте диэлектрическую проницаемость среды'], [Math.abs(p.q1 * p.q2) / (p.eps * p.r * p.r), 'Не забудьте коэффициент k = 9·10⁹ Н·м²/Кл²']]}},
 scene(p){
  const att = p.q1 * p.q2 < 0, s1 = p.q1 < 0 ? '-' : '+', s2 = p.q2 < 0 ? '-' : '+';
  return {title:att ? 'Разноимённые заряды притягиваются' : 'Одноимённые заряды отталкиваются', T:0, motions:[], axes:[],
   items:[{t:'charge', id:'a', x:-3, y:0, sign:s1, label:'q_1'}, {t:'charge', id:'b', x:3, y:0, sign:s2, label:'q_2'}, {t:'dim', a:[-3, 0], b:[3, 0], off:-1.3, label:'r'}].concat(p.eps !== 1 ? [{t:'text', x:0, y:2.4, s:'среда: ε = ' + nf(p.eps)}] : []),
   vectors:[{on:'a', off:[att ? 0.4 : -0.4, 0], k:'F', s:'F_1', angle:att ? 0 : 180, len:1.8, d:'Сила, действующая на первый заряд', px:att ? 'F' : '−F', py:'0'}, {on:'b', off:[att ? -0.4 : 0.4, 0], k:'F', s:'F_2', angle:att ? 180 : 0, len:1.8, d:'Сила, действующая на второй заряд', px:att ? '−F' : 'F', py:'0'}],
   notes:['Силы равны по модулю и противоположны — третий закон Ньютона', att ? 'Заряды разных знаков притягиваются' : 'Заряды одного знака отталкиваются', 'Силы направлены вдоль прямой, соединяющей заряды']};
 }});

/* ---------- DC circuit ---------- */
function cirS(p){
  const Rx = p.par ? 1 / p.R.reduce((s, r) => s + 1 / r, 0) : p.R.reduce((s, r) => s + r, 0);
  const I = p.Ig ?? (p.E != null ? p.E / (Rx + p.r) : p.U / Rx), Ux = I * Rx;
  const Ui = p.R.map(r => p.par ? Ux : I * r), Ii = p.R.map((r, i) => p.par ? Ux / r : I);
  return {Rx, I, Ux, Ui, Ii, Pi:p.R.map((r, i) => Ui[i] * Ii[i]), P:I * Ux};
}
def({id:'circuit', name:'Электрическая цепь',
 seeds:['Источник тока с ЭДС 12 В и внутренним сопротивлением 1 Ом подключён к резистору сопротивлением 5 Ом. Найдите силу тока в цепи.',
  'Резисторы сопротивлениями 2 Ом и 3 Ом соединены последовательно и подключены к источнику с ЭДС 6 В. Что покажет вольтметр, подключённый к первому резистору?',
  'Два резистора 4 Ом и 6 Ом соединены параллельно и подключены к источнику тока. Найдите напряжение на зажимах источника и мощность.',
  'Амперметр, вольтметр, электрическая цепь, внутреннее сопротивление батарейки, закон Ома для полной цепи, сила тока.'],
 read(Q){
  const lo = Q.lo, p = {R:[]}, given = [], miss = new Set();
  const E = take(Q, 'U', /эдс|ε|источник|батаре|аккумулятор/, {strict:true}), U = E ? null : take(Q, 'U', null), r = take(Q, 'R', /внутрен/, {strict:true});
  if (E){ p.E = E.si; given.push(gq('ε', E, 'ЭДС источника')); } else if (U){ p.E = null; p.U = U.si; given.push(gq('U', U, 'напряжение на участке')); } else { p.E = 12; miss.add('E'); given.push(gx('ε', '12 В')); }
  p.r = r ? r.si : 0; if (r) given.push(gq('r', r, 'внутреннее сопротивление'));
  let ref = null;
  for (const q of Q.qs.filter(q => q.dim === 'R' && !q.used)){
    q.used = true;
    const j = p.R.findIndex(x => Math.abs(x - q.si) < 1e-9);
    if (q.st >= Q.qStart && j >= 0){ ref = j; continue; }
    p.R.push(q.si); if (q.st >= Q.qStart) ref = p.R.length - 1;
    given.push(gq('R_' + p.R.length, q, ''));
  }
  if (p.R.length === 1){ for (const mm of Q.s.matchAll(/(?<![\w.,])(\d+(?:[.,]\d+)?)\s*R(?![\w_])/g)){ const v = parseFloat(mm[1].replace(',', '.')) * p.R[0]; p.R.push(v); given.push({s:'R_' + p.R.length, v:mm[0] + ' = ' + nf(v) + ' Ом', d:''}); } }
  if (!p.R.length){ p.R = [5]; miss.add('R'); given.push(gx('R', '5 Ом')); }
  p.R = p.R.slice(0, 4);
  const ord = Q.question.match(/(перв|втор|трет|четверт)\S*\s+(резистор|сопротивлен|лампоч)/);
  if (ref == null && ord) ref = ['перв', 'втор', 'трет', 'четверт'].indexOf(ord[1]);
  if (ref == null && p.R.length > 1 && /больш\S*\s+(номинал|сопротивлен)/.test(Q.question)) ref = p.R.indexOf(Math.max(...p.R)); if (ref == null && p.R.length > 1 && /меньш\S*\s+(номинал|сопротивлен)/.test(Q.question)) ref = p.R.indexOf(Math.min(...p.R));
  const Ig = take(Q, 'I', null); if (Ig){ p.Ig = Ig.si; given.push(gq('I', Ig, 'сила тока')); if (!E && !U){ miss.delete('E'); const gi = given.findIndex(g => g.s === 'ε' && g.x); if (gi >= 0) given.splice(gi, 1); p.E = null; } }
  p.ref = ref != null && ref < p.R.length ? ref : (p.R.length === 1 ? 0 : null);
  p.par = /параллельн/.test(lo) && p.R.length > 1;
  p.ext = /зажим|клемм|полюс|внешн/.test(Q.question);
  given.push({s:'', v:p.R.length > 1 ? (p.par ? 'параллельно' : 'последовательно') : 'один резистор', d:'соединение'});
  return {p, given, miss};
 },
 targets:[[/эдс|электродвижущ/, 'E'], [/мощност/, 'P'], [/напряжени|вольтметр/, 'U'], [/сил\S*\s+тока|ток|амперметр/, 'I'], [/сопротивлени\S*\s+(цеп|участк)|общ\S*\s+сопротивлени|эквивалент/, 'Rx']],
 defT:() => 'I',
 hint:'Сначала найдите общее сопротивление внешней цепи, затем ток по закону Ома для полной цепи: I = ε/(R + r).',
 T:{
  I:{s:'I', u:'А', dim:'I', d:'сила тока', uses:['R'], f:p => { const r = cirS(p); return p.par && p.ref != null && /резистор|через/.test(p._q || '') ? r.Ii[p.ref] : r.I; }, wrong:p => { const r = cirS(p); return [[p.E != null ? p.E / r.Rx : NaN, 'Не забудьте внутреннее сопротивление источника: I = ε/(R + r)'], [p.par && p.E != null ? p.E / (p.R.reduce((s, x) => s + x, 0) + p.r) : NaN, 'При параллельном соединении 1/R = 1/R_1 + 1/R_2']]; }},
  U:{s:'U', u:'В', dim:'U', d:'напряжение', uses:['R'], f:p => { const r = cirS(p); return p.ext || p.ref == null ? r.Ux : r.Ui[p.ref]; }, wrong:p => { const r = cirS(p); return [[p.E ?? NaN, 'Напряжение на внешней цепи меньше ЭДС — часть его падает внутри источника'], [r.Ux, 'Вольтметр показывает напряжение только на своём резисторе']]; }},
  P:{s:'P', u:'Вт', dim:'P', d:'мощность', uses:['R'], f:p => { const r = cirS(p); return p.ref != null && p.R.length > 1 ? r.Pi[p.ref] : r.P; }, wrong:p => { const r = cirS(p); return [[(p.E ?? 0) * r.I, 'Это полная мощность источника; нужна мощность на внешнем участке']]; }},
  E:{s:'ε', u:'В', dim:'U', d:'ЭДС источника', uses:[], f:p => p.Ig != null ? p.Ig * (cirS(p).Rx + p.r) : null, wrong:p => [[p.Ig * cirS(p).Rx, 'Не забудьте внутреннее сопротивление: ε = I(R + r)']]},
  Rx:{s:'R', u:'Ом', dim:'R', d:'сопротивление внешней цепи', uses:['R'], f:p => cirS(p).Rx, wrong:p => [[p.R.reduce((s, x) => s + x, 0), 'При параллельном соединении складываются обратные величины 1/R'], [p.R.reduce((s, x) => s + x, 0) + p.r, 'Внутреннее сопротивление не входит во внешнюю цепь']]},
 },
 scene(p, key){
  const n = p.R.length, items = [], dots = [], src = p.E != null ? 'ε' + (p.r ? ', r' : '') : 'U';
  items.push({t:'el', kind:'bat', a:[0, 1.5], b:[0, 3.5], label:src}, {t:'line', pts:[[0, 3.5], [0, 5]]}, {t:'line', pts:[[0, 1.5], [0, 0]]});
  let volt = null;
  if (!p.par){
    const W = Math.max(8, 3.2 * n + 2), xs = p.R.map((_, i) => W * (i + 1) / (n + 1));
    let x = 0; xs.forEach((cx, i) => { items.push({t:'line', pts:[[x, 5], [cx - 1.1, 5]]}, {t:'el', kind:'R', a:[cx - 1.1, 5], b:[cx + 1.1, 5], label:'R_' + (i + 1)}); x = cx + 1.1; });
    items.push({t:'line', pts:[[x, 5], [W, 5], [W, 0], [0, 0]]});
    if (key === 'U' && !p.ext && p.ref != null){ const cx = xs[p.ref]; volt = [[cx - 1.5, 5], [cx + 1.5, 5]]; items.push({t:'line', pts:[[cx - 1.5, 5], [cx - 1.5, 6.4], [cx - 0.6, 6.4]]}, {t:'el', kind:'V', a:[cx - 0.6, 6.4], b:[cx + 0.6, 6.4]}, {t:'line', pts:[[cx + 0.6, 6.4], [cx + 1.5, 6.4], [cx + 1.5, 5]]}); dots.push([cx - 1.5, 5], [cx + 1.5, 5]); }
    else if (key === 'U'){ items.push({t:'line', pts:[[0, 5], [0, 6.4], [W / 2 - 0.6, 6.4]]}, {t:'el', kind:'V', a:[W / 2 - 0.6, 6.4], b:[W / 2 + 0.6, 6.4]}, {t:'line', pts:[[W / 2 + 0.6, 6.4], [W + 0.0001, 6.4], [W, 5]]}); dots.push([0, 5], [W, 5]); }
    if (key === 'I') items.push({t:'line', pts:[[W, 3.6], [W, 3.2]]}, {t:'el', kind:'A', a:[W, 3.4], b:[W, 1.6]});
  } else {
    const ys = p.R.map((_, i) => n === 1 ? 2.5 : 4.2 - 3.4 * i / (n - 1));
    items.push({t:'line', pts:[[0, 5], [4, 5], [4, ys[n - 1]]]}, {t:'line', pts:[[0, 0], [10, 0], [10, ys[0]]]});
    ys.forEach((y, i) => { items.push({t:'line', pts:[[4, y], [5.8, y]]}, {t:'el', kind:'R', a:[5.8, y], b:[8.2, y], label:'R_' + (i + 1)}, {t:'line', pts:[[8.2, y], [10, y]]}); dots.push([4, y], [10, y]); });
    items.push({t:'line', pts:[[4, ys[0]], [4, 5]]}, {t:'line', pts:[[10, ys[n - 1]], [10, ys[0]]]});
    if (key === 'U'){ items.push({t:'line', pts:[[4, 5], [4, 6.4], [6.4, 6.4]]}, {t:'el', kind:'V', a:[6.4, 6.4], b:[7.6, 6.4]}, {t:'line', pts:[[7.6, 6.4], [10, 6.4], [10, ys[0]]]}); }
  }
  dots.forEach(([x, y]) => items.push({t:'dot', x, y}));
  return {title:p.par ? 'Параллельное соединение' : n > 1 ? 'Последовательное соединение' : 'Закон Ома для полной цепи', items, T:0, motions:[], axes:[],
   vectors:[{at:[0.5, 5], k:'I', s:'I', angle:0, len:1, d:'Ток во внешней цепи — от «+» источника к «−»', px:'', py:''}],
   notes:[p.par ? 'Напряжение на параллельных ветвях одинаково, токи складываются' : 'При последовательном соединении через все резисторы идёт один и тот же ток', p.r ? 'Внутреннее сопротивление r — внутри источника, его тоже проходит ток' : 'Внутреннее сопротивление не указано — источник идеальный', 'Длинная пластина источника — «+»']};
 }});

/* ---------- thin lens ---------- */
function lenS(p){ const F = p.div ? -Math.abs(p.F) : Math.abs(p.F), f = Math.abs(p.d - F) < 1e-12 ? Infinity : 1 / (1 / F - 1 / p.d); return {F, f, G:Math.abs(f) / p.d, H:p.h != null ? Math.abs(f) / p.d * p.h : null, D:1 / F}; }
def({id:'lens', name:'Тонкая линза',
 seeds:['Предмет находится на расстоянии 30 см от собирающей линзы с фокусным расстоянием 20 см. На каком расстоянии от линзы получится изображение?',
  'Оптическая сила линзы 5 дптр. Предмет высотой 2 см расположен на расстоянии 40 см от линзы. Найдите высоту изображения.',
  'Рассеивающая линза даёт мнимое уменьшенное изображение предмета. Найдите увеличение линзы.'],
 read(Q){
  const lo = Q.lo, p = {}, given = [], miss = new Set();
  const F = take(Q, 'len', /фокус/, {strict:true}), D = take(Q, 'D', null), h = take(Q, 'len', /высот|размер|рост/, {strict:true}), d = take(Q, 'len', /предмет|расстоян|находит|располож|удален|помещ/, {strict:false});
  p.div = /рассеива/.test(lo);
  if (F){ p.F = Math.abs(F.si); given.push(gq('F', F, 'фокусное расстояние')); } else if (D){ p.F = 1 / Math.abs(D.si); p.div = p.div || D.si < 0; given.push(gq('D', D, 'оптическая сила')); } else { p.F = 0.2; miss.add('Ff'); given.push(gx('F', '20 см')); }
  if (d){ p.d = d.si; given.push(gq('d', d, 'расстояние от предмета до линзы')); } else { p.d = 0.3; miss.add('d'); given.push(gx('d', '30 см')); }
  if (h){ p.h = h.si; given.push(gq('h', h, 'высота предмета')); } else { p.h = null; miss.add('h'); }
  given.push({s:'', v:p.div ? 'рассеивающая' : 'собирающая', d:'линза'});
  return {p, given, miss};
 },
 targets:[[/увеличени/, 'G'], [/(высот|размер)\S*\s+изображени|изображени\S*.*(высот|размер)/, 'H'], [/оптическ\S*\s+сил/, 'D'], [/расстоян|где (получится|находится)|изображени/, 'f']],
 defT:() => 'f',
 hint:'Формула тонкой линзы: 1/F = 1/d + 1/f, увеличение Γ = f/d. Для рассеивающей линзы F берётся со знаком «минус».',
 T:{
  f:{s:'f', u:'м', dim:'len', d:'расстояние от линзы до изображения', uses:['Ff','d'], f:p => Math.abs(lenS(p).f), wrong:p => { const F = lenS(p).F; return [[Math.abs(1 / (1 / F + 1 / p.d)), 'В формуле тонкой линзы: 1/f = 1/F − 1/d'], [Math.abs(p.d - Math.abs(F)), 'Используйте формулу тонкой линзы, а не разность расстояний']]; }},
  G:{s:'Γ', u:'', dim:null, d:'увеличение', uses:['Ff','d'], f:p => lenS(p).G, wrong:p => [[1 / lenS(p).G, 'Увеличение Γ = f/d: расстояние до изображения — в числителе']]},
  H:{s:'H', u:'м', dim:'len', d:'высота изображения', uses:['Ff','d','h'], f:p => lenS(p).H, wrong:p => [[p.h / lenS(p).G, 'H = Γ·h, где Γ = f/d']]},
  D:{s:'D', u:'дптр', dim:'D', d:'оптическая сила', uses:['Ff'], f:p => Math.abs(1 / p.F), wrong:p => [[Math.abs(1 / (p.F * 100)), 'Фокусное расстояние нужно взять в метрах']]},
 },
 scene(p){
  const r = lenS(p), shown = Number.isFinite(r.f) && Math.abs(r.f) <= 5 * p.d, aF = Math.abs(r.F);
  const left = Math.max(p.d, aF, shown && r.f < 0 ? -r.f : 0), right = Math.max(aF, shown && r.f > 0 ? r.f : 0), s = 13 / (left + right);
  const F = r.F * s, d = p.d * s, f = shown ? r.f * s : null, ho = shown ? Math.min(1.6, 4.2 * p.d / Math.abs(r.f)) : 1.6, H = shown ? -r.f / p.d * ho : null, fin = shown;
  const xr = Math.max(fin && f > 0 ? f + 2 : 0, Math.abs(F) + 2, 6), items = [{t:'line', pts:[[-d - 1.5, 0], [xr, 0]], dash:true}, {t:'lens', x:0, y:0, h:Math.max(5, Math.abs(H || 0) * 1.25 + 1, ho * 2.6), kind:p.div ? 'div' : 'conv', F:Math.abs(F)}, {t:'arr', a:[-d, 0], b:[-d, ho], label:'h'}];
  const P = [-d, ho];
  if (!p.div){
    const k1 = xr / F;
    items.push({t:'ray', pts:[P, [0, ho], [xr, ho - ho * k1]]});
    items.push({t:'ray', pts:[P, [0, 0], [xr, -ho / d * xr]]});
    if (fin && f < 0){ items.push({t:'ray', pts:[[0, ho], [f, H]], dash:true}, {t:'ray', pts:[[0, 0], [f, H]], dash:true}); }
  } else {
    const Fx = -Math.abs(F), slope = ho / Math.abs(F);
    items.push({t:'ray', pts:[P, [0, ho], [xr, ho + slope * xr]]}, {t:'ray', pts:[[0, ho], [Fx, 0]], dash:true});
    items.push({t:'ray', pts:[P, [0, 0], [xr, -ho / d * xr]]});
  }
  if (fin) items.push({t:'arr', a:[f, 0], b:[f, H], label:'H', dash:f < 0});
  return {title:p.div ? 'Рассеивающая линза' : 'Собирающая линза', items, vectors:[], axes:[], motions:[], T:0,
   notes:[p.div ? 'Луч, параллельный оси, после рассеивающей линзы идёт так, будто вышел из фокуса (пунктир)' : 'Луч, параллельный главной оптической оси, после линзы проходит через фокус', 'Луч через оптический центр линзы не преломляется', fin ? (f > 0 ? 'Изображение — там, где пересекаются сами лучи' : 'Лучи расходятся: изображение там, где пересекаются их продолжения (пунктир)') : Number.isFinite(r.f) ? 'Изображение получается очень далеко — за краем рисунка' : 'Предмет в фокусе: лучи после линзы параллельны, изображения нет']};
 }});

/* ---------- «how will it change if X is increased N times»: proportional laws ---------- */
const NUMW = {'два':2, 'двое':2, 'вдвое':2, 'три':3, 'втрое':3, 'четыре':4, 'вчетверо':4, 'пять':5, 'впятеро':5, 'десять':10, 'вдесятеро':10};
const LAWS = [
 {id:'nuS', q:/частот/, c:/пружин|жестк/, s:'ν', u:'Гц', dim:'nu', f:'ν = (1/2π)·√(k/m)', ex:{m:-0.5, k:0.5}},
 {id:'TS', q:/период/, c:/пружин|жестк/, s:'T', u:'с', dim:'time', f:'T = 2π·√(m/k)', ex:{m:0.5, k:-0.5}},
 {id:'nuP', q:/частот/, c:/маятник|нит/, s:'ν', u:'Гц', dim:'nu', f:'ν = (1/2π)·√(g/l)', ex:{l:-0.5, g:0.5, m:0}},
 {id:'TP', q:/период/, c:/маятник|нит/, s:'T', u:'с', dim:'time', f:'T = 2π·√(l/g)', ex:{l:0.5, g:-0.5, m:0}},
 {id:'FC', q:/сил/, c:/заряд|кулон/, s:'F', u:'Н', dim:'F', f:'F = k·|q₁|·|q₂|/r²', ex:{q1:1, q2:1, r:-2}},
 {id:'FT', q:/сил\S*\s+трени/, c:/трени/, s:'F_тр', u:'Н', dim:'F', f:'F_тр = μ·m·g', ex:{mu:1, m:1}},
 {id:'EE', q:/энерги/, c:/пружин|деформац/, s:'E_p', u:'Дж', dim:'E', f:'E_p = k·x²/2', ex:{k:1, x:2}},
 {id:'FH', q:/сил/, c:/пружин|удлин|растян/, s:'F', u:'Н', dim:'F', f:'F = k·x', ex:{k:1, x:1}},
 {id:'EK', q:/энерги/, c:/кинетическ/, s:'E_к', u:'Дж', dim:'E', f:'E_к = m·v²/2', ex:{m:1, v:2}},
 {id:'FA', q:/сил/, c:/проводник|ампер/, s:'F_A', u:'Н', dim:'F', f:'F = B·I·L', ex:{B:1, I:1, L:1}},
 {id:'FL', q:/сил|ускорени/, c:/лоренц|магнитн\S*\s+пол|частиц|протон|электрон/, s:'F_Л', u:'Н', dim:'F', f:'F = q·v·B', ex:{q:1, v:1, B:1, E:0.5}},
 {id:'QJ', q:/теплот|мощност|энерги/, c:/ток|нагрев|сопротивлен|спирал/, s:'Q', u:'Дж', dim:'E', f:'Q = I²·R·t', ex:{I:2, R:1, t:1}},
 {id:'FN', q:/сил/, c:/ускорени/, s:'F', u:'Н', dim:'F', f:'F = m·a', ex:{m:1, a:1}},
];
const VARN = [['qq', /(кажд\S*|оба|обоих)\s+(из\s+)?(\S+\s+){0,2}заряд|заряд\S*\s+(кажд|обоих|обоих)|оба\s+заряда/], ['q1', /заряд\S*\s+(одного|первого)|(один|одного)\s+из\s+(заряд|тел)|заряд\S*\s+одного\s+из/], ['q2', /заряд\S*\s+(другого|второго)|друг\S*\s+(заряд|из)|другой/], ['q1', /заряд/],
 ['mu', /коэффициент/], ['k', /жестк/], ['m', /масс|гир[яиюе]|груз[аеуо]?(\s|$)/], ['l', /длин\S*\s+(нит|маятник|математич)/], ['L', /длин/], ['g', /ускорени\S*\s+свободн|на\s+лун/], ['r', /расстояни/], ['x', /деформаци|растяжени|удлинени|сжати|растян/],
 ['E', /кинетическ\S*\s+энерги/], ['v', /скорост/], ['I', /сил\S*\s+тока|ток[ауе]?(\s|$)/], ['R', /сопротивлени/], ['t', /врем/], ['B', /индукци/], ['a', /ускорени/]];
const VDIM = {m:'m', k:'k', l:'len', L:'len', r:'len', x:'len', v:'vel', I:'I', R:'R', t:'time', B:'B', E:'E', q1:'q', q2:'q', a:'acc'};
const VNAME = {m:'масса', k:'жёсткость', l:'длина нити', L:'длина проводника', r:'расстояние', x:'деформация', v:'скорость', I:'сила тока', R:'сопротивление', t:'время', B:'индукция', E:'энергия', q1:'заряд q₁', q2:'заряд q₂', mu:'коэффициент трения', g:'ускорение g', a:'ускорение'};
function factorIn(cl){
  let m = cl.match(/(увелич|возрос|возраст|повыс|больш)\S*.{0,45}?\s+в\s+(\d+(?:[.,]\d+)?)\s*раз/) || cl.match(/в\s+(\d+(?:[.,]\d+)?)\s*раз\S*\s+(больше|выше|длиннее)/);
  if (m) return +(m[2] && /\d/.test(m[2]) ? m[2] : m[1]).replace(',', '.');
  m = cl.match(/(уменьш|сниз|пониз|меньш|сократ)\S*.{0,45}?\s+в\s+(\d+(?:[.,]\d+)?)\s*раз/) || cl.match(/в\s+(\d+(?:[.,]\d+)?)\s*раз\S*\s+(меньше|ниже|короче)/);
  if (m) return 1 / +(m[2] && /\d/.test(m[2]) ? m[2] : m[1]).replace(',', '.');
  m = cl.match(/(вдвое|втрое|вчетверо|впятеро|вдесятеро|в\s+(два|три|четыре|пять|десять)\s+раз\S*)/); if (m){ const n = NUMW[m[2] || m[1]]; return /уменьш|меньш|сниз|медленн|короче/.test(cl) ? 1 / n : n; }
  if (/во\s+столько\s+же\s+раз/.test(cl)) return 'same';
  return null;
}
function scS(p){
  if (!p.law) return {};
  const L = p.law, F = p.fac, prod = Object.keys(L.ex).reduce((s, v) => s * (F[v] != null ? F[v] ** L.ex[v] : 1), 1), r = {R:prod};
  if (p.base != null){ r.val = p.base * prod; r.diff = r.val - p.base; }
  if (p.inv){ const e = L.ex[p.inv]; if (e){ const others = Object.keys(L.ex).filter(v => v !== p.inv).reduce((s, v) => s * (F[v] != null ? F[v] ** L.ex[v] : 1), 1); const x = (p.fT / others) ** (1 / e); r.x = x; if (p.vbase != null) r.vval = p.vbase * x; } }
  return r;
}
def({id:'scaling', name:'Как изменится величина',
 seeds:['Расстояние между двумя точечными зарядами уменьшили в 3 раза, каждый из зарядов увеличили в 3 раза. Во сколько раз увеличился модуль сил взаимодействия?',
  'Период колебаний пружинного маятника 1 с. Каким будет период, если массу груза увеличить в 2 раза, а жёсткость пружины вдвое уменьшить?',
  'Во сколько раз увеличится сила Ампера, если длину проводника увеличить в 2 раза, а силу тока уменьшить в 4 раза? Во сколько раз увеличится количество теплоты, если силу тока и время увеличить вдвое?',
  'Чему будет равна сила трения скольжения после уменьшения массы тела в 2 раза? Какой должна быть жёсткость пружины, чтобы частота колебаний увеличилась в 2 раза?'],
 read(Q){
  const lo = Q.lo, p = {fac:{}}, given = [], miss = new Set(), qm = Q.qmain || Q.question;
  p.law = LAWS.find(L => L.q.test(qm) && L.c.test(lo)) || LAWS.find(L => L.q.test(Q.question) && L.c.test(lo)) || null;
  if (/соприкосн|коснул/.test(lo)) miss.add('contact');
  if (!p.law){ miss.add('law'); miss.add('law2'); return {p, given, miss}; }
  const cls = lo.replace(/\(ответ[^)]*\)|ответ\S*\s+(дайте|запишите|выразите|приведите)[^.]*\./g, '').split(/,(?!\d)|;|\.\s|\s+а\s+|\s+при\s+этом\s+|\s+и\s+(?=(?:[а-я]+\s+){0,1}(?:увелич|уменьш))/).map(c => c.replace(/между\s+(\S+\s+){0,4}?(заряд|тел|шарик|ними)\S*/g, ' '));
  let last = null;
  const parts = []; for (const cl0 of cls){ const cl = cl0.replace(/(эт\S+|тог\S*\s+же|данн\S+)\s+(же\s+)?(груз|тел|шарик|маятник|брус)\S*|при\s+неизменн\S*\s+\S+|не\s+изменя\S*\s+(\S+\s+){0,2}\S+|осталось\s+прежн\S*/g, ' '); const sp = cl.split(/\s+и\s+/); if (sp.length > 1 && sp.every(x => factorIn(x) != null)) parts.push(...sp); else parts.push(cl); }
  for (const cl of parts){
    const f = factorIn(cl); if (f == null) continue;
    const fv = f === 'same' ? last : f; if (fv == null) continue; last = fv;
    const fi = cl.search(/увелич|уменьш|возрос|возраст|повыс|сниз|пониз|сократ|вдвое|втрое|вчетверо|впятеро|в\s+\d+(?:[.,]\d+)?\s*раз|больш|меньш/), lastBefore = re => { let best = -1; for (const m of cl.matchAll(new RegExp(re.source, 'g'))) if (m.index < fi) best = m.index; return best; };
    const qb = lastBefore(p.law.q), vb2 = Math.max(-1, ...VARN.filter(([v]) => v !== 'a' && (p.law.ex[v] != null || (v === 'qq' && p.law.ex.q1 != null) || (v === 'L' && p.law.ex.l != null) || (v === 'l' && p.law.ex.L != null))).map(([v, re]) => lastBefore(re)));
    const aw = (cl.slice(fi).match(/^\S+\s+((?:\S+\s+){0,2}\S*)/) || [])[1] || '', awv = /^(увелич|уменьш|возрос|повыс|сниз|пониз|сократ)/.test(cl.slice(fi)) && VARN.some(([v, re]) => v !== 'a' && (p.law.ex[v] != null || (v === 'qq' && p.law.ex.q1 != null) || (v === 'L' && p.law.ex.l != null) || (v === 'l' && p.law.ex.L != null)) && re.test(aw));
    if (!awv && qb >= 0 && qb > vb2){ p.fT = fv; continue; }
    const clv = awv ? aw : vb2 >= 0 ? cl.slice(0, fi) : cl;
    const seen = new Set();
    for (const [v, re] of VARN){ if (seen.has(v) || !re.test(clv)) continue; if (v === 'qq'){ p.fac.q1 = (p.fac.q1 ?? 1) * fv; p.fac.q2 = (p.fac.q2 ?? 1) * fv; seen.add('q1'); seen.add('q2'); continue; } if (v === 'q1' && (seen.has('q1') || seen.has('q2'))) continue; if (v === 'q2') seen.add('q1'); if (p.law.ex[v] == null && !(v === 'L' && p.law.ex.l != null) && !(v === 'l' && p.law.ex.L != null)) continue; const vv = v === 'L' && p.law.ex.l != null ? 'l' : v === 'l' && p.law.ex.L != null ? 'L' : v; if (seen.has(vv)) continue; p.fac[vv] = (p.fac[vv] ?? 1) * fv; seen.add(v); seen.add(vv); }
  }
  // two absolute values of the same variable: «массой 4 кг … массой 1 кг», «40 см … 10 см»
  for (const v of Object.keys(p.law.ex)){ if (p.fac[v] != null || !VDIM[v]) continue; const qs = Q.qs.filter(q => q.dim === VDIM[v] && (v !== 'x' || /удлин|растян|деформ|сжат/.test(q.ctx.slice(-40))) && (v !== 'r' && v !== 'l' || !/удлин|растян/.test(q.ctx.slice(-30)))); if (qs.length === 2 && qs[0].si){ const c2 = qs[1].ctx.slice(-40), v2 = /ещ[её]\s+на\s*$/.test(c2) ? qs[0].si + qs[1].si : /уменьш\S*\s+(\S+\s+){0,3}на\s*$/.test(c2) ? qs[0].si - qs[1].si : /увелич\S*\s+(\S+\s+){0,3}на\s*$/.test(c2) ? qs[0].si + qs[1].si : qs[1].si; p.fac[v] = v2 / qs[0].si; qs.forEach(q => q.used = true); given.push({s:VNAME[v], v:qs[0].str + ' → ' + qs[1].str, d:'было → стало'}); } }
  const base = Q.qs.find(q => q.dim === p.law.dim && !q.used && q.st < (Q.qStart || 1e9)) || Q.qs.find(q => q.dim === p.law.dim && !q.used);
  if (base){ base.used = true; p.base = base.si; given.push(gq(p.law.s, base, 'исходное значение')); }
  // inverse: which variable must change so that the target changes fT times
  const ask = VARN.find(([v, re]) => p.law.ex[v] != null && re.test(qm.split(/,?\s+чтобы\s/)[0]));
  if (p.fT != null && ask && /чтобы|нужно|надо|должн/.test(qm + Q.question)){ p.inv = ask[0]; const vb = Q.qs.find(q => q.dim === VDIM[p.inv] && !q.used); if (vb){ vb.used = true; p.vbase = vb.si; given.push(gq(VNAME[p.inv], vb, 'исходное значение')); } }
  Object.entries(p.fac).forEach(([v, f]) => { if (!given.some(g => g.s === VNAME[v])) given.push({s:VNAME[v] || v, v:(f >= 1 ? '×' + nf(f) : '÷' + nf(1 / f)), d:'как изменили'}); });
  if (p.fT != null) given.push({s:p.law.s, v:(p.fT >= 1 ? '×' + nf(p.fT) : '÷' + nf(1 / p.fT)), d:'как должна измениться искомая величина'});
  given.push({s:'', v:p.law.f, d:'закон, от которого всё зависит'});
  if (!Object.keys(p.fac).length && p.inv == null) miss.add('law');
  p.strong = !miss.has('contact') && !!(Object.keys(p.fac).length || p.inv) && (/во сколько раз|(как\S*|чему)\s+(\S+\s+){0,2}(будет|стан\S*|стал\S*|окажет)|на сколько|должн|надо|нужно|определите\s+(величину|модуль)|отношени|конечн/.test(Q.question + ' ' + lo) || (p.base != null && p.law.q.test(qm)));
  return {p, given, miss};
 },
 targets:[[/во сколько раз|отношени/, 'ratio'], [/на сколько|изменени/, 'diff'], [/.*/, 'val']],
 defT:() => 'val',
 hint:'Запишите формулу закона и подставьте, во сколько раз изменилась каждая величина. Постоянные множители сократятся.',
 T:{
  val:{s:'X', u:'', dim:null, d:'новое значение', uses:['law'], dynamic:p => p.inv ? {s:VNAME[p.inv] || 'x', u:'', dim:VDIM[p.inv] || null} : p.law ? {s:p.law.s, u:p.law.u, dim:p.law.dim} : {}, f:(p, g, Q) => { const r = scS(p); if (p.inv) return r.vval ?? r.x; return r.val ?? r.R; }},
  ratio:{s:'n', u:'', dim:null, d:'во сколько раз', uses:['law'], f:(p, g, Q) => { const r = scS(p); let x = p.inv ? r.x : r.R; if (x == null) return null; const qm = Q.qmain || Q.question; if (x < 1 && !/отношени/.test(qm)) x = 1 / x; if (/отношени/.test(qm) && /_2\)?\s*\/\s*\(?\S*_1|2\s*\/\s*1/.test(qm)) {} return x; }, wrong:p => { const r = scS(p); return [[r.R ? 1 / r.R : NaN, 'Проверьте, где величина стоит в формуле: в числителе или в знаменателе'], [Object.values(p.fac).reduce((s, f) => s * f, 1), 'Не забудьте степени: например, r² или √m']]; }},
  diff:{s:'Δ', u:'', dim:null, d:'на сколько изменится', uses:['law'], dynamic:p => p.law ? {s:'Δ' + p.law.s, u:p.law.u, dim:p.law.dim} : {}, f:p => { const d = scS(p).diff; return d == null ? null : Math.abs(d); }},
 },
 scene(p){
  if (!p.law) return {title:'Закон пропорциональности', items:[], vectors:[], motions:[], axes:[], T:0, notes:[]};
  const L = p.law, r = scS(p), vars = Object.keys(L.ex).filter(v => L.ex[v] && (p.fac[v] != null || p.inv === v)), items = [], H = 2.2, W = 1.1, gap = 2.8;
  const fac = v => p.inv === v ? r.x ?? 1 : p.fac[v] ?? 1, bar = (x, h0, h1, c, lab, flab) => { items.push({t:'level', x, y:0, w:W, h:H, h2:Math.min(6.5, Math.max(0.15, H * h1)), span:[0.6, 2.2], c}, {t:'level', x:x - W - 0.1, y:0, w:W, h:H * h0, c:'grey'}, TX(x - 0.05, -0.6, lab), TX(x - 0.05, Math.min(6.5, Math.max(0.15, H * h1)) + 0.5, flab, [2.2, 99])); };
  vars.forEach((v, i) => { const f = fac(v); bar(i * gap + 1.2, 1, f, 'blue', VNAME[v] || v, (f >= 1 ? '×' : '÷') + nf(f >= 1 ? f : 1 / f)); });
  const tx = vars.length * gap + 2.2, R = p.inv ? p.fT ?? 1 : r.R ?? 1;
  bar(tx, 1, R, 'violet', L.s, (R >= 1 ? '×' : '÷') + nf(R >= 1 ? R : 1 / R));
  items.push({t:'ground', x1:-0.6, x2:tx + 1.6, y:0}, TX(tx / 2 + 0.4, 8, L.f), TX(-0.2, 6.6, 'серый — было, цветной — стало'));
  return {title:'Как изменится ' + L.s, items, vectors:[], motions:[], axes:[], T:2.6,
   notes:['Каждый столбик показывает, во сколько раз изменилась величина', 'Итог справа — произведение изменений в тех степенях, в каких величины входят в формулу ' + L.f, 'Постоянные множители (2π, k, g) при делении «стало/было» сокращаются']};
 }});

/* ---------- mechanical energy: kinetic, potential, conservation ---------- */
function enS(p, g){
  const k = Object.assign({}, p.k), set = (n, v) => { if (k[n] == null && v != null && Number.isFinite(v) && !(n !== 'dEp' && v < -1e-9)) k[n] = v; }, s = p.dir === 'down' ? -1 : 1;
  if (p.dir === 'down' && k.vt == null && k.v0 != null && k.vb != null && k.v0 !== k.vb) k.vt = k.v0;
  for (let i = 0; i < 8; i++){
    if (k.m != null){ if (k.vb != null) set('Eb', k.m * k.vb ** 2 / 2); if (k.vt != null) set('Et', k.m * k.vt ** 2 / 2); if (k.Eb != null) set('vb', Math.sqrt(2 * k.Eb / k.m)); if (k.Et != null) set('vt', Math.sqrt(2 * k.Et / k.m)); if (k.H != null) set('Ep', k.m * g * k.H); }
    if (k.Eb != null && k.vb) set('m', 2 * k.Eb / k.vb ** 2); if (k.Et != null && k.vt) set('m', 2 * k.Et / k.vt ** 2);
    const loss = k.loss ?? (k.lossPct != null && p.dir === 'up' && k.Eb != null ? k.lossPct * k.Eb : k.lossPct != null && k.m != null && k.H != null ? k.lossPct * (k.m * g * k.H + (k.Et ?? 0)) : k.lossPct != null ? null : 0);
    if (loss != null && k.m != null){ if (k.Et != null && k.H != null) set('Eb', k.Et + k.m * g * k.H + s * loss); if (k.Eb != null && k.H != null) set('Et', k.Eb - k.m * g * k.H - s * loss); if (k.Eb != null && k.Et != null) set('H', (k.Eb - k.Et - s * loss) / (k.m * g)); }
    if (!loss && k.m == null){ if (k.vt != null && k.H != null) set('vb', Math.sqrt(k.vt ** 2 + 2 * g * k.H)); if (k.vb != null && k.H != null) set('vt', Math.sqrt(Math.max(0, k.vb ** 2 - 2 * g * k.H))); if (k.vb != null && k.vt != null) set('H', (k.vb ** 2 - k.vt ** 2) / (2 * g)); }
    if (k.Eb != null && k.H != null && !loss && k.Et != null) set('m', (k.Eb - k.Et) / (g * k.H));
    if (k.Ep != null && k.H != null) set('m', k.Ep / (g * k.H)); if (k.Ep != null && k.m != null) set('H', k.Ep / (k.m * g));
    if (k.kk != null && k.x != null) set('Es', k.kk * k.x ** 2 / 2); if (k.Es != null && k.x) set('kk', 2 * k.Es / k.x ** 2); if (k.Es != null && k.kk) set('x', Math.sqrt(2 * k.Es / k.kk)); if (k.F != null && k.kk) set('x', k.F / k.kk);
    if (k.m != null && k.v0 != null && k.v1 != null) set('dEp', k.m * (k.v0 ** 2 - k.v1 ** 2) / 2);
    if (p.spring){ if (k.m != null && k.H != null && k.Es == null && k.x == null) set('Es', k.m * g * k.H); if (k.Es != null && k.Eb == null && k.m == null) set('Eb', k.Es); }
  }
  return k;
}
def({id:'energy', name:'Механическая энергия',
 seeds:['Мальчик столкнул санки с вершины горки. Сразу после толчка санки имели скорость 5 м/с. Высота горки 10 м. Трение пренебрежимо мало. Какова скорость санок у подножия горки?',
  'Камень массой 1 кг брошен вертикально вверх. В начальный момент его энергия равна 200 Дж. На какую максимальную высоту поднимется камень? Кинетическая энергия тела в момент броска.',
  'Какова кинетическая энергия автомобиля массой 1000 кг, движущегося со скоростью 36 км/ч? Шарик падает с высоты 20 м, потеря энергии за счёт сопротивления воздуха составила 4 Дж.',
  'Какова энергия упругой деформации сжатой на 10 см пружины, если её жёсткость 5000 Н/м? Потенциальная энергия тела в верхней точке траектории.'],
 read(Q){
  const lo = Q.lo, p = {k:{}}, given = [], miss = new Set(), k = p.k, qs = Q.qs, qm = Q.qmain || Q.question;
  p.dir = /(с вершины|с высоты|с\s+(некоторой|какой-то|определенной)\s+высот|отпуска|отпустил|пада|соскальз|скатыва|покатил|под уклон|уронил|упал)/.test(lo) && !/вверх\S*\s+по|брошен\S*\s+(вертикально\s+)?вверх|подброш/.test(lo) ? 'down' : 'up';
  p.spring = /пружин|деформац|жестк/.test(lo);
  const m = take(Q, 'm', null); if (m){ k.m = m.si; given.push(gq('m', m, 'масса тела')); }
  const kk = take(Q, 'k', null); if (kk){ k.kk = kk.si; given.push(gq('k', kk, 'жёсткость пружины')); }
  const F = take(Q, 'F', null); if (F){ k.F = F.si; given.push(gq('F', F, 'сила')); }
  const bot = /подножи|основани|у земли|о землю|перед ударом|перед паден|при падении|у конца|внизу|нижн|на землю|горизонтальн\S*\s+участ|в момент броска|сразу после (броска|удара)|тотчас после/, top = /вершин|верхн|сразу после толчка|макс/;
  for (const q of qs.filter(q => q.dim === 'vel' && !q.used)){ q.used = true; const c = q.ctx.slice(-70) + ' ' + q.after.slice(0, 20);
   if (/до\s*$/.test(q.ctx) && k.v0 != null){ k.v1 = q.si; given.push(gq('v', q, 'скорость потом')); continue; }
   const isTop = top.test(c) && !bot.test(c.slice(-30)), isBot = bot.test(c);
   const start = !isTop && !isBot;
   if (isTop || (start && p.dir === 'down')){ k.vt = q.si; given.push(gq('v_в', q, 'скорость наверху')); } else { k.vb = q.si; given.push(gq('v_н', q, 'скорость внизу')); }
   if (k.v0 == null) k.v0 = q.si; }
  for (const q of qs.filter(q => q.dim === 'len' && !q.used)){ q.used = true; const c = q.ctx.slice(-50);
   if (p.spring && /сжат|растян|деформац|удлин/.test(c + q.after)){ k.x = q.si; given.push(gq('x', q, 'деформация пружины')); }
   else if (/проехав|путь|расстояни/.test(c) && k.H == null){ const a = qs.find(q => q.dim === 'ang'); if (a){ a.used = true; k.H = q.si * Math.sin(a.si * D2R); given.push(gq('L', q, 'путь по склону'), gq('α', a, 'угол склона')); } }
   else if (k.H == null){ k.H = q.si; given.push(gq('h', q, 'высота')); } }
  for (const q of qs.filter(q => q.dim === 'E' && !q.used)){ q.used = true; const c = q.ctx.slice(-70);
   if (/потер|сопротивлен/.test(c)){ k.loss = q.si; given.push(gq('Q', q, 'потери энергии')); }
   else if (p.spring && !/кинетическ/.test(c)){ k.Es = q.si; given.push(gq('E_p', q, 'энергия пружины')); }
   else if (/потенциальн/.test(c) && !p.spring){ k.Ep = q.si; given.push(gq('E_p', q, 'потенциальная энергия')); }
   else if (bot.test(c) || (p.dir === 'up' && /начальн|в начальный|сразу|в момент брос|брос/.test(c))){ k.Eb = q.si; given.push(gq('E_к', q, 'кинетическая энергия внизу')); }
   else if (top.test(c)){ k.Et = q.si; given.push(gq('E_к', q, 'кинетическая энергия наверху')); }
   else if (p.dir === 'down'){ k.Eb = q.si; given.push(gq('E_к', q, 'кинетическая энергия')); } else { k.Eb = q.si; given.push(gq('E_к', q, 'кинетическая энергия')); } }
  const pc = lo.match(/(\d+(?:[.,]\d+)?)\s*%/); if (pc && /потер|ушл\S*\s+(\S+\s+){0,3}\d|израсход|преодолени|перешл\S*\s+во\s+внутрен/.test(lo)){ k.lossPct = parseFloat(pc[1].replace(',', '.')) / 100; given.push({s:'Q', v:pc[0], d:'потери энергии'}); }
  if (/на\s+как\S*\s+(максимальн\S*\s+)?высот\S*\s+(\S+\s+)?подним|максимальн\S*\s+высот|наибольш\S*\s+высот|подним\S*\s+на\s+(максимальн\S*\s+)?высот|поднял\S*\s+на\s+максимальн|до\s+остановк/.test(lo) && k.vt == null) k.vt = 0;
  if (/без начальн|из состояния покоя|нулев\S*\s+начальн|покоивш|начальн\S*\s+скорост\S*,?\s+равн\S*\s+нулю|покатился/.test(lo) && k.vt == null && p.dir === 'down') k.vt = 0;
  if (/упал\S*\s+обратно/.test(lo) && k.Eb != null) {}
  p.vert = /вертикальн|подброс|брошен\S*\s+вверх|пада|упал|уронил|отпуска|отпустил/.test(lo) && !/горк|наклон|склон|уклон|плоскост|желоб|петл|пружин|маятник|нит/.test(lo);
  if (!m && !p.spring && k.vb == null && k.vt == null && k.H == null) miss.add('m');
  if (Q.qs.some(q => q.dim === 'acc' && !/свободн|падени|g\s*=?\s*$/.test(q.ctx.slice(-40)))){ miss.add('acc'); miss.add('acc2'); }
  given.push(gG(Q));
  return {p, given, miss};
 },
 targets:[[/изменени\S*\s+потенциальн|на сколько\s+(увелич|измен)\S*\s+потенциальн/, 'dEp'], [/кинетическ/, 'Eb'], [/энерги/, 'Es'], [/деформаци|сжат|растяж|удлинени/, 'x'], [/жестк/, 'kk'], [/упруг|пружин/, 'Es'], [/потенциальн/, 'Ep'], [/кинетическ\S*.*(наверх|в верхней|у вершин)/, 'Et'], [/кинетическ|энерги/, 'Eb'], [/высот/, 'H'], [/масс/, 'm'], [/скорост\S*.*(после толчка|наверх|у вершин|в верхней)/, 'vt'], [/скорост\S*.*(брош|броска|после удара|после толчка|начальн)/, 'v0'], [/скорост/, 'vb']],
 defT:() => 'vb',
 hint:'Запишите закон сохранения энергии: E_к внизу = E_к наверху + mgh (+ потери, если они есть).',
 T:{
  vb:{s:'v', u:'м/с', dim:'vel', d:'скорость внизу', uses:['m'], f:(p, g) => enS(p, g).vb, wrong:(p, g) => { const k = enS(p, g); return [[k.H != null ? Math.sqrt(2 * g * k.H) : NaN, 'Учтите и начальную скорость тела'], [k.H != null ? 2 * g * k.H : NaN, 'Не забудьте извлечь корень: v = √(2gh)']]; }},
  vt:{s:'v', u:'м/с', dim:'vel', d:'скорость наверху', uses:['m'], f:(p, g) => enS(p, g).vt},
  v0:{s:'v_0', u:'м/с', dim:'vel', d:'начальная скорость', uses:['m'], f:(p, g) => { const k = enS(p, g); return p.dir === 'down' ? k.vt : k.vb; }},
  H:{s:'h', u:'м', dim:'len', d:'высота', uses:['m'], f:(p, g) => enS(p, g).H, wrong:(p, g) => { const k = enS(p, g); return [[k.Eb != null && k.m ? k.Eb / k.m : NaN, 'h = E/(mg) — не забудьте g']]; }},
  Eb:{s:'E_к', u:'Дж', dim:'E', d:'кинетическая энергия', uses:[], f:(p, g) => { const k = enS(p, g); return k.Eb ?? (p.spring ? k.Es : null); }, wrong:(p, g) => { const k = enS(p, g); return [[k.m != null && k.vb != null ? k.m * k.vb ** 2 : NaN, 'E_к = mv²/2 — не потеряйте двойку'], [k.m != null && k.vb != null ? k.m * (k.vb * 3.6) ** 2 / 2 : NaN, 'Переведите скорость в м/с']]; }},
  Et:{s:'E_к', u:'Дж', dim:'E', d:'кинетическая энергия наверху', uses:['m'], f:(p, g) => enS(p, g).Et},
  Ep:{s:'E_p', u:'Дж', dim:'E', d:'потенциальная энергия', uses:['m'], f:(p, g) => { const k = enS(p, g); return k.Ep ?? (k.m != null && k.H != null ? k.m * g * k.H : k.Eb); }},
  dEp:{s:'ΔE_p', u:'Дж', dim:'E', d:'изменение потенциальной энергии', uses:['m'], f:(p, g) => enS(p, g).dEp},
  Es:{s:'E_p', u:'Дж', dim:'E', d:'энергия упругой деформации', uses:[], f:(p, g) => { const k = enS(p, g); return p.spring ? k.Es : k.Ep ?? (k.m != null && k.H != null ? k.m * g * k.H : k.Eb); }, wrong:(p, g) => { const k = enS(p, g); return [[k.kk != null && k.x != null ? k.kk * k.x ** 2 : NaN, 'E = kx²/2 — не потеряйте двойку'], [k.kk != null && k.x != null ? k.kk * k.x / 2 : NaN, 'Деформация входит в квадрате']]; }},
  x:{s:'x', u:'м', dim:'len', d:'деформация', uses:[], f:(p, g) => enS(p, g).x},
  kk:{s:'k', u:'Н/м', dim:'k', d:'жёсткость', uses:[], f:(p, g) => enS(p, g).kk},
  m:{s:'m', u:'кг', dim:'m', d:'масса', uses:[], f:(p, g) => enS(p, g).m},
 },
 scene(p, key, g){
  const k = enS(p, g), up = p.dir === 'up', H = 6, items = [], hill = /горк|наклон|склон|уклон|плоскост/.test(p._q || '') || true;
  const vT = k.vt ?? 0, vB = k.vb ?? Math.sqrt(vT ** 2 + 2 * g * (k.H ?? 1));
  const pts = []; for (let i = 0; i <= 24; i++){ const s = i / 24; pts.push([1 + 8 * s, H * (1 - s) * (1 - s) * 0.4 + H * (1 - s) * 0.6]); }
  const path = up ? pts.slice().reverse() : pts;
  items.push({t:'ground', x1:0, x2:12, y:0}, {t:'poly', pts:[[1, 0], ...pts.map(q => [q[0], q[1]]), [9, 0]], c:'light'}, {t:'dim', a:[0.4, 0], b:[0.4, H], label:'h'}, {t:'ball', id:'b', x:path[0][0], y:path[0][1] + 0.35, r:0.35, c:'gold'},
   {t:'ebar', of:'b', what:'k', x:10.6, y:0, w:0.7, h:6, vmax:Math.max(vB, vT, 1e-9), hmax:H + 0.35, c:'blue', label:'E_к'}, {t:'ebar', of:'b', what:'p', x:11.6, y:0, w:0.7, h:6, vmax:Math.max(vB, vT, 1e-9), hmax:H + 0.35, c:'green', label:'E_p'});
  const Td = 2.8;
  if (p.vert){ items.splice(1, 1); items[2].x = 5; items[2].y = up ? 0.35 : H + 0.35; items.push({t:'line', dash:true, pts:[[5, 0], [5, H + 0.7]]}); const T2 = 2.4, as = 2 * H / (T2 * T2);
   return {title:up ? 'Энергия при подъёме' : 'Энергия при падении', items, axes:[], T:T2 + 0.3, motions:[{id:'b', t:[0, T2], type:'kin', v:[0, up ? as * T2 : 0], a:[0, -as]}], vectors:[V0({on:'b', k:'v', s:'v', live:'v', len:1.6, d:'Скорость тела'})],
    notes:['Столбики справа: синий — кинетическая энергия, зелёный — потенциальная', up ? 'При подъёме кинетическая энергия переходит в потенциальную' : 'При падении потенциальная энергия переходит в кинетическую', 'Без сопротивления воздуха сумма энергий не меняется: E_к + E_p = const']}; }
  return {title:up ? 'Энергия при подъёме' : 'Энергия при спуске', items, axes:[], T:Td + 0.3,
   motions:[{id:'b', t:[0, Td], type:'track', pts:path.map(q => [q[0], q[1] + 0.35])}],
   vectors:[V0({on:'b', k:'v', s:'v', live:'v', len:1.6, d:'Скорость тела'})],
   notes:['Столбики справа: синий — кинетическая энергия, зелёный — потенциальная', up ? 'При подъёме кинетическая энергия переходит в потенциальную' : 'При спуске потенциальная энергия переходит в кинетическую', 'Без трения сумма энергий не меняется: E_к + E_p = const']};
 }});

/* ---------- Hooke's law ---------- */
const hkS = (p, g) => { const k = Object.assign({}, p.k); for (let i = 0; i < 4; i++){ if (k.m != null && k.F == null) k.F = k.m * g; if (k.F != null && k.x != null && k.k == null && k.x) k.k = k.F / k.x; if (k.k != null && k.x != null && k.F == null) k.F = k.k * k.x; if (k.F != null && k.k && k.x == null) k.x = k.F / k.k; } return k; };
def({id:'hooke', name:'Закон Гука',
 seeds:['На сколько сантиметров растянется пружина жёсткостью 1000 Н/м под действием силы 100 Н? Определите силу, под действием которой пружина жёсткостью 200 Н/м удлинится на 5 см.',
  'Пружина одним концом прикреплена к опоре, к другому концу приложили силу 15 Н, при этом пружина растянулась на 2 см. Определите жёсткость пружины. Сила упругости, закон Гука.',
  'К пружине подвесили груз массой 2 кг. На сколько растянется пружина жёсткостью 20000 Н/м?'],
 read(Q){
  const p = {k:{}}, given = [], miss = new Set(), k = p.k;
  const kk = take(Q, 'k', null), F = take(Q, 'F', null), m = take(Q, 'm', null), x = take(Q, 'len', /растян|удлин|сжат|деформ|на\s*$/) || take(Q, 'len', null);
  if (kk){ k.k = kk.si; given.push(gq('k', kk, 'жёсткость пружины')); } if (F){ k.F = F.si; given.push(gq('F', F, 'сила')); } if (m){ k.m = m.si; given.push(gq('m', m, 'масса груза')); } if (x){ k.x = x.si; given.push(gq('x', x, 'удлинение')); }
  const xs = Q.qs.filter(q => q.dim === 'len'), Fs = Q.qs.filter(q => q.dim === 'F'), x2 = xs.find(q => q !== x && !q.used), F2 = Fs.find(q => q !== F && !q.used);
  if (!kk && x && F && x2 && !/длин/.test(Q.question)){ x2.used = true; k.k = F.si / x.si; k.x = x2.si; delete k.F; given.push(gq('x_2', x2, 'новое удлинение')); }
  else if (!kk && x && F && F2){ F2.used = true; k.k = F.si / x.si; k.F = F2.si; delete k.x; given.push(gq('F_2', F2, 'новая сила')); }
  const ad = Q.lo.match(/добав\S*\s+(?:ещ\S*\s+)?(одного|двух|трех|четырех|\d+)\s+(?:таких\s+же\s+)?груз/);
  if (ad && m && x && !kk){ const n = {одного:1, двух:2, трех:3, четырех:4}[ad[1]] ?? +ad[1], m2 = Q.qs.find(q => q.dim === 'm' && q !== m), add = n * (m2 ? m2.si : m.si); if (m2) m2.used = true; k.k = m.si * Q.g / x.si; k.F = (m.si + add) * Q.g; delete k.x; delete k.m; given.push({s:'Δm', v:nf(add) + ' кг', d:'добавленные грузы'}); }
  if (!/пружин/.test(Q.lo)) miss.add('spring');
  given.push(gG(Q)); return {p, given, miss};
 },
 targets:[[/(какова|определите|найдите|чему равна)\s+(\S+\s+)?жестк|жесткост\S*\s*\?/, 'k'], [/(определите|найдите|чему равн\S*|какова|каков)\s+(\S+\s+)?(модуль\s+)?сил|как\S*\s+сил\S*\s|с\s+какой\s+сил/, 'F'], [/растян|удлин|сжат|деформ|на какую величину|на сколько/, 'x'], [/сил/, 'F'], [/жестк/, 'k']],
 defT:() => 'x',
 hint:'Закон Гука: F = k·x. Удлинение переведите в метры.',
 T:{
  x:{s:'x', u:'м', dim:'len', d:'удлинение пружины', uses:[], f:(p, g) => hkS(p, g).x, wrong:(p, g) => { const k = hkS(p, g); return [[k.F != null && k.k != null ? k.F * k.k : NaN, 'x = F/k — делить, а не умножать']]; }},
  F:{s:'F', u:'Н', dim:'F', d:'сила упругости', uses:[], f:(p, g) => hkS(p, g).F, wrong:(p, g) => { const k = hkS(p, g); return [[k.k != null && k.x != null ? k.k * k.x * 100 : NaN, 'Переведите удлинение из сантиметров в метры']]; }},
  k:{s:'k', u:'Н/м', dim:'k', d:'жёсткость', uses:[], f:(p, g) => hkS(p, g).k},
 },
 scene(p, key, g){
  return {title:'Закон Гука: F = kx', T:2.4, axes:[],
   items:[{t:'poly', pts:[[3.6, 8], [6.4, 8], [6.4, 8.4], [3.6, 8.4]], hatch:true}, {t:'spring', a:[5, 8], b:'b:top', n:10, label:'k'}, {t:'line', pts:[[6.4, 3.6], [7.4, 3.6]], dash:true}, {t:'box', id:'b', x:5, y:3.6, w:1.4, h:1.2, c:'metal', label:'m'}, {t:'dim', a:[7.2, 3.6 + 0.6], b:[7.2, 3.6 + 0.6 - 1.4], label:'x', when:[1.6, 99]}],
   motions:[{id:'b', t:[0, 1.6], type:'move', to:[5, 2.2]}],
   vectors:[V0({on:'b', off:[0, 0.6], k:'F', s:'F_упр', angle:90, len:1.5, when:[1.6, 99], d:'Сила упругости — против деформации, F = k·x', px:'0', py:'kx'}), V0({on:'b', k:'F', s:'mg', angle:-90, len:1.5, d:'Сила тяжести груза (или внешняя сила)', px:'0', py:'−mg'})],
   notes:['Пружина растягивается, пока сила упругости не уравновесит груз', 'Сила упругости пропорциональна удлинению: F = k·x', 'Удлинение — в метрах, жёсткость — в Н/м']};
 }});

/* ---------- Ampere force on a conductor ---------- */
const amS = p => { const s = Math.sin((p.al ?? 90) * D2R), k = Object.assign({}, p.k); for (let i = 0; i < 3; i++){ if (k.B != null && k.I != null && k.L != null && k.F == null) k.F = k.B * k.I * k.L * s; if (k.F != null && k.I != null && k.L != null && k.B == null) k.B = k.F / (k.I * k.L * s); if (k.F != null && k.B != null && k.L != null && k.I == null) k.I = k.F / (k.B * k.L * s); if (k.F != null && k.B != null && k.I != null && k.L == null) k.L = k.F / (k.B * k.I * s); } return k; };
def({id:'ampere', name:'Сила Ампера',
 seeds:['Прямолинейный проводник длиной 0,5 м, по которому течёт ток 6 А, находится в однородном магнитном поле с индукцией 0,2 Тл под углом 30° к вектору индукции. Какова сила, действующая на проводник?',
  'На проводник с током в магнитном поле действует сила Ампера 12 Н. Определите модуль индукции магнитного поля. Сила тока в проводнике, длина проводника.'],
 read(Q){
  const p = {k:{}}, given = [], miss = new Set(), k = p.k, B = take(Q, 'B', null), I = take(Q, 'I', null), L = take(Q, 'len', /длин|проводник|участ/) || take(Q, 'len', null), F = take(Q, 'F', null), a = take(Q, 'ang', null);
  if (B){ k.B = B.si; given.push(gq('B', B, 'индукция поля')); } if (I){ k.I = I.si; given.push(gq('I', I, 'сила тока')); } if (L){ k.L = L.si; given.push(gq('L', L, 'длина проводника')); } if (F){ k.F = F.si; given.push(gq('F_A', F, 'сила Ампера')); }
  p.al = a ? a.si : 90; given.push(a ? gq('α', a, 'угол между проводником и B') : {s:'α', v:'90°', d:'проводник перпендикулярен линиям индукции'});
  if (!/проводник/.test(Q.lo)) miss.add('cond');
  return {p, given, miss};
 },
 targets:[[/индукци/, 'B'], [/сил\S*\s+тока|(^|\s)ток[ауе]?(\s|$|\?)/, 'I'], [/длин/, 'L'], [/сил/, 'F']],
 defT:() => 'F',
 hint:'Сила Ампера: F = B·I·L·sin α, где α — угол между проводником и вектором индукции.',
 T:{
  F:{s:'F_A', u:'Н', dim:'F', d:'сила Ампера', uses:[], f:p => amS(p).F, wrong:p => { const k = amS(p); return [[k.B * k.I * k.L, 'Учтите угол: F = BIL·sin α'], [k.B * k.I * k.L * Math.cos((p.al ?? 90) * D2R), 'Нужен синус угла между проводником и B, а не косинус']]; }},
  B:{s:'B', u:'Тл', dim:'B', d:'индукция поля', uses:[], f:p => amS(p).B}, I:{s:'I', u:'А', dim:'I', d:'сила тока', uses:[], f:p => amS(p).I}, L:{s:'L', u:'м', dim:'len', d:'длина проводника', uses:[], f:p => amS(p).L},
 },
 scene(p){
  const a = p.al ?? 90;
  return {title:'Проводник с током в магнитном поле', T:2.4, axes:[],
   items:[{t:'field', kind:'B', box:[-1, -2.5, 9, 4.5], dir:'in'}, {t:'line', pts:[[0.5, 1], [7.5, 1]], w:4, c:'orange'}, {t:'pt', id:'c', x:4, y:1}, TX(4, -1.8, 'B направлено от нас (⊗)')],
   motions:[{id:'c', t:[0.4, 2.4], type:'kin', v:[0, 0], a:[0, 0.3]}],
   vectors:[V0({at:[1.6, 1.5], k:'I', s:'I', angle:0, len:1.4, d:'Ток в проводнике'}), V0({on:'c', k:'F', s:'F_A', angle:90, len:2, d:'Сила Ампера — по правилу левой руки, перпендикулярна и току, и B'})],
   notes:['Правило левой руки: линии B входят в ладонь, четыре пальца — по току, большой палец — сила', 'F = B·I·L·sin α; здесь угол между проводником и B равен ' + a + '°', 'Если проводник параллелен B, сила равна нулю']};
 }});

/* ---------- current: charge, work, heat, power ---------- */
function cuS(p){
  const k = Object.assign({}, p.k), e = 1.6e-19, set = (n, v) => { if (k[n] == null && v != null && Number.isFinite(v)) k[n] = v; };
  for (let i = 0; i < 8; i++){
    if (k.I != null && k.t != null) set('q', k.I * k.t); if (k.q != null && k.t) set('I', k.q / k.t); if (k.q != null && k.I) set('t', k.q / k.I); if (k.N != null) set('q', k.N * e); if (k.q != null) set('N', k.q / e);
    if (k.U != null && k.I != null) set('P', k.U * k.I); if (k.I != null && k.R != null) { set('P', k.I ** 2 * k.R); set('U', k.I * k.R); } if (k.U != null && k.R) { set('P', k.U ** 2 / k.R); set('I', k.U / k.R); }
    if (k.P != null && k.U) set('I', k.P / k.U); if (k.P != null && k.I) set('U', k.P / k.I); if (k.U != null && k.I) set('R', k.U / k.I); if (k.P != null && k.U != null && k.P) set('R', k.U ** 2 / k.P);
    if (k.P != null && k.t != null) set('A', k.P * k.t); if (k.A != null && k.t) set('P', k.A / k.t); if (k.A != null && k.P) set('t', k.A / k.P);
    if (k.A != null && k.I != null && k.t) set('R', k.A / (k.I ** 2 * k.t));
  }
  return k;
}
def({id:'current', name:'Работа и мощность тока',
 seeds:['Сила тока в проводнике постоянна и равна 0,5 А. Какой заряд пройдёт по проводнику за 20 минут? Сколько электронов проходит через поперечное сечение проводника?',
  'Электрический чайник мощностью 2,2 кВт рассчитан на напряжение 220 В. Определите силу тока в нагревательном элементе. На цоколе лампы написано: «220 В, 60 Вт».',
  'Какое количество теплоты выделится за 20 минут работы паяльника, если напряжение 220 В, а сила тока 1,2 А? Закон Джоуля — Ленца. Работа электрического тока, плавкий предохранитель.'],
 read(Q){
  const lo = Q.lo, p = {k:{}}, given = [], miss = new Set(), k = p.k, qs = Q.qs;
  const add = (dim, key, s, d) => { const q = qs.find(q => q.dim === dim && !q.used); if (q){ q.used = true; k[key] = q.si; given.push(gq(s, q, d)); } };
  add('I', 'I', 'I', 'сила тока'); add('U', 'U', 'U', 'напряжение'); add('R', 'R', 'R', 'сопротивление'); add('time', 't', 't', 'время'); add('P', 'P', 'P', 'мощность'); add('q', 'q', 'q', 'заряд'); add('E', 'A', 'A', 'работа (количество теплоты)');
  const kwh = lo.match(/(\d+(?:[.,]\d+)?)\s*квт\s*[·*]?\s*ч/); if (kwh){ k.A = parseFloat(kwh[1].replace(',', '.')) * 3.6e6; given.push({s:'A', v:kwh[0], d:'показания счётчика'}); }
  const ne = qs.find(q => !q.dim && !q.used && /электрон/.test(q.after.slice(0, 15))), ne2 = lo.match(/(\d+(?:[.,]\d+)?\s*[·*]\s*)?10\s*\^?\s*\(?(\d{1,2})\)?\s+электрон/);
  if (ne2){ k.N = (ne2[1] ? parseFloat(ne2[1].replace(',', '.')) : 1) * 10 ** +ne2[2]; given.push({s:'N', v:ne2[0].replace(/\s*электрон.*/, ''), d:'число электронов'}); } else if (ne){ ne.used = true; k.N = ne.val; given.push({s:'N', v:ne.str, d:'число электронов'}); }
  const dv = lo.match(/подели\S*\s+на\s+10\s*\^?\s*\(?(\d{1,2})/); if (dv) p.div = 10 ** +dv[1];
  if (!/ток|напряжени|электр|мощност|ламп|чайник|предохранит|спирал|резистор/.test(lo)) miss.add('el');
  return {p, given, miss};
 },
 targets:[[/(чему равно|каково|найдите|определите)\s+время|за сколько|сколько секунд|через сколько/, 't'], [/сколько электронов|число электронов/, 'N'], [/(определите|найдите|какова|чему равна)\s+(\S+\s+)?сил\S*\s+тока|сил\S*\s+тока\s+(в|потребля|через)/, 'I'], [/заряд/, 'q'], [/мощност/, 'P'], [/теплот|работ|энерги/, 'A'], [/сопротивлени/, 'R'], [/напряжени/, 'U'], [/сил\S*\s+тока|показани|ток/, 'I'], [/врем|сколько секунд|за сколько/, 't']],
 defT:() => 'P',
 hint:'Связи: q = I·t, P = U·I = I²R = U²/R, A = Q = P·t. Время переведите в секунды.',
 T:{
  q:{s:'q', u:'Кл', dim:'q', d:'заряд', uses:[], f:p => cuS(p).q, wrong:p => { const k = cuS(p); return [[k.I != null && k.t != null ? k.I * k.t / 60 : NaN, 'Время нужно перевести в секунды']]; }},
  N:{s:'N', u:'', dim:null, d:'число электронов', uses:[], f:p => { const n = cuS(p).N; return n != null && p.div ? n / p.div : n; }},
  I:{s:'I', u:'А', dim:'I', d:'сила тока', uses:[], f:p => cuS(p).I, wrong:p => { const k = cuS(p); return [[k.P != null && k.U != null ? k.U / k.P : NaN, 'I = P/U — мощность в числителе']]; }},
  U:{s:'U', u:'В', dim:'U', d:'напряжение', uses:[], f:p => cuS(p).U}, R:{s:'R', u:'Ом', dim:'R', d:'сопротивление', uses:[], f:p => cuS(p).R},
  P:{s:'P', u:'Вт', dim:'P', d:'мощность', uses:[], f:p => cuS(p).P}, A:{s:'A', u:'Дж', dim:'E', d:'работа тока (количество теплоты)', uses:[], f:p => cuS(p).A, wrong:p => { const k = cuS(p); return [[k.P != null && k.t != null ? k.P * k.t / 60 : NaN, 'Время нужно перевести в секунды']]; }},
  t:{s:'t', u:'с', dim:'time', d:'время', uses:[], f:p => cuS(p).t},
 },
 scene(){
  const loop = [[0, 0], [0, 5], [9, 5], [9, 0], [0, 0]], items = [{t:'line', pts:[[0, 1.6], [0, 0], [9, 0], [9, 5], [6, 5]]}, {t:'line', pts:[[3, 5], [0, 5], [0, 3.4]]}, {t:'el', kind:'bat', a:[0, 1.6], b:[0, 3.4], label:'U'}, {t:'el', kind:'R', a:[3, 5], b:[6, 5], label:'R'}, {t:'level', x:3.1, y:5.35, w:2.8, h:0, h2:0.7, span:[0, 3], c:'orange'}, TX(4.5, 6.6, 'резистор нагревается: Q = I²Rt')], motions = [];
  for (let i = 0; i < 6; i++){ const id = 'e' + i, sh = i / 6, pts = []; for (let j = 0; j <= 4; j++) pts.push(loop[(j) % 5]); items.push({t:'ball', id, x:0, y:0, r:0.1, c:'blue'}); const L = 28, st = sh * L, P = (d) => { d = ((d % L) + L) % L; if (d < 5) return [0, d]; if (d < 14) return [d - 5, 5]; if (d < 19) return [9, 5 - (d - 14)]; return [9 - (d - 19), 0]; }; const tr = []; for (let j = 0; j <= 28; j++) tr.push(P(st + j * 0.5)); motions.push({id, t:[0, 3], type:'track', pts:tr}); }
  return {title:'Работа и мощность тока', items, motions, axes:[], T:3,
   vectors:[V0({at:[1.5, 5], k:'I', s:'I', angle:0, len:1, d:'Ток — направленное движение зарядов; за время t проходит заряд q = It'})],
   notes:['Синие точки — заряды: за время t через проводник проходит заряд q = I·t', 'Мощность тока P = U·I, работа (теплота) — A = P·t', 'Время в формулах — в секундах, мощность — в ваттах']};
 }});

/* ---------- kinematics: equations of motion, relative and average speed ---------- */
function moS(p){
  const k = Object.assign({}, p.k), set = (n, v) => { if (k[n] == null && v != null && Number.isFinite(v)) k[n] = v; };
  if (p.eq){ const {x0, v0, a} = p.eq; set('x0', x0); set('v0', v0); set('a', a); if (k.t != null){ set('v', v0 + a * k.t); set('x', x0 + v0 * k.t + a * k.t * k.t / 2); } if (a) set('tstop', -v0 / a); }
  if (p.meet){ const [a, b] = p.meet; if (a.v !== b.v){ const t = (b.x0 - a.x0) / (a.v - b.v); set('tm', t); set('xm', a.x0 + a.v * t); } }
  if (p.rel){ const [v1, v2] = p.rel.vs; if (v1 != null && v2 != null) set('vr', p.rel.mode === 'with' ? v1 + v2 : p.rel.mode === 'against' ? Math.abs(v1 - v2) : Math.hypot(v1, v2)); }
  if (p.avg){ const [v1, v2] = p.avg.vs; if (v1 != null && v2 != null) set('vavg', p.avg.mode === 'dist' ? 2 * v1 * v2 / (v1 + v2) : (v1 + v2) / 2); }
  for (let i = 0; i < 5; i++){ const {v0, v, a, t, s} = k;
    if (v0 != null && a != null && t != null){ set('v', v0 + a * t); set('s', v0 * t + a * t * t / 2); }
    if (v0 != null && v != null && t) set('a', (v - v0) / t); if (v0 != null && v != null && a) set('t', (v - v0) / a);
    if (v0 != null && v != null && a) set('s', (v * v - v0 * v0) / (2 * a)); if (v0 != null && a != null && s != null) set('v', Math.sqrt(Math.max(0, v0 * v0 + 2 * a * s)));
    if (v0 != null && v != null && t != null) set('s', (v0 + v) / 2 * t); if (v0 != null && v != null && s) set('a', (v * v - v0 * v0) / (2 * s)); if (s != null && t && v0 != null) set('a', 2 * (s - v0 * t) / (t * t)); }
  return k;
}
def({id:'motion', name:'Уравнение движения',
 seeds:['Зависимость координаты тела от времени имеет вид x = 5 + 2t + 4t². Чему равна скорость тела в момент времени t = 2 с? Через сколько секунд проекция скорости станет равной нулю?',
  'Движение двух велосипедистов задано уравнениями x1 = 2t и x2 = 100 − 8t. Найдите координату места встречи. Пловец плывёт по течению реки: скорость пловца относительно воды и скорость течения.',
  'Велосипедист проехал расстояние между пунктами со скоростью 15 км/ч, обратно ехал вдвое медленнее. Какова средняя скорость на всём пути? Автомобиль разгоняется с ускорением 2 м/с² из состояния покоя.'],
 read(Q){
  const lo = Q.lo.replace(/\s+в\s+квадрате/g, '^2').replace(/\^\s*\(?\s*2\s*\)?/g, '^2'), p = {k:{}}, given = [], miss = new Set(), k = p.k, qs = Q.qs;
  const poly = s => { s = s.replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/,/g, '.'); let x0 = 0, v0 = 0, a2 = 0; for (const m of s.matchAll(/([+-]?)(\d*\.?\d*)(t\^2|t)?/g)){ if (!m[0] || (m[2] === '' && !m[3])) continue; const c = (m[1] === '-' ? -1 : 1) * (m[2] === '' ? 1 : +m[2]); if (m[3] === 't^2') a2 += c; else if (m[3] === 't') v0 += c; else x0 += c; } return {x0, v0, a:2 * a2}; };
  const eqs = [...lo.matchAll(/(?:^|[\s(:])(?:x|s)\s*_?\s*(\d)?\s*=\s*([-+\d.,\st^]+?t[-+\d.,\st^]*)(?=\s*(?:\(|[.,;]\s|\.|$|,\s|\s[а-я]))/g)];
  if (eqs.length >= 2){ p.meet = eqs.slice(0, 2).map(m => { const e = poly(m[2]); return {x0:e.x0, v:e.v0}; }); given.push({s:'x_1(t)', v:eqs[0][2].trim(), d:'первое тело'}, {s:'x_2(t)', v:eqs[1][2].trim(), d:'второе тело'}); }
  else if (eqs.length === 1){ p.eq = poly(eqs[0][2]); given.push({s:'x(t)', v:eqs[0][2].trim(), d:'уравнение движения'}); }
  const vs = qs.filter(q => q.dim === 'vel' && !q.used);
  if (/течени|река\s+течет|течет\s+со|течение/.test(lo) && vs.length >= 2){ vs.forEach(q => q.used = true); p.rel = {vs:[vs[0].si, vs[1].si], mode:/по течени/.test(lo) ? 'with' : /против течени/.test(lo) ? 'against' : 'perp'}; given.push(gq('v_1', vs[0], 'скорость относительно воды'), gq('v_2', vs[1], 'скорость течения')); }
  else if (/средн\S*\s+(путев\S*\s+)?скорост/.test(lo) && vs.length){ vs.forEach(q => q.used = true); const v2 = vs[1] ? vs[1].si : /вдвое медленн|в 2 раза медленн/.test(lo) ? vs[0].si / 2 : /вдвое быстр/.test(lo) ? vs[0].si * 2 : null; p.avg = {vs:[vs[0].si, v2], mode:/половин\S*\s+времен/.test(lo) ? 'time' : 'dist'}; given.push(gq('v_1', vs[0], 'скорость на первом участке')); }
  else { for (const q of vs){ q.used = true; if ((/начальн|из состояния|со скорост/.test(q.ctx.slice(-40)) || /(^|\s)от\s*$/.test(q.ctx.slice(-6))) && !/(^|\s)до\s*$/.test(q.ctx.slice(-6)) && k.v0 == null){ k.v0 = q.si; given.push(gq('v_0', q, 'начальная скорость')); } else if (k.v == null){ k.v = q.si; given.push(gq('v', q, 'скорость')); } } }
  if (/из состояния покоя|без начальн|трогается|начинает разгон|начальн\S*\s+скорост\S*\s+(\S+\s+)?(равн\S*\s+)?(нулю|0(?![.,]?\d))/.test(lo) && k.v0 == null && !p.eq) k.v0 = 0;
  const dv = lo.match(/скорост\S*\s+(\S+\s+){0,3}(увеличил|изменил|возросл|уменьшил)\S*\s+на\s+(\d+(?:[.,]\d+)?)\s*м\/с/); if (dv && !p.eq){ k.v0 = 0; k.v = parseFloat(dv[3].replace(',', '.')); }
  const a = take(Q, 'acc', null); if (a){ k.a = (/тормож|замедл/.test(lo) ? -1 : 1) * a.si; given.push(gq('a', a, 'ускорение')); }
  const t = qs.find(q => q.dim === 'time' && !q.used); if (t){ t.used = true; k.t = t.si; given.push(gq('t', t, 'момент времени')); }
  const s = take(Q, 'len', null); if (s){ k.s = s.si; given.push(gq('s', s, 'путь')); }
  if (!p.eq && !p.meet && !p.rel && !p.avg && k.a == null) miss.add('eq');
  return {p, given, miss};
 },
 targets:[[/средн/, 'vavg'], [/относительно\s+(берег|земл|вод)/, 'vr'], [/места встречи|координат\S*\s+(места\s+)?встреч/, 'xm'], [/время встреч|через сколько.*встрет/, 'tm'], [/через сколько|какое время|в какой момент|за какое время|сколько секунд|сколько времени|длил/, 'tt'], [/длин/, 's'], [/ускорени/, 'a'], [/координат/, 'x'], [/путь|расстояни|пройд/, 's'], [/скорост/, 'v']],
 defT:() => 'v',
 hint:'Сравните уравнение с x = x₀ + v₀t + at²/2: так находятся x₀, v₀ и a. Скорость: v = v₀ + at.',
 T:{
  v:{s:'v', u:'м/с', dim:'vel', d:'скорость', uses:[], f:p => moS(p).v, wrong:p => { const k = moS(p); return [[p.eq && k.t != null ? p.eq.v0 + p.eq.a / 2 * k.t : NaN, 'Коэффициент при t² — это a/2, а не a']]; }},
  vr:{s:'v', u:'м/с', dim:'vel', d:'скорость относительно берега', uses:[], f:p => moS(p).vr}, vavg:{s:'v_ср', u:'м/с', dim:'vel', d:'средняя скорость', uses:[], f:p => moS(p).vavg, wrong:p => { const [a, b] = p.avg ? p.avg.vs : [0, 0]; return [[(a + b) / 2, 'Средняя скорость — весь путь, делённый на всё время, а не среднее скоростей']]; }},
  xm:{s:'x', u:'м', dim:'len', d:'координата встречи', uses:[], f:p => moS(p).xm}, tm:{s:'t', u:'с', dim:'time', d:'время встречи', uses:[], f:p => moS(p).tm},
  tt:{s:'t', u:'с', dim:'time', d:'время', uses:[], f:p => { const k = moS(p); return p.meet ? k.tm : p.eq ? k.tstop : k.t; }},
  a:{s:'a', u:'м/с²', dim:'acc', d:'ускорение', uses:[], f:p => moS(p).a, wrong:p => [[p.eq ? p.eq.a / 2 : NaN, 'Коэффициент при t² — это a/2; ускорение вдвое больше']]},
  x:{s:'x', u:'м', dim:'len', d:'координата', uses:[], f:p => moS(p).x}, s:{s:'s', u:'м', dim:'len', d:'путь', uses:[], f:p => moS(p).s},
 },
 scene(p){
  const k = moS(p), x0 = p.eq ? p.eq.x0 : 0, v0 = p.eq ? p.eq.v0 : k.v0 ?? 1, a = p.eq ? p.eq.a : k.a ?? 0, T = Math.max(2, Math.min(6, k.t ? k.t * 1.3 : 4));
  const xs = []; for (let i = 0; i <= 20; i++){ const tt = T * i / 20; xs.push(x0 + v0 * tt + a * tt * tt / 2); }
  const lo = Math.min(...xs, 0), hi = Math.max(...xs, 1), sc = 12 / (hi - lo || 1), X0 = (x0 - lo) * sc;
  const items = [{t:'arr', a:[-0.5, 0], b:[13, 0]}, TX(13.2, -0.6, 'x, м')];
  for (let i = 0; i <= 6; i++){ const xv = lo + (hi - lo) * i / 6; items.push({t:'line', pts:[[(xv - lo) * sc, -0.15], [(xv - lo) * sc, 0.15]]}, TX((xv - lo) * sc, -0.7, nf(+xv.toPrecision(3)))); }
  items.push({t:'path', of:'b', grow:true}, {t:'ball', id:'b', x:X0, y:0.6, r:0.35, c:'gold'});
  const motions = p.meet ? [] : [{id:'b', t:[0, T], type:'kin', v:[v0 * sc, 0], a:[a * sc, 0]}];
  if (p.meet){ const [A, Bm] = p.meet, lo2 = Math.min(A.x0, Bm.x0, k.xm ?? 0), hi2 = Math.max(A.x0, Bm.x0, k.xm ?? 1), s2 = 12 / (hi2 - lo2 || 1), Tm = Math.max(1, k.tm ?? 3); items.splice(2); items.push({t:'ball', id:'A', x:(A.x0 - lo2) * s2, y:0.6, r:0.3, c:'blue', label:'1'}, {t:'ball', id:'B', x:(Bm.x0 - lo2) * s2, y:0.6, r:0.3, c:'red', label:'2'}); motions.push({id:'A', t:[0, 3], type:'kin', v:[A.v * s2 * Tm / 3, 0], a:[0, 0]}, {id:'B', t:[0, 3], type:'kin', v:[Bm.v * s2 * Tm / 3, 0], a:[0, 0]}); return {title:'Встреча двух тел', items, motions, axes:[], T:3.2, vectors:[], notes:['В момент встречи координаты тел равны: x₁(t) = x₂(t)', 'Каждое тело движется равномерно — смотрите на коэффициент при t']}; }
  return {title:'Движение вдоль оси x', items, motions, axes:[], T:T + 0.2,
   vectors:[V0({on:'b', off:[0, 0.8], k:'v', s:'v', live:'v', len:2, d:'Скорость тела — меняется, если есть ускорение'}), ...(a ? [V0({on:'b', off:[0, 1.5], k:'a', s:'a', angle:a > 0 ? 0 : 180, len:1.2, d:'Ускорение — постоянно'})] : [])],
   notes:['Координата меняется по закону x = x₀ + v₀t + at²/2', 'Скорость меняется по закону v = v₀ + at', 'Числа под осью — координаты в метрах']};
 }});

/* ---------- Newton's second law, weight in a lift ---------- */
const nwS = (p, g) => { const k = Object.assign({}, p.k); if (p.press){ const {M, m, a} = p.press; return Object.assign(k, {F:(M + m) * g + m * a}); } if (p.sym){ const {F, M, A} = p.sym, rt = ([x, y]) => x && y && x.sym === y.sym ? y.v / x.v : null, rF = rt(F), rM = rt(M), rA = rt(A); return Object.assign(k, {a:A[0] && rF != null && rM ? A[0].v * rF / rM : null, m:M[0] && !M[0].sym && rF != null && rA ? M[0].v * rF / rA : null, F:F[0] && !F[0].sym && rM != null && rA != null ? F[0].v * rM * rA : null}); } if (p.two){ const t = p.two, F1 = t.F1 ?? (t.m1 != null && t.a1 != null ? t.m1 * t.a1 : null), F2 = t.F2 ?? (F1 != null && t.kF ? F1 * t.kF : t.kF ? null : F1), aS = t.same && t.m1 && F1 != null ? F1 / t.m1 : null, a2 = t.a2 ?? aS; return Object.assign(k, {m:F2 != null && a2 ? F2 / a2 : null, F:t.m2 != null && a2 != null ? t.m2 * a2 : F2, a:F2 != null && t.m2 ? F2 / t.m2 : a2}); } for (let i = 0; i < 4; i++){ if (k.F2 != null && k.F1 != null && k.F == null) k.F = Math.hypot(k.F1, k.F2); if (k.m != null && k.a != null && k.F == null && !p.lift) k.F = k.m * k.a; if (k.F != null && k.a && k.m == null) k.m = k.F / k.a; if (k.F != null && k.m && k.a == null) k.a = k.F / k.m; } if (p.lift && k.m != null && k.a != null) k.P = k.m * (g + p.lift * k.a); return k; };
def({id:'newton', name:'Второй закон Ньютона',
 seeds:['На полу лифта, разгоняющегося вверх с ускорением 1 м/с², лежит груз массой 5 кг. Каков вес этого груза?',
  'В инерциальной системе отсчёта сила 16 Н сообщает телу массой 4 кг ускорение. Чему равно ускорение? Равнодействующая сила, второй закон Ньютона F = ma.',
  'К телу массой 2 кг приложены две взаимно перпендикулярные силы 3 Н и 4 Н. С каким ускорением движется тело?'],
 read(Q){
  const lo = Q.lo, p = {k:{}}, given = [], miss = new Set(), k = p.k;
  const m = take(Q, 'm', null), a = take(Q, 'acc', null), Fs = Q.qs.filter(q => q.dim === 'F' && !q.used);
  if (m){ k.m = m.si; given.push(gq('m', m, 'масса')); } if (a){ k.a = a.si; given.push(gq('a', a, 'ускорение')); }
  if ((/перпендикуляр/.test(lo) || /угол\s+между\s+(\S+\s+){0,2}(сил|нит|ними|вектор)\S*\s+(\S+\s+)?(равен\s+|составляет\s+)?90/.test(lo)) && Fs.length >= 2){ Fs.slice(0, 2).forEach(q => q.used = true); k.F1 = Fs[0].si; k.F2 = Fs[1].si; given.push(gq('F_1', Fs[0], 'первая сила'), gq('F_2', Fs[1], 'вторая сила')); } else if (Fs[0]){ Fs[0].used = true; k.F = Fs[0].si; given.push(gq('F', Fs[0], 'равнодействующая сила')); }
  if (/лифт/.test(lo)) p.lift = /(разгон\S*|ускорени\S*)\s+(\S+\s+){0,3}вверх|вверх\S*\s+(\S+\s+){0,3}разгон|тормоз\S*\s+(\S+\s+){0,4}(при\s+)?(спуск|движени\S*\s+вниз)|вниз\S*\s+(\S+\s+){0,3}тормоз/.test(lo) ? 1 : -1;
  const ms = Q.qs.filter(q => q.dim === 'm'), as = Q.qs.filter(q => q.dim === 'acc'), Fall = Q.qs.filter(q => q.dim === 'F');
  if (ms.length + as.length + Fall.length >= 3 && /так\S*\s+же\s+ускорени|другому\s+телу|телу\s+масс\S*\s+\d|вдвое\s+больш\S*\s+сил|в\s+\d+(?:[.,]\d+)?\s+раз\S*\s+больш\S*\s+сил/.test(lo)){ const kF = /вдвое\s+больш\S*\s+сил/.test(lo) ? 2 : (lo.match(/в\s+(\d+(?:[.,]\d+)?)\s+раз\S*\s+больш\S*\s+сил/) || [])[1]; const same = /так\S*\s+же\s+ускорени/.test(lo); p.two = {m1:ms[0]?.si, m2:ms[1]?.si, a1:as[0]?.si, a2:as[1]?.si ?? (same ? as[0]?.si : null), F1:Fall[0]?.si, F2:Fall[1]?.si, kF:kF ? +String(kF).replace(',', '.') : null, same}; }
  if (!p.two && /сообща/.test(lo) && /(масс\S*|телу|тела)\s+(\d+(?:[.,]\d+)?\s*)?m(?![a-zа-я_\d])|сил\S*\s+(\d+(?:[.,]\d+)?\s*)?f(?![a-zа-я\d])/.test(lo)){
    const num = x => parseFloat(String(x).replace(',', '.')), q0 = Q.qStart, st = [lo.slice(0, q0), lo.slice(q0)], inSt = (q, i) => i ? q.st >= q0 : q.st < q0;
    const symF = (w, i) => { const r = w.match(/(вдвое|втрое|вчетверо|в\s+(\d+(?:[.,]\d+)?)\s+раз\S*)\s+(бо|мен)\S*\s+сил/); if (r){ const f = r[2] ? num(r[2]) : {вдвое:2, втрое:3, вчетверо:4}[r[1]]; return {v:r[3] === 'бо' ? f : 1 / f, sym:true}; } const j = w.search(/сил/); if (j < 0) return i ? {v:1, sym:true} : {v:1, sym:true}; const s = w.slice(j, j + 70).replace(/(телу|тела|масс|ускорен).*/, ''); const Fn = Q.qs.find(q => q.dim === 'F' && inSt(q, i)); if (Fn) return {v:Fn.si, sym:false}; let m = s.match(/(?:^|\s)(\d+(?:[.,]\d+)?)?\s*f\s*(?:_?\s*\d)?\s*(?:\/\s*(\d+(?:[.,]\d+)?))?(?![a-zа-я])/); if (m) return {v:(m[1] ? num(m[1]) : 1) / (m[2] ? num(m[2]) : 1), sym:true}; m = s.match(/(?:равн\S*|сил\S*)\s+(\d+(?:[.,]\d+)?)\s*(?=[,.?]|\s+(в|а|и)\s|$)/); return {v:m ? num(m[1]) : 1, sym:true}; };
    const symM = (w, i) => { const mq = Q.qs.find(q => q.dim === 'm' && inSt(q, i)); if (mq) return {v:mq.si, sym:false}; const m = w.match(/(?:масс\S*|телу|тела)\s+(\d+(?:[.,]\d+)?)?\s*m\s*(?:\/\s*(\d+(?:[.,]\d+)?))?(?![a-zа-я_\d=])/); return m ? {v:(m[1] ? num(m[1]) : 1) / (m[2] ? num(m[2]) : 1), sym:true} : null; };
    const symA = (w, i) => { const aq = Q.qs.find(q => q.dim === 'acc' && inSt(q, i)); if (aq) return {v:aq.si, sym:false}; const r = w.match(/(вдвое|втрое|вчетверо|в\s+(\d+(?:[.,]\d+)?)\s+раз\S*)\s+(бо|мен)\S*\s+ускорени/); if (r){ const f = r[2] ? num(r[2]) : {вдвое:2, втрое:3, вчетверо:4}[r[1]]; return {v:r[3] === 'бо' ? f : 1 / f, sym:true}; } const m = w.match(/(?:^|\s)(\d+(?:[.,]\d+)?)?\s*a(?![a-zа-я_\d])/); return m ? {v:m[1] ? num(m[1]) : 1, sym:true} : null; };
    p.sym = {F:st.map(symF), M:st.map(symM), A:st.map(symA)}; given.push({s:'', v:'F = ma', d:'сравниваем два случая'});
  }
  if (/давит|действует\s+на\s+(пол|помост)/.test(Q.question) && ms.length >= 2 && as.length){ p.press = {M:ms[0].si, m:ms[1].si, a:as[0].si}; given.push(gq('m_2', ms[1], 'масса груза')); }
  if (!m && !a && !p.two && !p.sym) miss.add('m');
  if (/шероховат|сдвину|трени/.test(lo) && !p.press) miss.add('fr');
  given.push(gG(Q)); return {p, given, miss};
 },
 targets:[[/вес/, 'P'], [/(какова|каков\S*|чему равна|определите|найдите)\s+(\S+\s+){0,2}масс|какой массы/, 'm'], [/какая сила|(какова|чему равна|определите|найдите)\s+(\S+\s+){0,2}(модуль\s+)?сил/, 'F'], [/ускорени/, 'a'], [/масс/, 'm'], [/сил/, 'F']],
 defT:p => p.lift ? 'P' : 'a',
 hint:'Второй закон Ньютона: F = m·a, где F — равнодействующая всех сил. В лифте вес P = m(g ± a).',
 T:{
  a:{s:'a', u:'м/с²', dim:'acc', d:'ускорение', uses:[], f:(p, g) => nwS(p, g).a, wrong:(p, g) => { const k = nwS(p, g); return [[k.F1 != null ? (k.F1 + k.F2) / k.m : NaN, 'Перпендикулярные силы складываются как векторы: F = √(F₁² + F₂²)']]; }},
  F:{s:'F', u:'Н', dim:'F', d:'сила', uses:[], f:(p, g) => nwS(p, g).F}, m:{s:'m', u:'кг', dim:'m', d:'масса', uses:[], f:(p, g) => nwS(p, g).m},
  P:{s:'P', u:'Н', dim:'F', d:'вес тела', uses:[], f:(p, g) => nwS(p, g).P, wrong:(p, g) => { const k = nwS(p, g); return [[k.m * g, 'В лифте с ускорением вес не равен mg'], [k.m * (g - p.lift * k.a), 'Проверьте направление ускорения: при разгоне вверх вес больше mg']]; }},
 },
 scene(p, key, g){
  if (p.lift){ const up = p.lift > 0;
   return {title:'Вес тела в лифте', T:2.6, axes:[], items:[{t:'line', pts:[[2, 0], [8, 0], [8, 7], [2, 7], [2, 0]], w:3}, {t:'line', pts:[[5, 7], [5, 10]]}, {t:'pt', id:'L', x:5, y:3.5}, {t:'box', id:'b', x:5, y:0.7, w:1.6, h:1.4, c:'metal', label:'m'}],
    motions:[{id:'b', t:[0, 2.4], type:'kin', v:[0, 0], a:[0, 0.5]}],
    vectors:[V0({on:'b', k:'F', s:'mg', angle:-90, len:1.6, d:'Сила тяжести'}), V0({on:'b', off:[0.4, 0.7], k:'F', s:'N', angle:90, len:up ? 2.1 : 1.1, d:'Сила реакции пола; вес по модулю равен N'}), V0({on:'b', off:[-1.4, 0], k:'a', s:'a', angle:up ? 90 : -90, len:0.9, d:'Ускорение лифта'})],
    notes:['Вес — сила, с которой тело давит на пол лифта: P = N', up ? 'Ускорение вверх: N − mg = ma, вес больше mg' : 'Ускорение вниз: mg − N = ma, вес меньше mg', 'Направление скорости не важно — важно направление ускорения']}; }
  const two = p.k.F1 != null;
  return {title:'Второй закон Ньютона', T:2.6, axes:[], items:[{t:'ground', x1:-1, x2:13, y:0}, {t:'box', id:'b', x:2, y:0.6, w:1.6, h:1.2, c:'blue', label:'m'}],
   motions:[{id:'b', t:[0, 2.4], type:'kin', v:[0, 0], a:[1.6, 0]}],
   vectors:two ? [V0({on:'b', k:'F', s:'F_1', angle:0, len:1.5, d:'Первая сила'}), V0({on:'b', k:'F', s:'F_2', angle:90, len:2, d:'Вторая сила, перпендикулярна первой'}), V0({on:'b', k:'F', s:'F', angle:53, len:2.5, d:'Равнодействующая F = √(F₁² + F₂²)'})] : [V0({on:'b', off:[0.8, 0], k:'F', s:'F', angle:0, len:1.8, d:'Равнодействующая сила'}), V0({on:'b', off:[0, 0.9], k:'a', s:'a', angle:0, len:1.2, d:'Ускорение — сонаправлено с равнодействующей'}), V0({on:'b', off:[0, 1.5], k:'v', s:'v', live:'v', len:1.6, d:'Скорость растёт'})],
   notes:['Ускорение направлено так же, как равнодействующая сила', 'a = F/m: чем больше масса, тем меньше ускорение', two ? 'Перпендикулярные силы складываются по правилу параллелограмма' : 'Сила постоянна — скорость растёт равномерно']};
 }});

/* ---------- harmonic oscillations: equation, amplitude, phase times ---------- */
function hmS(p){ const r = {T:p.T, A:p.A}; if (r.T == null && p.nu) r.T = 1 / p.nu; if (r.T == null && p.w) r.T = 2 * Math.PI / p.w; if (r.T != null) { r.nu = 1 / r.T; r.w = 2 * Math.PI / r.T; if (p.want) r.tph = p.want === p.start ? r.T / 2 : r.T / 4; } return r; }
def({id:'harmonic', name:'Гармонические колебания',
 seeds:['Смещение груза пружинного маятника меняется по закону x = A sin(2πt/T), где период T = 1 с. Через какое минимальное время кинетическая энергия маятника достигнет минимального значения?',
  'Колебательное движение тела задано уравнением x = a sin(bt + π/2), где a = 5 см, b = 3 с⁻¹. Чему равна амплитуда колебаний? Скорость тела меняется по закону v = 0,03 sin 2πt.',
  'Частота гармонических колебаний груза на пружине 4 Гц. В некоторый момент кинетическая энергия груза достигает максимума. Через какое минимальное время она достигнет минимума?'],
 read(Q){
  const lo = Q.lo, p = {}, given = [], miss = new Set();
  const T = take(Q, 'time', /период\S*\s*(т\s*=|t\s*=|равен|составляет)?\s*$|т\s*=\s*$|t\s*=\s*$/i, {strict:true}); if (T){ p.T = T.si; given.push(gq('T', T, 'период')); }
  const nu = take(Q, 'nu', null); if (nu){ p.nu = nu.si; given.push(gq('ν', nu, 'частота')); }
  const wm = lo.match(/(синус|косинус|sin|cos)\s*\(?\s*\(?\s*(\d+(?:[.,]\d+)?)?\s*(пи|π)\s*\)?\s*t/); if (wm && !p.T && !p.nu){ p.w = (wm[2] ? parseFloat(wm[2].replace(',', '.')) : 1) * Math.PI; given.push({s:'ω', v:(wm[2] || '') + 'π рад/с', d:'циклическая частота из уравнения'}); }
  const om = Q.qs.find(q => !q.used && /ω\s*=\s*$|b\s*=\s*$/.test(q.ctx.slice(-6))); if (om && !p.w){ om.used = true; p.w = om.val; }
  const am = lo.match(/(x|v)\s*=\s*([\d.,·\s^()\-]+?)\s*(синус|косинус|sin|cos)/); if (am){ const q = scan(prep(am[2]))[0]; if (q){ p.A = q.si; given.push({s:am[1] === 'v' ? 'v_max' : 'A', v:q.str, d:'амплитуда из уравнения'}); } }
  if (p.A == null){ const a = Q.qs.find(q => !q.used && /\s(a|а)\s*=\s*$/.test(q.ctx.slice(-5))); if (a){ a.used = true; p.A = a.si; given.push(gq('A', a, 'амплитуда')); } }
  p.start = /косинус|cos/.test(lo) && !/кинетическ\S*\s+(энерги\S*\s+)?(\S+\s+)?достига\S*\s+максим/.test(lo) ? 'ext' : 'eq';
  if (/потенциальн\S*\s+энерги\S*\s+(\S+\s+){0,2}был\S*\s+максимальн|кинетическ\S*\s+энерги\S*\s+(\S+\s+){0,2}был\S*\s+минимальн/.test(lo)) p.start = 'ext';
  const qm = Q.qmain || Q.question, ek = /кинетическ/.test(qm), ep = /потенциальн/.test(qm), mx = /максим/.test(qm), mn = /миним/.test(qm), back = /исходн|вернется|снова/.test(qm);
  p.want = back ? p.start : (ek && mn) || (ep && mx) ? 'ext' : (ek && mx) || (ep && mn) ? 'eq' : null;
  if (!/колеба|маятник|гармоническ|синус|косинус/.test(lo)) miss.add('osc');
  return {p, given, miss};
 },
 targets:[[/через какое|спустя какое|какое минимальное время|за какое минимальное/, 'tph'], [/амплитуд/, 'A'], [/период/, 'T'], [/циклическ/, 'w'], [/частот/, 'nu']],
 defT:p => p.want ? 'tph' : 'A',
 hint:'За период тело проходит положение равновесия дважды. От положения равновесия до крайней точки — четверть периода, T/4.',
 T:{
  tph:{s:'t', u:'с', dim:'time', d:'время', uses:[], f:p => hmS(p).tph, wrong:p => { const r = hmS(p); return [[r.T, 'За целый период система возвращается в то же состояние; здесь нужна его часть'], [r.T / 2 === r.tph ? r.T / 4 : r.T / 2, 'Нарисуйте график x(t): где кинетическая энергия максимальна, а где минимальна?']]; }},
  A:{s:'A', u:'м', dim:'len', d:'амплитуда', uses:[], f:p => p.A}, T:{s:'T', u:'с', dim:'time', d:'период', uses:[], f:p => hmS(p).T}, nu:{s:'ν', u:'Гц', dim:'nu', d:'частота', uses:[], f:p => hmS(p).nu}, w:{s:'ω', u:'рад/с', dim:'omega', d:'циклическая частота', uses:[], f:p => hmS(p).w},
 },
 scene(p){
  const cosine = p.start === 'ext', pts = []; for (let i = 0; i <= 40; i++){ const u = i / 40, y = cosine ? Math.cos(2 * Math.PI * u * 1.05) : Math.sin(2 * Math.PI * u * 1.05); pts.push([u * 1.0, 0.5 + 0.42 * y]); }
  const w = 2 * Math.PI / 2.4;
  return {title:'Гармонические колебания', T:4.8, axes:[],
   items:[{t:'ground', x1:0.4, x2:12, y:0}, {t:'poly', pts:[[0, 0], [0.4, 0], [0.4, 2.6], [0, 2.6]], hatch:true}, {t:'line', pts:[[6.6, -0.3], [6.6, 2.4]], dash:true, label:'x = 0'}, {t:'spring', a:[0.4, 0.65], b:'b:left', n:10}, {t:'box', id:'b', x:cosine ? 8.6 : 6.6, y:0.65, w:1.4, h:1.3, c:'metal', label:'m'},
    {t:'plot', box:[0, 3.6, 12, 8.4], xl:'t', yl:'x', curves:[{pts, arrow:false}], marks:[{u:0.25, v:0.5 + 0.42 * (cosine ? 0 : 1), s:'T/4'}, {u:0.5, v:0.5 + 0.42 * (cosine ? -1 : 0), s:'T/2'}]}],
   motions:[cosine ? {id:'b', t:[0, 4.8], type:'osc', A:[2, 0], w, ph:0} : {id:'b', t:[0, 4.8], type:'osc', A:[2, 0], w}],
   vectors:[V0({on:'b', off:[0, 0.9], k:'v', s:'v', live:'v', len:1.6, d:'Скорость — максимальна в положении равновесия'})],
   notes:['В положении равновесия скорость и кинетическая энергия максимальны', 'В крайних точках скорость равна нулю, а потенциальная энергия максимальна', 'От равновесия до крайней точки — четверть периода T/4']};
 }});

/* ---------- classifier: naive Bayes, learns from corrections ---------- */
const STOP = new Set('и в во на с со к ко по от до из за о об а но же ли не что как это его ее их при для под над без то также который которая которое которые этого этой был была было были будет если или чтобы найдите найти определите какой какая какую каково ответ дайте выразите'.split(' '));
function toks(text){
  const s = prep(text), out = new Set();
  for (const w of s.toLowerCase().match(/[a-zа-я]+/g) || []){ if (w.length < 3 || STOP.has(w)) continue; out.add(w.slice(0, 6)); }
  for (const q of scan(s)) if (q.dim) out.add('#' + q.dim);
  return [...out];
}
let model = null;
function train(extra){
  const cnt = {}, tot = {}, vocab = new Set();
  const add = (label, text, w) => { for (const t of toks(text)){ (cnt[label] ||= {})[t] = (cnt[label][t] || 0) + w; tot[label] = (tot[label] || 0) + w; vocab.add(t); } };
  for (const T of TYPES) for (const s of T.seeds) add(T.id, s, 1);
  for (const e of extra) if (TYPES.some(T => T.id === e.label)) add(e.label, e.text, 3);
  model = {cnt, tot, vocab};
}
function classify(Q){
  const ts = toks(Q.raw).filter(t => model.vocab.has(t)), V = model.vocab.size + 1, res = [];
  for (const T of TYPES){
    const c = model.cnt[T.id] || {}, tot = model.tot[T.id] || 0;
    let lp = 0; for (const t of ts) lp += Math.log(((c[t] || 0) + 0.3) / (tot + 0.3 * V));
    Q.qs.forEach(q => q.used = false);
    let miss = 0, strong = false; try { const r = T.read(Q); miss = r.miss.size; strong = !!(r.p && r.p.strong); } catch { miss = 9; }
    res.push({id:T.id, s:lp - 1.5 * miss + (strong ? 9 : 0)});
  }
  const mx = Math.max(...res.map(r => r.s)), z = res.reduce((s, r) => s + Math.exp((r.s - mx) / 2), 0);
  res.forEach(r => r.p = Math.exp((r.s - mx) / 2) / z);
  return res.sort((a, b) => b.s - a.s);
}
function analyze(text, force){
  const Q = parseQ(text), ranking = classify(Q), id = force || ranking[0].id, T = TYPES.find(t => t.id === id);
  Q.qs.forEach(q => q.used = false);
  const r = T.read(Q);
  let key = null; for (const q of [Q.qmain, Q.question]){ for (const [re, k] of T.targets) if (re.test(q) && T.T[k]){ key = k; break; } if (key) break; }
  key ||= T.defT(r.p);
  r.p._q = Q.question;
  const t0 = T.T[key], tt = t0.dynamic ? Object.assign({}, t0, t0.dynamic(r.p)) : t0;
  return {Q, T, ranking, p:r.p, given:r.given, miss:r.miss, key, tt, conf:(ranking.find(x => x.id === id) || {}).p || 0};
}


/* ---------- answer check: the correct answer never leaves this function ---------- */
const NAMES = {al:'угол', v0:'начальная скорость', h0:'высота', m:'масса', m1:'масса первого тела', m2:'масса второго тела', L:'путь', F:'сила тяги', l:'длина нити', k:'жёсткость пружины', A:'амплитуда', B:'индукция поля', v:'скорость', q:'заряд', r:'расстояние', E:'ЭДС', R:'сопротивление', Ff:'фокусное расстояние', d:'расстояние до предмета', h:'высота предмета', v1:'скорость первого тела'};
const showU = u => supS(String(u || '').replace('м/с^2', 'м/с²'));
const usesOf = an => { const t = an.tt || an.T.T[an.key]; return (typeof t.uses === 'function' ? t.uses(an.p) : t.uses || []).filter(k => an.miss.has(k)); };
const unitF = u => { const U = unitBy(u || ''); return U && U.f != null ? U.f : 1; };
function toSI(str, t, Q){
  const q = scan(prep(str))[0]; if (!q) return null;
  if (q.unit){ if (q.dim !== t.dim) return {bad:q.unit}; return {x:q.si, tol:q.tolRaw * q.f, neg:q.val < 0}; }
  const f = Q.au && Q.au.dim === t.dim ? Q.au.f : unitF(t.u);
  return {x:q.val * f, tol:q.tolRaw * f, neg:q.val < 0};
}
function judge(an, ansText, keyText){
  const t = an.tt || an.T.T[an.key], miss = usesOf(an);
  if (miss.length) return {v:'unclear', c:'В условии не нашёл: ' + miss.map(k => NAMES[k] || k).join(', ') + '. Без этого проверить не могу.'};
  const s = toSI(ansText, t, an.Q);
  if (!s) return {v:'unclear', c:'Не вижу числа в ответе.'};
  if (s.bad) return {v:'close', c:`Единицы «${showU(s.bad)}» не подходят: ищем величину, которая измеряется в ${showU(t.u)}.`};
  const truths = [];
  let calc = [];
  for (const g of [...new Set([an.Q.g, 10, 9.8, 9.81])]){ const y = t.f(an.p, g, an.Q); if (y != null && Number.isFinite(y)) calc.push([Math.abs(y), g]); }
  if (keyText){ const k = toSI(keyText, t, an.Q); if (k && !k.bad) truths.push([Math.abs(k.x), 'key']); }
  if (!truths.length) truths.push(...calc);
  if (!truths.length) return {v:'unclear', c:'Для этого вопроса не хватает данных в условии.'};
  const near = (x, y) => Math.abs(x - y) <= Math.max(0.02 * Math.abs(y), s.tol, 1e-15);
  const x = s.x;
  for (const [y, g] of truths) if (near(Math.abs(x), y)){
    if (s.neg) return {v:'close', c:'Число верное, но спрашивают модуль величины — без минуса.'};
    if (g === 'key') return {v:'correct', c:calc.length && !calc.some(([z]) => near(z, y)) ? 'Совпадает с ответом из сборника. Мой расчёт с ним не сходится — возможно, я неверно прочитал условие: проверьте «Дано».' : 'Совпадает с ответом из сборника.'};
    return {v:'correct', c:g !== an.Q.g && an.Q.g === 10 ? 'Верно. В ЕГЭ обычно берут g = 10 м/с² — сверьте округление.' : 'Ответ совпал с моим расчётом.'};
  }
  for (const [y] of truths) for (let k = -9; k <= 9; k++) if (k && near(Math.abs(x) * 10 ** k, y)) return {v:'close', c:'Похоже, ошибка в переводе единиц или в приставке (см → м, г → кг, мкКл → Кл). Проверьте, в каких единицах просят ответ.'};
  const g0 = an.Q.g, ref = truths[0][0], wr = t.wrong ? t.wrong(an.p, g0) : [];
  for (const [w, hint] of wr) if (Number.isFinite(w) && !near(Math.abs(w), ref) && near(Math.abs(x), Math.abs(w))) return {v:'wrong', c:hint, hint:true};
  return {v:'wrong', c:an.T.hint, hint:true};
}

/* ---------- famous experiments: drawing + history ---------- */
const EXPS = [], exp = o => (EXPS.push(o), o);
const rng = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const TX = (x, y, s, when) => when ? {t:'text', x, y, s, when} : {t:'text', x, y, s};
const V0 = (o) => Object.assign({px:'', py:''}, o);
const SEC = ['Механика и давление', 'Молекулярная физика и теплота', 'Электричество и магнетизм', 'Оптика и свет', 'Атом и ядро'];

exp({id:'galileo', sec:0, name:'Опыт Галилея', full:'Падение тел разной массы', au:'Г. Галилей', who:'Галилео Галилей', where:'Италия', year:'конец XVI — начало XVII в.',
 why:'Проверить утверждение Аристотеля, что тяжёлые тела падают быстрее лёгких.',
 how:'По легенде, Галилей бросал шары разной массы с Пизанской башни. Достоверно известны его опыты с шарами, скатывающимися по наклонному жёлобу (описаны в 1638 г.): так падение «замедлялось», и его можно было измерить.',
 result:'Если сопротивление воздуха мало, тела разной массы падают одинаково — с одним и тем же ускорением. Пройденный путь растёт пропорционально квадрату времени: s ~ t².',
 res:'все тела падают с одинаковым ускорением', meaning:'Начало кинематики: понятия ускорения и равноускоренного движения, ускорение свободного падения g. Позже это наглядно показала «трубка Ньютона»: в трубке без воздуха перо и дробинка падают одновременно.',
 keys:'галилей пизанская башня падение тел свободное падение шары разной массы аристотель наклонный желоб трубка ньютона перо дробинка ускорение',
 watch:['Шары разной массы отпущены одновременно — и приземляются одновременно', 'Скорость растёт: за равные промежутки времени тело проходит всё больший путь', 'Справа — трубка Ньютона: без воздуха перо падает так же, как дробинка'],
 scene(){ const gd = 2 * 9.75 / 4, gt = 2 * 8.45 / 4;
  return {T:2.6, axes:[], items:[{t:'ground', x1:-2, x2:11, y:0}, {t:'poly', pts:[[0, 0], [2.6, 0], [2.6, 10], [0, 10]], c:'light'}, {t:'poly', pts:[[-0.3, 10], [2.9, 10], [2.9, 10.3], [-0.3, 10.3]], hatch:true}, {t:'dim', a:[-0.9, 0], b:[-0.9, 10], label:'h'},
   {t:'path', of:'b1', grow:true}, {t:'ball', id:'b1', x:3.4, y:10.2, r:0.45, c:'metal', label:'m_1'}, {t:'ball', id:'b2', x:4.6, y:10, r:0.25, c:'gold', label:'m_2'},
   {t:'line', pts:[[8, 0.6], [8, 9.6], [9.6, 9.6], [9.6, 0.6], [8, 0.6]], c:'glass', w:2.5}, TX(8.8, 10.3, 'трубка Ньютона, воздух откачан'),
   {t:'ball', id:'p', x:8.45, y:9.2, r:0.15, c:'metal'}, {t:'box', id:'fe', x:9.1, y:9.2, w:0.6, h:0.12, rot:12, c:'light'}],
   vectors:[V0({on:'b1', off:[-0.8, 0], k:'a', s:'g', angle:-90, len:1, d:'Ускорение тяжёлого шара'}), V0({on:'b2', off:[0.6, 0], k:'a', s:'g', angle:-90, len:1, d:'Ускорение лёгкого шара — такое же'})],
   motions:[{id:'b1', t:[0, 2], type:'kin', v:[0, 0], a:[0, -gd]}, {id:'b2', t:[0, 2], type:'kin', v:[0, 0], a:[0, -gd]}, {id:'p', t:[0, 2], type:'kin', v:[0, 0], a:[0, -gt]}, {id:'fe', t:[0, 2], type:'kin', v:[0, 0], a:[0, -gt]}]}; }});

exp({id:'cavendish', sec:0, name:'Опыт Кавендиша', full:'Крутильные весы и гравитационная постоянная', au:'Г. Кавендиш', who:'Генри Кавендиш (прибор задумал Джон Мичелл)', where:'Англия', year:'1797–1798',
 why:'Измерить притяжение между телами в лаборатории и определить среднюю плотность Земли.',
 how:'Лёгкое коромысло с двумя маленькими свинцовыми шарами висело на тонкой нити. К ним подносили два больших шара (около 160 кг каждый). Шары притягивались, коромысло поворачивалось и закручивало нить; угол поворота Кавендиш наблюдал через зрительную трубу.',
 result:'Средняя плотность Земли ≈ 5,45 г/см³ (современное значение 5,51). Из этих данных позже вычислили гравитационную постоянную G ≈ 6,67·10⁻¹¹ Н·м²/кг².',
 res:'измерено притяжение тел в лаборатории, найдена постоянная G', meaning:'Закон всемирного тяготения проверен в лаборатории, и стало возможно вычислить массу Земли. Опыт называют «взвешиванием Земли».',
 keys:'кавендиш крутильные весы гравитационная постоянная тяготение всемирного тяготения взвешивание земли масса земли плотность земли свинцовые шары мичелл',
 watch:['Маленькие шары притягиваются к большим — коромысло поворачивается и закручивает нить', 'Сила притяжения крошечная — порядка 10⁻⁷ Н, поэтому нужна очень тонкая нить', 'Это вид сверху: нить подвеса — в центре'],
 scene(){ return {T:3.4, axes:[], items:[{t:'ring', x:0, y:0, r:5.2, dash:true, label:'вид сверху'}, {t:'ball', x:3.1, y:-1.75, r:0.85, c:'metal', label:'M'}, {t:'ball', x:-3.1, y:1.75, r:0.85, c:'metal', label:'M'},
   {t:'rod', id:'r', x:0, y:0, len:6.2, kind:'balls', r:0.32, c:'metal', labels:['m', 'm']}, {t:'dot', x:0, y:0, label:'нить'}, {t:'angle', at:[0, 0], r:2.2, a1:-9, a2:0, label:'φ', when:[3, 99]}],
   vectors:[V0({on:'r', end:1, k:'F', s:'F', toward:[3.1, -1.75], len:0.55, d:'Сила притяжения маленького шара к большому'}), V0({on:'r', end:-1, k:'F', s:'F', toward:[-3.1, 1.75], len:0.55})],
   motions:[{id:'r', t:[0.5, 3], type:'rot', to:-9}]}; }});

exp({id:'torricelli', sec:0, name:'Опыт Торричелли', full:'Ртутный столб и атмосферное давление', au:'Э. Торричелли', who:'Эванджелиста Торричелли (опыт выполнил его ученик Винченцо Вивиани)', where:'Италия', year:'1643',
 why:'Объяснить, почему насосы не поднимают воду выше примерно 10 м, и доказать, что воздух давит на всё вокруг.',
 how:'Стеклянную трубку длиной около 1 м, запаянную с одного конца, заполнили ртутью, закрыли отверстие и перевернули в чашу с ртутью. Затем отверстие открыли.',
 result:'Ртуть опустилась, но не вся: остался столб высотой около 760 мм. Его удерживает атмосферное давление — оно равно давлению этого столба (≈ 101 кПа). Над ртутью в трубке образовалась пустота.',
 res:'атмосферное давление уравновешивает столб ртути ≈ 760 мм', meaning:'Доказано существование атмосферного давления и пустоты. Появились ртутный барометр и единица давления «миллиметр ртутного столба».',
 keys:'торричелли ртуть ртутный столб трубка чаша атмосферное давление барометр 760 мм торричеллиева пустота вакуум вивиани',
 watch:['Ртуть опускается не до конца — её удерживает давление воздуха на ртуть в чаше', 'Высота столба ≈ 760 мм не зависит от наклона и ширины трубки', 'Над ртутью остаётся пустота — «торричеллиева пустота»'],
 scene(){ return {T:3.2, axes:[], motions:[], items:[{t:'level', x:0, y:0, w:6, h:0.9, c:'hg'}, {t:'line', pts:[[0, 1.5], [0, 0], [6, 0], [6, 1.5]]},
   {t:'level', x:2.6, y:0.3, w:0.8, h:10, h2:8.2, span:[0.6, 2.6], c:'hg'}, {t:'line', pts:[[2.6, 0.3], [2.6, 10.3], [3.4, 10.3], [3.4, 0.3]], c:'glass', w:2.5},
   TX(5.6, 9.7, 'пустота', [2.6, 99]), {t:'line', pts:[[3.45, 9.4], [4.6, 9.6]], dash:true, when:[2.6, 99]}, {t:'dim', a:[4.3, 0.9], b:[4.3, 8.5], label:'760 мм', when:[2.6, 99]}],
   vectors:[V0({at:[1.1, 2.7], k:'o', s:'p_{атм}', angle:-90, len:1.3, d:'Атмосферное давление на ртуть в чаше'}), V0({at:[5, 2.7], k:'o', s:'p_{атм}', angle:-90, len:1.3})]}; }});

exp({id:'magdeburg', sec:0, name:'Магдебургские полушария', full:'Опыт Отто фон Герике', au:'О. фон Герике', who:'Отто фон Герике', where:'Германия', year:'1654–1663 (самый известный показ — в Магдебурге)',
 why:'Наглядно показать силу атмосферного давления.',
 how:'Два медных полушария сложили в шар и откачали из него воздух насосом, который изобрёл сам Герике. Затем полушария пытались растащить упряжки лошадей.',
 result:'Даже 16 лошадей (по 8 с каждой стороны) не смогли разорвать полушария. Когда внутрь впустили воздух, полушария распались сами.',
 res:'показана огромная сила атмосферного давления', meaning:'Наглядное доказательство атмосферного давления. Изобретение воздушного насоса открыло путь к опытам с вакуумом.',
 keys:'магдебургские полушария герике лошади откачали воздух насос вакуум атмосферное давление медные полушария магдебург',
 watch:['Воздух из шара откачан: снаружи давит атмосфера, а изнутри давить нечему', 'Сила давления на каждое полушарие — около 10⁴ Н, лошади не справляются', 'Когда внутрь впустили воздух, полушария распались сами'],
 scene(){ const P = []; for (let i = 0; i < 10; i++){ const a = (i * 36 + 18) * D2R; P.push(V0({at:[Math.cos(a) * 3.2, 3 + Math.sin(a) * 3.2], k:'o', s:i ? '' : 'p_{атм}', toward:[0, 3], len:0.8, when:[0, 3.3], d:i ? '' : 'Атмосфера давит на шар со всех сторон'})); }
  return {T:5.2, axes:[], items:[{t:'rope', pts:['hl:left', [-7, 3]]}, {t:'rope', pts:['hr:right', [7, 3]]}, {t:'hemi', id:'hl', x:0, y:3, r:2, side:'l', c:'metal'}, {t:'hemi', id:'hr', x:0, y:3, r:2, side:'r', c:'metal'},
   TX(-7.6, 4.2, '8 лошадей'), TX(7.6, 4.2, '8 лошадей'), TX(0, 3.2, 'вакуум', [0, 3.3]), TX(0, 6.6, 'внутрь впустили воздух', [3.4, 99])],
   vectors:[V0({at:[-7, 3], k:'F', s:'F', angle:180, len:1.5, d:'Лошади тянут полушария в разные стороны'}), V0({at:[7, 3], k:'F', s:'F', angle:0, len:1.5})].concat(P),
   motions:[{id:'hl', t:[0, 3.3], type:'osc', A:[-0.05, 0], w:14}, {id:'hr', t:[0, 3.3], type:'osc', A:[0.05, 0], w:14}, {id:'hl', t:[3.6, 5], type:'move', to:[-1.6, 3]}, {id:'hr', t:[3.6, 5], type:'move', to:[1.6, 3]}]}; }});

exp({id:'brown', sec:1, name:'Броуновское движение', full:'Опыты Броуна и Перрена', au:'Р. Броун, Ж. Перрен', who:'Роберт Броун (наблюдение), Жан Перрен (точные измерения)', where:'Англия, Франция', year:'1827; 1908–1909',
 why:'Броун изучал под микроскопом пыльцу растений. Перрен проверял теорию броуновского движения Эйнштейна и Смолуховского (1905–1906).',
 how:'В микроскоп наблюдали крошечные частицы, взвешенные в жидкости: у Броуна — частицы из пыльцевых зёрен, у Перрена — шарики смолы гуммигута. Перрен отмечал положения частицы через равные промежутки времени.',
 result:'Частицы движутся беспорядочно, и движение никогда не прекращается; оно сильнее при высокой температуре и у более мелких частиц. Перрен определил постоянную Авогадро ≈ 6·10²³ моль⁻¹.',
 res:'доказано, что молекулы существуют и беспорядочно движутся', meaning:'Прямое доказательство существования молекул и их теплового движения — основа молекулярно-кинетической теории. Нобелевская премия Перрену (1926).',
 keys:'броун броуновское движение перрен пыльца микроскоп частицы хаотичное беспорядочное движение молекулы авогадро гуммигут мкт взвешенные частицы',
 watch:['Крупную частицу со всех сторон толкают невидимые молекулы (синие точки)', 'Удары не уравновешиваются — частица беспорядочно блуждает', 'Движение никогда не прекращается: молекулы движутся всегда'],
 scene(){ const R = rng(11), T = 8, items = [{t:'ring', x:0, y:0, r:5, label:'поле зрения микроскопа'}], motions = [];
  const walk = (n, step, lim, x, y) => { const pts = [[x, y]]; for (let i = 0; i < n; i++){ const a = R() * 2 * Math.PI, s = step * (0.5 + R()); let nx = x + Math.cos(a) * s, ny = y + Math.sin(a) * s; if (Math.hypot(nx, ny) > lim){ nx = x - Math.cos(a) * s; ny = y - Math.sin(a) * s; } if (Math.hypot(nx, ny) > lim){ nx = x; ny = y; } x = nx; y = ny; pts.push([x, y]); } return pts; };
  for (let i = 0; i < 36; i++){ const a = R() * 2 * Math.PI, r = Math.sqrt(R()) * 4.5, id = 'm' + i, x = Math.cos(a) * r, y = Math.sin(a) * r; items.push({t:'ball', id, x, y, r:0.07, c:'blue'}); motions.push({id, t:[0, T], type:'track', pts:walk(44, 0.9, 4.8, x, y)}); }
  items.push({t:'path', of:'P', grow:true}, {t:'ball', id:'P', x:0, y:0, r:0.55, c:'gold'});
  motions.push({id:'P', t:[0, T], type:'track', pts:walk(26, 0.55, 3.3, 0, 0)});
  return {T, items, motions, vectors:[], axes:[]}; }});

exp({id:'stern', sec:1, name:'Опыт Штерна', full:'Измерение скоростей атомов', au:'О. Штерн', who:'Отто Штерн', where:'Германия', year:'1920',
 why:'Измерить скорость теплового движения атомов и проверить молекулярно-кинетическую теорию.',
 how:'По оси двух цилиндров натянули платиновую нить, покрытую серебром. При нагревании атомы серебра испарялись, вылетали через узкую щель во внутреннем цилиндре и оседали полоской на внешнем. Воздух из прибора откачивали, а цилиндры можно было быстро вращать.',
 result:'При вращении полоска серебра смещалась и размывалась. По смещению, радиусам цилиндров и частоте вращения нашли скорости атомов — несколько сотен метров в секунду; они совпали с расчётом по теории.',
 res:'измерены скорости атомов — сотни метров в секунду', meaning:'Подтверждение молекулярно-кинетической теории и того, что атомы движутся с разными скоростями (распределение по скоростям).',
 keys:'штерн скорость молекул скорости атомов атомы серебра вращающиеся цилиндры щель платиновая нить распределение скоростей мкт',
 watch:['Без вращения атомы серебра оседают точно напротив щели — в точке A', 'При вращении, пока атомы летят, цилиндр успевает повернуться: полоска смещается в точку B', 'Чем быстрее атомы, тем меньше смещение — по нему и находят скорость'],
 scene(){ const items = [{t:'ring', x:0, y:0, r:5, c:'metal'}, TX(4.4, -4.6, 'внешний цилиндр'), {t:'ring', x:0, y:0, r:1.6, gap:[84, 96]}, {t:'dot', x:0, y:0, label:'нить с серебром'}], motions = [];
  const curve = []; for (let s = 0; s <= 1.0001; s += 0.1){ const r = 5 * s, a = (90 - 16 * Math.max(0, (r - 1.6) / 3.4)) * D2R; curve.push([r * Math.cos(a), r * Math.sin(a)]); }
  for (let i = 0; i < 5; i++){ const t0 = 0.2 + i * 0.35; items.push({t:'ball', id:'a' + i, x:0, y:0, r:0.1, c:'metal', when:[t0, t0 + 1]}); motions.push({id:'a' + i, t:[t0, t0 + 1], type:'track', pts:[[0, 0], [0, 5]]}); }
  for (let i = 0; i < 5; i++){ const t0 = 3.4 + i * 0.35; items.push({t:'ball', id:'b' + i, x:0, y:0, r:0.1, c:'metal', when:[t0, t0 + 1]}); motions.push({id:'b' + i, t:[t0, t0 + 1], type:'track', pts:curve}); }
  const e = curve[curve.length - 1];
  items.push({t:'dot', x:0, y:5, size:5, c:'dark', label:'A', when:[1.2, 99]}, {t:'dot', x:e[0], y:e[1], size:5, c:'dark', label:'B', when:[4.4, 99]}, {t:'angle', at:[0, 0], r:5.7, a1:74, a2:90, label:'Δφ', when:[4.6, 99]},
   TX(0, -6.2, 'цилиндры неподвижны', [0, 3]), TX(0, -6.2, 'цилиндры вращаются', [3, 99]));
  return {T:6.2, items, motions, vectors:[], axes:[]}; }});

exp({id:'joule', sec:1, name:'Опыт Джоуля', full:'Механический эквивалент теплоты', au:'Дж. Джоуль', who:'Джеймс Прескотт Джоуль', where:'Англия', year:'1843–1850',
 why:'Выяснить, сколько механической работы нужно, чтобы нагреть воду, — то есть связать работу и количество теплоты.',
 how:'Опускающиеся грузы раскручивали мешалку с лопастями в сосуде с водой. Трение лопастей о воду нагревало её; Джоуль измерял работу грузов и рост температуры.',
 result:'Одна и та же работа всегда даёт одно и то же количество теплоты: 1 кал ≈ 4,2 Дж — механический эквивалент теплоты.',
 res:'найден механический эквивалент теплоты: 1 кал ≈ 4,2 Дж', meaning:'Теплота — форма энергии. Опыт лёг в основу закона сохранения энергии и первого закона термодинамики; в честь Джоуля названа единица энергии.',
 keys:'джоуль механический эквивалент теплоты мешалка лопасти грузы нагревание воды работа количество теплоты калория закон сохранения энергии калориметр',
 watch:['Опускаясь, грузы раскручивают мешалку в воде', 'Вода нагревается — столбик термометра ползёт вверх', 'Работа грузов mgh переходит во внутреннюю энергию воды'],
 scene(){ const sp = (id) => ({id, t:[0, 4.5], type:'spin', w:0, e:1.6});
  return {T:4.8, axes:[], items:[{t:'level', x:2, y:1, w:6, h:4, c:'water'}, {t:'line', pts:[[2, 6], [2, 1], [8, 1], [8, 6]], w:2.5}, {t:'line', pts:[[5, 3], [5, 8.6]]}, {t:'rod', id:'pd', x:5, y:3, len:3.4, kind:'cross'},
   {t:'rope', pts:[[4.55, 8.6], [0.6, 9.8]]}, {t:'rope', pts:['wl:top', [0.2, 9.4]]}, {t:'rope', pts:[[5.45, 8.6], [9.4, 9.8]]}, {t:'rope', pts:['wr:top', [9.8, 9.4]]},
   {t:'pulley', id:'dr', x:5, y:8.6, r:0.45}, {t:'pulley', id:'pl', x:0.6, y:9.4, r:0.4}, {t:'pulley', id:'pr', x:9.4, y:9.4, r:0.4},
   {t:'box', id:'wl', x:0.2, y:6.6, w:0.9, h:1.1, c:'metal', label:'m'}, {t:'box', id:'wr', x:9.8, y:6.6, w:0.9, h:1.1, c:'metal', label:'m'},
   {t:'level', x:7.1, y:1.5, w:0.4, h:2.5, h2:4.6, span:[0, 4.5], c:'red'}, {t:'line', pts:[[7.1, 9], [7.1, 1.5], [7.5, 1.5], [7.5, 9]], c:'glass', w:2}, TX(7.3, 9.5, 'термометр'), TX(5, 0.3, 'вода')],
   vectors:[V0({on:'wl', off:[0, -0.6], k:'F', s:'mg', angle:-90, len:1, d:'Сила тяжести груза совершает работу'}), V0({on:'wr', off:[0, -0.6], k:'F', s:'mg', angle:-90, len:1})],
   motions:[{id:'wl', t:[0, 4.5], type:'kin', v:[0, 0], a:[0, -0.5]}, {id:'wr', t:[0, 4.5], type:'kin', v:[0, 0], a:[0, -0.5]}, sp('pd'), sp('dr'), sp('pl'), sp('pr')]}; }});

exp({id:'coulomb', sec:2, name:'Опыт Кулона', full:'Крутильные весы и взаимодействие зарядов', au:'Ш. Кулон', who:'Шарль Огюстен Кулон', where:'Франция', year:'1785',
 why:'Измерить, как сила взаимодействия электрических зарядов зависит от расстояния между ними и от величины зарядов.',
 how:'Внутри стеклянного цилиндра на тонкой упругой нити висело лёгкое коромысло с металлическим шариком. К нему подносили такой же заряженный шарик: шарики отталкивались, нить закручивалась, и по углу закручивания Кулон находил силу. Заряд он делил пополам, касаясь шарика таким же незаряженным.',
 result:'Сила взаимодействия обратно пропорциональна квадрату расстояния и пропорциональна произведению зарядов — закон Кулона: F = k|q₁||q₂|/r².',
 res:'открыт закон взаимодействия зарядов F ~ q₁q₂/r²', meaning:'Начало количественной электростатики. В честь Кулона названа единица заряда.',
 keys:'кулон крутильные весы закон кулона взаимодействие зарядов заряженные шарики коромысло нить сила обратно пропорциональна квадрату расстояния электростатика',
 watch:['Одноимённо заряженные шарики отталкиваются — коромысло поворачивается', 'Угол закручивания нити пропорционален силе — так её и измеряли', 'Это вид сверху: нить подвеса — в центре'],
 scene(){ return {T:3, axes:[], items:[{t:'ring', x:0, y:0, r:5, dash:true, label:'стеклянный цилиндр (вид сверху)'}, {t:'charge', x:3.6, y:-1.1, r:0.38, sign:'+', label:'q_2'},
   {t:'rod', id:'r', x:0, y:0, len:7.2, kind:'charged', r:0.38, labels:['q_1', '']}, {t:'dot', x:0, y:0, label:'нить'}, {t:'angle', at:[0, 0], r:2, a1:0, a2:24, label:'φ', when:[2.6, 99]}],
   vectors:[V0({on:'r', end:1, k:'F', s:'F', away:[3.6, -1.1], len:1.1, d:'Сила отталкивания одноимённых зарядов'})], motions:[{id:'r', t:[0.5, 2.6], type:'rot', to:24}]}; }});

exp({id:'oersted', sec:2, name:'Опыт Эрстеда', full:'Магнитная стрелка и электрический ток', au:'Х. К. Эрстед', who:'Ханс Кристиан Эрстед', where:'Дания', year:'1820',
 why:'Эрстед давно искал связь между электричеством и магнетизмом.',
 how:'Над магнитной стрелкой вдоль неё натянули проводник и пропустили по нему ток от гальванической батареи.',
 result:'Стрелка отклонялась и стремилась встать поперёк провода; при смене направления тока она поворачивалась в противоположную сторону.',
 res:'обнаружено, что электрический ток создаёт магнитное поле', meaning:'Первое доказательство связи электричества и магнетизма: ток создаёт магнитное поле. С этого началась электродинамика.',
 keys:'эрстед магнитная стрелка компас проводник с током отклонение стрелки ток создает магнитное поле гальваническая батарея электромагнетизм',
 watch:['Пока тока нет, стрелка компаса направлена вдоль провода', 'Ток включили — стрелка встала поперёк провода: вокруг тока есть магнитное поле', 'Ток пустили в обратную сторону — стрелка повернулась в другую сторону'],
 scene(){ return {T:6, axes:[], items:[{t:'el', kind:'bat', a:[1, 1.4], b:[1, 3.2], label:'ε', when:[0, 4]}, {t:'el', kind:'bat', a:[1, 3.2], b:[1, 1.4], label:'ε', when:[4, 99]},
   {t:'line', pts:[[1, 3.2], [1, 4.5], [11, 4.5], [11, 0], [6.2, 0]]}, {t:'line', pts:[[3.8, 0], [1, 0], [1, 1.4]]}, {t:'el', kind:'key', a:[3.8, 0], b:[6.2, 0], when:[0, 1.2]}, {t:'line', pts:[[3.8, 0], [6.2, 0]], when:[1.2, 99]},
   {t:'ring', x:6, y:4.5, r:1.5, dash:true}, {t:'rod', id:'n', x:6, y:4.5, len:2.4, kind:'needle'}, TX(6, 6.8, 'тока нет', [0, 1.2]), TX(6, 6.8, 'ток включили', [1.2, 4]), TX(6, 6.8, 'направление тока изменили', [4, 99]), TX(8.6, 2.6, 'компас')],
   vectors:[V0({at:[2.6, 4.5], k:'I', s:'I', angle:0, len:1, when:[1.2, 4], d:'Ток в проводе'}), V0({at:[3.6, 4.5], k:'I', s:'I', angle:180, len:1, when:[4, 99], d:'Ток в обратном направлении'})],
   motions:[{id:'n', t:[1.3, 2.4], type:'rot', to:80}, {id:'n', t:[4.2, 5.6], type:'rot', to:-80}]}; }});

exp({id:'ampere', sec:2, name:'Опыт Ампера', full:'Взаимодействие параллельных токов', au:'А. М. Ампер', who:'Андре-Мари Ампер', where:'Франция', year:'1820',
 why:'После опыта Эрстеда Ампер решил проверить, действуют ли токи друг на друга так же, как ток на магнитную стрелку.',
 how:'Через два параллельных гибких проводника пропускали ток — в одном или в противоположных направлениях.',
 result:'Токи одного направления притягиваются, противоположных — отталкиваются. Сила тем больше, чем больше токи и чем ближе проводники.',
 res:'параллельные токи одного направления притягиваются, противоположных — отталкиваются', meaning:'Основа электродинамики и закона Ампера. Через взаимодействие токов долго определяли единицу силы тока — ампер.',
 keys:'ампер параллельные токи проводники притягиваются отталкиваются взаимодействие токов сила ампера электродинамика',
 watch:['Слева токи текут в одну сторону — проводники притягиваются', 'Справа токи текут в разные стороны — проводники отталкиваются', 'Каждый ток создаёт магнитное поле, которое действует на другой ток'],
 scene(){ const mv = (id, x) => ({id, t:[0.8, 2.4], type:'move', to:[x, 3.75]});
  return {T:3, axes:[], items:[{t:'poly', pts:[[-0.5, 7], [10.5, 7], [10.5, 7.4], [-0.5, 7.4]], hatch:true}, {t:'poly', pts:[[-0.5, 0.1], [10.5, 0.1], [10.5, 0.5], [-0.5, 0.5]], hatch:true},
   {t:'pt', id:'a1', x:1, y:3.75}, {t:'pt', id:'a2', x:3, y:3.75}, {t:'pt', id:'b1', x:7, y:3.75}, {t:'pt', id:'b2', x:9, y:3.75},
   {t:'line', pts:[[1, 7], 'a1', [1, 0.5]], w:2.5, c:'orange'}, {t:'line', pts:[[3, 7], 'a2', [3, 0.5]], w:2.5, c:'orange'}, {t:'line', pts:[[7, 7], 'b1', [7, 0.5]], w:2.5, c:'orange'}, {t:'line', pts:[[9, 7], 'b2', [9, 0.5]], w:2.5, c:'orange'},
   TX(2, 8.2, 'токи в одну сторону'), TX(8, 8.2, 'токи в разные стороны')],
   vectors:[V0({at:[1, 5.4], k:'I', s:'I', angle:90, len:0.9, d:'Ток в проводнике'}), V0({at:[3, 5.4], k:'I', s:'I', angle:90, len:0.9}), V0({at:[7, 5.4], k:'I', s:'I', angle:90, len:0.9}), V0({at:[9, 6.3], k:'I', s:'I', angle:-90, len:0.9}),
    V0({on:'a1', k:'F', s:'F', angle:0, len:0.9, d:'Сила Ампера: токи одного направления притягиваются'}), V0({on:'a2', k:'F', s:'F', angle:180, len:0.9}), V0({on:'b1', k:'F', s:'F', angle:180, len:0.9, d:'Токи противоположных направлений отталкиваются'}), V0({on:'b2', k:'F', s:'F', angle:0, len:0.9})],
   motions:[mv('a1', 1.55), mv('a2', 2.45), mv('b1', 6.45), mv('b2', 9.55)]}; }});

exp({id:'faraday', sec:2, name:'Опыт Фарадея', full:'Электромагнитная индукция', au:'М. Фарадей', who:'Майкл Фарадей', where:'Англия', year:'1831',
 why:'Фарадей поставил задачу «превратить магнетизм в электричество» — получить электрический ток с помощью магнита.',
 how:'Катушку соединили с гальванометром и вдвигали в неё постоянный магнит, выдвигали его; в других опытах включали и выключали ток во второй катушке.',
 result:'Ток в катушке возникает только тогда, когда магнитный поток через неё меняется, — например, при движении магнита. Направление тока зависит от направления движения; когда магнит неподвижен, тока нет.',
 res:'открыта электромагнитная индукция', meaning:'Открытие электромагнитной индукции — основа генераторов, трансформаторов и всей электроэнергетики.',
 keys:'фарадей электромагнитная индукция магнит катушка гальванометр индукционный ток магнитный поток вдвигают магнит генератор',
 watch:['Магнит движется — в катушке появляется ток, стрелка гальванометра отклоняется', 'Магнит вдвигают и выдвигают — стрелка отклоняется в разные стороны', 'В крайних точках магнит на миг останавливается — и стрелка возвращается к нулю'],
 scene(){ const w = 2 * Math.PI / 3, osc = id => ({id, t:[0.4, 6.4], type:'osc', A:[2.4, 0], w});
  return {T:6.6, axes:[], items:[{t:'coil', x:6, y:3, w:4, h:2.4, n:9, label:'катушка'}, {t:'line', pts:[[4, 1.8], [4, -1.5], [5.2, -1.5]]}, {t:'line', pts:[[8, 1.8], [8, -1.5], [6.8, -1.5]]},
   {t:'ring', x:6, y:-1.5, r:0.8}, {t:'rod', id:'g', x:6, y:-1.5, len:0.7, kind:'pointer', rot:90}, TX(6, -2.9, 'гальванометр'),
   {t:'box', id:'mN', x:1.9, y:3, w:1.6, h:0.9, c:'red', label:'N'}, {t:'box', id:'mS', x:0.3, y:3, w:1.6, h:0.9, c:'blue', label:'S'}],
   vectors:[V0({on:'mN', off:[-0.8, 0.9], k:'v', s:'v', live:true, len:1.4, d:'Скорость магнита'})],
   motions:[osc('mN'), osc('mS'), {id:'g', t:[0.4, 6.4], type:'swing', amp:-45, w, ph:Math.PI / 2}]}; }});

exp({id:'millikan', sec:2, name:'Опыт Милликена — Иоффе', full:'Измерение элементарного заряда', au:'Р. Милликен, А. Ф. Иоффе', who:'Роберт Милликен; независимо — Абрам Фёдорович Иоффе', where:'США, Россия', year:'1909–1913',
 why:'Измерить заряд электрона и проверить, может ли заряд делиться на сколь угодно малые части.',
 how:'Мелкие заряженные капли масла (у Иоффе — металлические пылинки) наблюдали в микроскоп между пластинами конденсатора. Подбирая напряжение, добивались, чтобы капля зависла: электрическая сила уравновешивала силу тяжести.',
 result:'Заряд любой капли оказался кратен одному и тому же наименьшему значению — элементарному заряду e ≈ 1,6·10⁻¹⁹ Кл.',
 res:'измерен элементарный заряд e ≈ 1,6·10⁻¹⁹ Кл', meaning:'Доказано, что электрический заряд дискретен. Нобелевская премия Милликену (1923).',
 keys:'милликен иоффе элементарный заряд заряд электрона капли масла пылинки конденсатор пластины зависла капля дискретность заряда',
 watch:['Без поля капля падает с постоянной скоростью — её тормозит воздух', 'Включили поле — капля зависла: qE = mg, отсюда находят заряд капли', 'Напряжение увеличили — капля пошла вверх'],
 scene(){ return {T:5.8, axes:[], items:[{t:'line', pts:[[1, 6], [4.8, 6]], w:4}, {t:'line', pts:[[5.2, 6], [9, 6]], w:4}, {t:'line', pts:[[1, 1], [9, 1]], w:4}, TX(0.4, 5.8, '+'), TX(0.4, 0.8, '−'),
   {t:'field', kind:'E', box:[1.3, 1.3, 8.7, 5.7], dir:-90, when:[2.3, 99]}, {t:'line', pts:[[9, 6], [10.5, 6], [10.5, 4.3]]}, {t:'el', kind:'bat', a:[10.5, 2.7], b:[10.5, 4.3]}, {t:'line', pts:[[10.5, 2.7], [10.5, 1], [9, 1]]},
   TX(5, 8.4, 'пульверизатор с маслом'), {t:'arr', a:[13, 3.5], b:[11.4, 3.5]}, TX(13.6, 4.1, 'микроскоп'),
   {t:'ball', id:'d', x:5, y:7.4, r:0.14, c:'gold'}, {t:'ball', id:'d2', x:3.4, y:7.8, r:0.1, c:'gold'}, {t:'ball', id:'d3', x:6.8, y:7.6, r:0.1, c:'gold'},
   TX(5, 9.4, 'поле выключено', [0, 2.3]), TX(5, 9.4, 'капля зависла: qE = mg', [2.3, 4]), TX(5, 9.4, 'напряжение увеличили', [4, 99])],
   vectors:[V0({on:'d', k:'F', s:'mg', angle:-90, len:1, d:'Сила тяжести капли'}), V0({on:'d', k:'F', s:'qE', angle:90, len:1, when:[2.3, 4], d:'Электрическая сила — уравновешивает силу тяжести'}), V0({on:'d', k:'F', s:'qE', angle:90, len:1.35, when:[4, 99]})],
   motions:[{id:'d', t:[0, 2.3], type:'kin', v:[0, -1.2], a:[0, 0]}, {id:'d', t:[4, 5.6], type:'kin', v:[0, 0.6], a:[0, 0]}, {id:'d2', t:[0, 1.6], type:'kin', v:[0, -1], a:[0, 0]}, {id:'d3', t:[0, 1.4], type:'kin', v:[0, -1.1], a:[0, 0]}]}; }});

exp({id:'tolman', sec:2, name:'Опыт Толмена — Стюарта', full:'Кто переносит ток в металлах', au:'Р. Толмен, Т. Стюарт', who:'Ричард Толмен и Томас Стюарт (раньше качественно — Л. И. Мандельштам и Н. Д. Папалекси, 1913)', where:'США', year:'1916',
 why:'Выяснить, какие частицы переносят электрический ток в металлах.',
 how:'Катушку с проводом быстро вращали, а затем резко тормозили. Концы катушки были соединены с чувствительным гальванометром.',
 result:'При остановке гальванометр регистрировал кратковременный ток: свободные заряды по инерции продолжали двигаться. По направлению тока определили знак зарядов, а по его величине — отношение заряда к массе. Оно совпало с электронным.',
 res:'доказано, что ток в металлах создают свободные электроны', meaning:'Носители тока в металлах — свободные электроны. Это основа электронной теории проводимости.',
 keys:'толмен стюарт мандельштам папалекси вращающаяся катушка резкое торможение инерция электронов носители тока в металлах электронная проводимость',
 watch:['Катушка вращается вместе со свободными электронами внутри провода', 'Катушку резко остановили — электроны по инерции ещё движутся', 'Это движение зарядов — ток: стрелка гальванометра дёргается'],
 scene(){ const items = [{t:'ring', id:'c', x:0, y:0, r:3.4, gap:[80, 100], c:'metal', label:'катушка'}, {t:'line', pts:[[3.4, 0], [6.7, 0]]}, {t:'line', pts:[[0, -3.4], [0, -4.6], [7.5, -4.6], [7.5, -0.8]]},
   {t:'ring', x:7.5, y:0, r:0.8}, {t:'rod', id:'g', x:7.5, y:0, len:0.7, kind:'pointer', rot:90}, TX(7.5, 1.4, 'гальванометр'), TX(3.6, -5.4, 'катушку вращают', [0, 2.5]), TX(3.6, -5.4, 'резкое торможение', [2.5, 99])], motions = [{id:'c', t:[0, 2.5], type:'spin', w:2.2, e:0}];
  for (let i = 0; i < 8; i++){ const a = i * 45 * D2R; items.push({t:'charge', id:'e' + i, x:3 * Math.cos(a), y:3 * Math.sin(a), r:0.2, sign:'-'}); motions.push({id:'e' + i, t:[0, 3.3], type:'circle', c:[0, 0], w:2.2}); }
  motions.push({id:'g', t:[2.5, 2.9], type:'rot', to:135}, {id:'g', t:[2.9, 4.1], type:'rot', to:90});
  return {T:4.4, axes:[], items, motions, vectors:[V0({on:'e0', k:'v', s:'v', live:true, len:1.1, d:'Скорость электрона: после остановки катушки он ещё движется по инерции'})]}; }});

exp({id:'hertz', sec:2, name:'Опыты Герца', full:'Электромагнитные волны', au:'Г. Герц', who:'Генрих Герц', where:'Германия', year:'1886–1888',
 why:'Проверить теорию Максвелла, которая предсказывала существование электромагнитных волн.',
 how:'В вибраторе — двух стержнях с шариками и небольшим зазором — от индукционной катушки проскакивала искра. На расстоянии стоял резонатор — проволочное кольцо с маленьким зазором.',
 result:'Когда в вибраторе проскакивала искра, слабая искра появлялась и в резонаторе: энергия передавалась через пространство электромагнитной волной. Герц измерил длину волны, показал её отражение, преломление и поляризацию; скорость волн совпала со скоростью света.',
 res:'получены и обнаружены электромагнитные волны', meaning:'Подтверждена теория Максвелла: свет — тоже электромагнитная волна. Опыты стали основой радиосвязи (А. С. Попов, Г. Маркони, 1895).',
 keys:'герц электромагнитные волны вибратор резонатор искра максвелл радиоволны радиосвязь попов излучение волн',
 watch:['Искра в вибраторе излучает электромагнитные волны', 'Волны доходят до резонатора — в его зазоре тоже проскакивает искра', 'Волна переносит энергию без проводов — так появилось радио'],
 scene(){ return {T:6, axes:[], motions:[], vectors:[], items:[{t:'line', pts:[[-1, 3], [2.2, 3]], w:3}, {t:'line', pts:[[2.8, 3], [6, 3]], w:3}, {t:'ball', x:-1, y:3, r:0.5, c:'metal'}, {t:'ball', x:6, y:3, r:0.5, c:'metal'}, {t:'ball', x:2.2, y:3, r:0.2, c:'metal'}, {t:'ball', x:2.8, y:3, r:0.2, c:'metal'},
   {t:'spark', a:[2.4, 3], b:[2.6, 3], when:[0, 0.35]}, {t:'spark', a:[2.4, 3], b:[2.6, 3], when:[1.6, 1.95]}, {t:'spark', a:[2.4, 3], b:[2.6, 3], when:[3.2, 3.55]},
   {t:'waves', x:2.5, y:3, lam:1.3, v:2.4, rmax:9.4, a1:-50, a2:50, t0:0},
   {t:'ring', x:13, y:3, r:1.1, gap:[168, 192], c:'orange'}, {t:'spark', a:[11.92, 2.8], b:[11.92, 3.2], when:[3.9, 4.25]}, {t:'spark', a:[11.92, 2.8], b:[11.92, 3.2], when:[5.5, 5.85]},
   TX(2.5, 4.6, 'вибратор (передатчик)'), TX(13, 4.8, 'резонатор (приёмник)'), TX(2.5, 1.6, 'от индукционной катушки')]}; }});

exp({id:'thomson', sec:2, name:'Опыт Томсона', full:'Открытие электрона', au:'Дж. Дж. Томсон', who:'Джозеф Джон Томсон', where:'Кембридж, Англия', year:'1897',
 why:'Выяснить природу катодных лучей — волны это или поток частиц.',
 how:'Катодные лучи в откачанной трубке проходили между пластинами конденсатора и через магнитное поле и попадали на светящийся экран. По смещению пятна Томсон сравнивал отклонение электрическим и магнитным полями.',
 result:'Катодные лучи — поток отрицательно заряженных частиц, одинаковых для любого материала катода. Томсон измерил отношение их заряда к массе: масса частиц оказалась намного меньше массы атома водорода (по современным данным — в 1836 раз).',
 res:'открыт электрон', meaning:'Открыт электрон — первая элементарная частица; стало ясно, что атом делим. Нобелевская премия (1906).',
 keys:'томсон электрон открытие электрона катодные лучи катодная трубка отклонение электрическим полем магнитным полем удельный заряд',
 watch:['Без поля пучок летит прямо и даёт пятно в центре экрана', 'Включили электрическое поле — пучок отклонился к пластине «+»: частицы заряжены отрицательно', 'По отклонению в электрическом и магнитном полях нашли отношение заряда к массе'],
 scene(){ const items = [{t:'line', pts:[[0, 1], [0, 5], [12, 5], [12, 1], [0, 1]], c:'glass', w:2}, {t:'line', pts:[[0.4, 2.2], [0.4, 3.8]], w:4, c:'dark'}, TX(0.4, 0.4, 'K'),
   {t:'line', pts:[[2, 1], [2, 2.85]], w:3, c:'metal'}, {t:'line', pts:[[2, 3.15], [2, 5]], w:3, c:'metal'}, TX(2, 0.4, 'A'), {t:'line', pts:[[5, 4.1], [7.5, 4.1]], w:3}, {t:'line', pts:[[5, 1.9], [7.5, 1.9]], w:3}, TX(6.25, 4.6, '+'), TX(6.25, 1.4, '−'),
   {t:'band', x:12, y1:1, y2:5, c:'yellow'}, TX(12, 5.6, 'экран'), {t:'field', kind:'E', box:[5.1, 2, 7.4, 4], dir:-90, when:[2.6, 99]}, TX(6, 6.4, 'поле выключено', [0, 2.6]), TX(6, 6.4, 'включили электрическое поле', [2.6, 99]),
   {t:'dot', x:12, y:3, size:6, c:'green', when:[0.9, 2.6]}, {t:'dot', x:12, y:4.3, size:6, c:'green', when:[3.6, 99]}], motions = [];
  const bent = [[0.4, 3], [5, 3]]; for (let s = 0.1; s <= 1.0001; s += 0.1) bent.push([5 + 2.5 * s, 3 + 0.45 * s * s]); bent.push([12, 4.3]);
  for (let i = 0; i < 4; i++){ const t0 = i * 0.45; items.push({t:'ball', id:'s' + i, x:0.4, y:3, r:0.08, c:'blue', when:[t0, t0 + 0.9]}); motions.push({id:'s' + i, t:[t0, t0 + 0.9], type:'track', pts:[[0.4, 3], [12, 3]]}); }
  for (let i = 0; i < 4; i++){ const t0 = 2.7 + i * 0.45; items.push({t:'ball', id:'f' + i, x:0.4, y:3, r:0.08, c:'blue', when:[t0, t0 + 0.9]}); motions.push({id:'f' + i, t:[t0, t0 + 0.9], type:'track', pts:bent}); }
  return {T:4.8, axes:[], items, motions, vectors:[]}; }});

exp({id:'newton', sec:3, name:'Опыт Ньютона', full:'Дисперсия света призмой', au:'И. Ньютон', who:'Исаак Ньютон', where:'Англия', year:'1666 (опубликовано в 1672)',
 why:'Понять природу цвета: откуда берутся цвета и что такое белый свет.',
 how:'Узкий пучок солнечного света через отверстие в ставне направили на стеклянную призму, а за ней поставили экран. Затем отдельный цветной луч пропускали через вторую призму.',
 result:'Призма разложила белый свет в цветную полосу — спектр от красного до фиолетового. Фиолетовые лучи преломляются сильнее, красные — слабее. Одноцветный луч вторая призма уже не разлагает, а спектр можно снова собрать в белый свет.',
 res:'белый свет — смесь цветов; открыта дисперсия', meaning:'Открыта дисперсия: показатель преломления зависит от цвета (частоты) света. Белый свет — смесь цветов.',
 keys:'ньютон призма дисперсия спектр белый свет разложение света радуга цвета преломление',
 watch:['Белый луч, проходя через призму, раскладывается в цветную полосу — спектр', 'Фиолетовые лучи преломляются сильнее всего, красные — слабее', 'Цвет — свойство самого света, а не призмы'],
 scene(){ const C = [['red', 2.2], ['orange', 1.75], ['yellow', 1.3], ['green', 0.85], ['blue', 0.4], ['violet', -0.05]], W = [[-3, 5.3], [0, 4.5], [4.9, 3.17], [7, 3.35]];
  const items = [{t:'poly', pts:[[-0.4, -1], [0, -1], [0, 4.2], [-0.4, 4.2]], hatch:true}, {t:'poly', pts:[[-0.4, 4.8], [0, 4.8], [0, 8], [-0.4, 8]], hatch:true}, {t:'poly', pts:[[4, 1.5], [8, 1.5], [6, 5.2]], c:'glass'},
   {t:'ray', pts:W, label:''}, TX(-2.2, 6.2, 'белый свет'), TX(6, 0.9, 'призма'), {t:'line', pts:[[13, -0.8], [13, 4]], w:3, c:'dark'}, TX(13, 4.6, 'экран'), TX(14.4, 2.2, 'красный'), TX(14.7, -0.05, 'фиолетовый')], motions = [];
  C.forEach(([c, y], i) => { items.push({t:'ray', pts:[[7, 3.35], [13, y]], c}, {t:'band', x:13, y1:y - 0.21, y2:y + 0.21, c}); });
  for (let k = 0; k < 2; k++){ const t0 = k * 1.8; items.push({t:'ball', id:'w' + k, x:-3, y:5.3, r:0.13, c:'yellow', when:[t0, t0 + 1.2]}); motions.push({id:'w' + k, t:[t0, t0 + 1.2], type:'track', pts:W});
   C.forEach(([c, y], i) => { const id = 'c' + k + i; items.push({t:'ball', id, x:7, y:3.35, r:0.11, c, when:[t0 + 1.2, t0 + 1.9]}); motions.push({id, t:[t0 + 1.2, t0 + 1.9], type:'track', pts:[[7, 3.35], [13, y]]}); }); }
  return {T:3.8, axes:[], items, motions, vectors:[]}; }});

exp({id:'young', sec:3, name:'Опыт Юнга', full:'Интерференция света на двух щелях', au:'Т. Юнг', who:'Томас Юнг', where:'Англия', year:'1801–1803',
 why:'Выяснить, что такое свет — поток частиц или волна.',
 how:'Свет проходил через одну узкую щель, а затем через две близкие щели; за ними стоял экран.',
 result:'На экране появились чередующиеся светлые и тёмные полосы — интерференционная картина. По расстоянию между полосами Юнг впервые оценил длину световых волн: около 0,4–0,7 мкм.',
 res:'доказаны волновые свойства света, оценена длина световой волны', meaning:'Доказательство волновой природы света; основа волновой оптики.',
 keys:'юнг две щели двумя щелями двух щелей интерференция полосы волновая природа света длина волны экран светлые темные полосы',
 watch:['От двух щелей расходятся две волны и перекрываются', 'Где гребни совпадают — светлые полосы, где гребень встречает впадину — тёмные', 'Частицы дали бы две светлые полосы, а получилось много — свет ведёт себя как волна'],
 scene(){ return {T:8, axes:[], motions:[], vectors:[], items:[{t:'ball', x:-2, y:3, r:0.25, c:'yellow'}, TX(-2, 2, 'источник'),
   {t:'line', pts:[[0, -0.5], [0, 2.85]], w:4}, {t:'line', pts:[[0, 3.15], [0, 6.5]], w:4}, {t:'line', pts:[[3, -0.5], [3, 2.25]], w:4}, {t:'line', pts:[[3, 2.45], [3, 3.55]], w:4}, {t:'line', pts:[[3, 3.75], [3, 6.5]], w:4},
   {t:'waves', x:-2, y:3, lam:0.8, v:2, rmax:1.95, a1:-35, a2:35, t0:0}, {t:'waves', x:0, y:3, lam:0.8, v:2, rmax:2.9, a1:-60, a2:60, t0:1},
   {t:'waves', x:3, y:2.35, lam:0.8, v:2, rmax:9.4, a1:-70, a2:70, t0:2.5}, {t:'waves', x:3, y:3.65, lam:0.8, v:2, rmax:9.4, a1:-70, a2:70, t0:2.5},
   {t:'fringes', x:12.6, y1:-0.5, y2:6.5, n:9, w:0.55, when:[7, 99]}, {t:'line', pts:[[12.6, -0.5], [12.6, 6.5]], w:2, when:[0, 7]}, TX(0, 7.1, 'щель'), TX(3, 7.1, 'две щели'), TX(12.6, 7.1, 'экран')]}; }});

exp({id:'michelson', sec:3, name:'Опыт Майкельсона — Морли', full:'Поиски «эфирного ветра»', au:'А. Майкельсон, Э. Морли', who:'Альберт Майкельсон и Эдвард Морли', where:'США', year:'1887',
 why:'Обнаружить движение Земли относительно «эфира» — гипотетической среды, в которой, как тогда считали, распространяется свет.',
 how:'Интерферометр делил луч света на два, которые шли по перпендикулярным плечам, отражались от зеркал и снова сходились, давая интерференционные полосы. Прибор плавал в ртути, и его медленно поворачивали.',
 result:'Ожидаемого смещения полос не обнаружили: скорость света одинакова по всем направлениям, «эфирного ветра» нет.',
 res:'скорость света одинакова во всех направлениях, эфир не обнаружен', meaning:'Одна из опор специальной теории относительности (Эйнштейн, 1905): скорость света в вакууме одинакова во всех инерциальных системах отсчёта. Нобелевская премия Майкельсону (1907).',
 keys:'майкельсон морли интерферометр эфир эфирный ветер скорость света теория относительности эйнштейн зеркала полупрозрачная пластинка',
 watch:['Свет делится на два луча, они проходят перпендикулярные плечи и снова сходятся', 'Если бы был «эфирный ветер», лучи пришли бы с разной задержкой и полосы сместились бы при повороте прибора', 'Смещения нет: скорость света одинакова по всем направлениям'],
 scene(){ const A = [[0, 3], [5, 3], [11, 3], [5, 3], [5, -2.4]], B = [[0, 3], [5, 3], [5, 9], [5, 3], [5, -2.4]], items = [{t:'ball', x:0, y:3, r:0.3, c:'yellow'}, TX(0, 1.9, 'источник'),
   {t:'line', pts:[[4.5, 2.5], [5.5, 3.5]], c:'glass', w:4}, {t:'mirror', a:[11, 2.2], b:[11, 3.8]}, {t:'mirror', a:[5.8, 9], b:[4.2, 9]}, {t:'ray', pts:[[0, 3], [11, 3]]}, {t:'ray', pts:[[5, 3], [5, 9]]}, {t:'ray', pts:[[5, 3], [5, -2.4]]},
   {t:'box', x:5, y:-3, w:1.2, h:1, c:'dark'}, TX(7.6, -3.2, 'зрительная труба'), TX(12.1, 3.2, 'зеркало'), TX(5, 9.7, 'зеркало'), TX(7.4, 1.9, 'полупрозрачная пластинка')], motions = [];
  for (let k = 0; k < 2; k++){ const t0 = k * 3; items.push({t:'ball', id:'p' + k, x:0, y:3, r:0.14, c:'yellow', when:[t0, t0 + 3]}, {t:'ball', id:'q' + k, x:0, y:3, r:0.14, c:'yellow', when:[t0, t0 + 3]}); motions.push({id:'p' + k, t:[t0, t0 + 3], type:'track', pts:A}, {id:'q' + k, t:[t0, t0 + 3], type:'track', pts:B}); }
  return {T:6, axes:[], items, motions, vectors:[V0({at:[8, 7], k:'o', s:'v_{Земли}', angle:0, len:1.8, d:'Движение Земли по орбите — от него ждали «эфирного ветра»'})]}; }});

exp({id:'lebedev', sec:3, name:'Опыт Лебедева', full:'Давление света', au:'П. Н. Лебедев', who:'Пётр Николаевич Лебедев', where:'Россия', year:'1899–1900 (на твёрдые тела), 1907–1910 (на газы)',
 why:'Проверить предсказание Максвелла, что свет давит на освещаемые тела.',
 how:'В сосуде с откачанным воздухом на тонкой нити висело лёгкое коромысло с крылышками — зачернёнными и зеркальными. На них направляли свет и измеряли закручивание нити.',
 result:'Свет действительно давит на тела: давление на зеркальное крылышко примерно вдвое больше, чем на чёрное. Измеренное давление совпало с теорией Максвелла.',
 res:'измерено давление света', meaning:'Доказано, что свет обладает импульсом, — важное подтверждение электромагнитной теории света.',
 keys:'лебедев давление света крылышки коромысло нить вакуум свет давит импульс света максвелл',
 watch:['Свет падает на лёгкое крылышко — коромысло поворачивается и закручивает нить', 'На зеркальное крылышко свет давит примерно вдвое сильнее, чем на чёрное', 'Давление света крошечное, поэтому из сосуда откачали воздух; это вид сверху'],
 scene(){ const items = [{t:'ring', x:0, y:0, r:4.8, dash:true, label:'сосуд, воздух откачан'}, {t:'rod', id:'r', x:0, y:0, len:6, kind:'vanes'}, {t:'dot', x:0, y:0, label:'нить'}, {t:'ray', pts:[[2.6, -7.5], [2.6, -0.3]], c:'yellow'}, TX(3.6, -6.8, 'свет')], motions = [{id:'r', t:[0.8, 3], type:'rot', to:12}];
  for (let k = 0; k < 4; k++){ const t0 = k * 0.6; items.push({t:'ball', id:'l' + k, x:2.6, y:-7.5, r:0.12, c:'yellow', when:[t0, t0 + 0.8]}); motions.push({id:'l' + k, t:[t0, t0 + 0.8], type:'track', pts:[[2.6, -7.5], [2.6, -0.4]]}); }
  return {T:3.4, axes:[], items, motions, vectors:[V0({on:'r', end:0.85, k:'F', s:'F_{св}', angle:90, len:0.9, d:'Сила давления света на крылышко'})]}; }});

exp({id:'stoletov', sec:4, name:'Опыты Столетова', full:'Законы фотоэффекта', au:'А. Г. Столетов', who:'Александр Григорьевич Столетов', where:'Россия', year:'1888–1890',
 why:'Исследовать явление, открытое Герцем в 1887 г.: как свет вырывает электрические заряды из металла.',
 how:'Цинковую пластину и металлическую сетку подключили к батарее и гальванометру; пластина была отрицательной. Свет дуговой лампы с ультрафиолетом проходил сквозь сетку на пластину.',
 result:'При освещении в цепи шёл ток: свет вырывает из металла отрицательные заряды (позже выяснилось — электроны). Сила фототока пропорциональна интенсивности света, а ток возникает практически мгновенно.',
 res:'установлены законы фотоэффекта', meaning:'Первый фотоэлемент и законы фотоэффекта. Объяснил фотоэффект Эйнштейн (1905) с помощью квантов света — фотонов.',
 keys:'столетов фотоэффект цинковая пластина сетка ультрафиолет фототок свет вырывает электроны фотоэлемент дуговая лампа эйнштейн',
 watch:['Ультрафиолет выбивает электроны из цинковой пластины — в цепи идёт фототок', 'Чем ярче свет, тем больше электронов и тем больше фототок', 'Ток появляется сразу после освещения — фотоэффект безынерционен'],
 scene(){ const R = rng(5), items = [{t:'line', pts:[[3, 1], [3, 6]], w:6, c:'metal'}, {t:'line', pts:[[7, 1], [7, 6]], dash:true, w:2}, TX(3, 6.7, 'цинк (−)'), TX(7, 6.7, 'сетка (+)'),
   {t:'ball', x:12, y:8, r:0.45, c:'violet'}, TX(12, 9.1, 'источник ультрафиолета'), {t:'ray', pts:[[12, 8], [3, 5.2]], c:'violet'}, {t:'ray', pts:[[12, 8], [3, 3.5]], c:'violet'}, {t:'ray', pts:[[12, 8], [3, 1.8]], c:'violet'},
   {t:'line', pts:[[3, 1], [3, -0.6], [4.2, -0.6]]}, {t:'ring', x:5, y:-0.6, r:0.8}, {t:'rod', id:'g', x:5, y:-0.6, len:0.65, kind:'pointer', rot:90}, TX(5, -2, 'гальванометр'),
   {t:'line', pts:[[5.8, -0.6], [6.2, -0.6]]}, {t:'el', kind:'bat', a:[6.2, -0.6], b:[7.8, -0.6]}, {t:'line', pts:[[7.8, -0.6], [8.2, -0.6], [8.2, 0.4], [7, 0.4], [7, 1]]}], motions = [{id:'g', t:[0.5, 1], type:'rot', to:50}];
  for (let i = 0; i < 10; i++){ const t0 = 0.4 + i * 0.38, y0 = 1.5 + R() * 4, y1 = 1.4 + R() * 4.2, id = 'e' + i; items.push({t:'ball', id, x:3.1, y:y0, r:0.09, c:'blue', when:[t0, t0 + 1]}); motions.push({id, t:[t0, t0 + 1], type:'track', pts:[[3.1, y0], [6.9, y1]]}); }
  return {T:4.6, axes:[], items, motions, vectors:[]}; }});

exp({id:'rutherford', sec:4, name:'Опыт Резерфорда', full:'Рассеяние α-частиц золотой фольгой', au:'Э. Резерфорд', who:'Эрнест Резерфорд; опыты ставили Ханс Гейгер и Эрнест Марсден', where:'Манчестер, Англия', year:'1909–1911',
 why:'Проверить модель атома Томсона, в которой положительный заряд «размазан» по всему объёму атома.',
 how:'Узкий пучок α-частиц от радиоактивного источника направляли на тонкую золотую фольгу. Рассеянные частицы вызывали вспышки на экране из сульфида цинка; их считали в микроскоп.',
 result:'Почти все частицы проходили фольгу насквозь, но примерно одна из нескольких тысяч отклонялась на большой угол, а некоторые — даже назад. Значит, положительный заряд и почти вся масса атома сосредоточены в крошечном ядре (~10⁻¹⁴ м), вокруг которого движутся электроны.',
 res:'открыто атомное ядро, предложена планетарная модель атома', meaning:'Открытие атомного ядра и планетарная (ядерная) модель атома.',
 keys:'резерфорд гейгер марсден рассеяние альфа частиц золотая фольга ядро атома планетарная модель атома томсон сульфид цинка вспышки строение атома',
 watch:['Почти все α-частицы пролетают фольгу насквозь — атом в основном «пустой»', 'Редкие частицы отклоняются на большие углы, а некоторые отскакивают назад', 'Значит, положительный заряд и масса атома собраны в крошечном ядре'],
 scene(){ const R = rng(3), items = [{t:'poly', pts:[[-1, 1.9], [1.2, 1.9], [1.2, 4.1], [-1, 4.1]], c:'dark'}, TX(0.1, 4.8, 'источник α-частиц'), {t:'ring', x:7, y:3, r:5.3, dash:true, label:'экран из сульфида цинка'},
   {t:'line', pts:[[7, 0.4], [7, 5.6]], w:3, c:'gold'}, TX(7, 6.2, 'золотая фольга')], motions = [], special = {4:40, 9:-65, 13:165};
  for (let i = 0; i < 16; i++){ const t0 = i * 0.3, y0 = 2.5 + R(), th = (special[i] ?? (R() - 0.5) * 6) * D2R, end = [7 + 5.2 * Math.cos(th), y0 + 5.2 * Math.sin(th)], id = 'a' + i;
   items.push({t:'ball', id, x:1.2, y:y0, r:0.13, c:'red', when:[t0, t0 + 1.6]}, {t:'dot', x:end[0], y:end[1], size:4, c:'green', when:[t0 + 1.6, 99]}); motions.push({id, t:[t0, t0 + 1.6], type:'track', pts:[[1.2, y0], [7, y0], end]}); }
  return {T:6.6, axes:[], items, motions, vectors:[]}; }});

exp({id:'becquerel', sec:4, name:'Открытие радиоактивности', full:'Опыт Беккереля с солями урана', au:'А. Беккерель', who:'Анри Беккерель', where:'Франция', year:'1896',
 why:'Беккерель проверял, не испускают ли светящиеся после солнечного освещения вещества рентгеновские лучи.',
 how:'Соль урана клали на фотопластинку, завёрнутую в плотную чёрную бумагу. Однажды из-за пасмурной погоды пластинку с солью убрали в тёмный ящик без всякого освещения.',
 result:'Проявленная пластинка оказалась засвеченной и без солнечного света: уран сам по себе испускает невидимое проникающее излучение.',
 res:'открыта радиоактивность', meaning:'Открытие радиоактивности. Дальше — работы Пьера и Марии Кюри (полоний и радий, 1898); Нобелевская премия 1903 г. — Беккерелю и супругам Кюри.',
 keys:'беккерель радиоактивность открытие радиоактивности уран соли урана фотопластинка черная бумага засвеченная пластинка кюри',
 watch:['Соль урана лежит на фотопластинке, завёрнутой в чёрную бумагу, — света нет', 'Уран сам испускает невидимое излучение, оно проходит сквозь бумагу', 'После проявления под солью — тёмное пятно'],
 scene(){ const items = [{t:'ground', x1:0, x2:10, y:0}, {t:'box', x:5, y:0.25, w:8, h:0.5, c:'dark'}, TX(5, -0.8, 'фотопластинка в чёрной бумаге'), {t:'box', x:5, y:1.05, w:2.2, h:0.9, c:'yellow'}, TX(5, 2.2, 'соль урана'),
   TX(5, 3.4, 'ящик закрыт, света нет'), {t:'box', x:5, y:-2.4, w:8, h:0.6, c:'light', when:[2.6, 99]}, {t:'box', x:5, y:-2.4, w:2.4, h:0.6, c:'dark', when:[3, 99]}, TX(5, -3.4, 'после проявления', [2.6, 99])], motions = [];
  for (let i = 0; i < 9; i++){ const t0 = (i % 3) * 0.7 + Math.floor(i / 3) * 0.2, x = 4.2 + (i % 5) * 0.4, id = 'r' + i; items.push({t:'ball', id, x, y:0.6, r:0.07, c:'violet', when:[t0, t0 + 0.6]}); motions.push({id, t:[t0, t0 + 0.6], type:'track', pts:[[x, 0.6], [x + 0.1, 0.05]]}); }
  return {T:3.6, axes:[], items, motions, vectors:[]}; }});

exp({id:'radiation', sec:4, name:'Излучение радия в магнитном поле', full:'Разделение α-, β- и γ-лучей', au:'Э. Резерфорд, А. Беккерель, П. Виллар', who:'Эрнест Резерфорд (α- и β-лучи, 1899), Анри Беккерель (отклонение β-лучей, 1900), Поль Виллар (γ-лучи, 1900)', where:'Англия, Франция', year:'1899–1903',
 why:'Разобраться, из чего состоит излучение радиоактивных веществ.',
 how:'Радиоактивный препарат помещали на дно узкого канала в свинцовом блоке. Выходящий пучок проходил через магнитное поле и попадал на фотопластинку.',
 result:'Пучок разделился на три части. α-лучи слабо отклоняются как положительные частицы (это ядра гелия), β-лучи сильно отклоняются в другую сторону — это электроны, γ-лучи не отклоняются — это электромагнитное излучение.',
 res:'радиоактивное излучение состоит из α-, β- и γ-лучей', meaning:'Установлен состав радиоактивного излучения — шаг к пониманию строения атомного ядра.',
 keys:'альфа бета гамма излучение лучи радий радиоактивное излучение магнитное поле свинцовый блок фотопластинка отклонение разделение пучка виллар',
 watch:['α-лучи (положительные) отклоняются слабо — частицы тяжёлые', 'β-лучи (отрицательные) отклоняются сильно и в другую сторону — это электроны', 'γ-лучи не отклоняются — это электромагнитное излучение'],
 scene(){ const al = [], be = []; for (let y = 2; y <= 9.6001; y += 0.4) al.push([5 - 25 + Math.sqrt(625 - (y - 2) ** 2), y]); for (let y = 2; y <= 7.0001; y += 0.25) be.push([10 - Math.sqrt(Math.max(0, 25 - (y - 2) ** 2)), y]);
  const items = [{t:'field', kind:'B', box:[0, 2.3, 10, 9.3], dir:'in'}, {t:'poly', pts:[[3.6, 0], [4.85, 0], [4.85, 2], [3.6, 2]], c:'dark'}, {t:'poly', pts:[[5.15, 0], [6.4, 0], [6.4, 2], [5.15, 2]], c:'dark'}, {t:'poly', pts:[[4.85, 0], [5.15, 0], [5.15, 0.4], [4.85, 0.4]], c:'red'}, TX(5, -0.7, 'радий в свинцовом блоке'),
   {t:'line', pts:al, c:'red', w:2}, {t:'line', pts:be, c:'blue', w:2}, {t:'line', pts:[[5, 2], [5, 9.6]], c:'violet', w:2}, {t:'line', pts:[[0, 9.7], [10, 9.7]], w:4, c:'dark'}, TX(5, 10.4, 'фотопластинка'),
   TX(3.4, 9.1, 'α'), TX(9.4, 7.4, 'β'), TX(5.4, 9.1, 'γ')], motions = [];
  for (let k = 0; k < 3; k++){ const t0 = k * 1.2; [['a', al, 'red', 0.14], ['b', be, 'blue', 0.09], ['g', [[5, 2], [5, 9.6]], 'violet', 0.08]].forEach(([n, pts, c, r]) => { const id = n + k; items.push({t:'ball', id, x:5, y:2, r, c, when:[t0, t0 + 1.2]}); motions.push({id, t:[t0, t0 + 1.2], type:'track', pts}); }); }
  return {T:3.8, axes:[], items, motions, vectors:[]}; }});

exp({id:'proton', sec:4, name:'Открытие протона', full:'Первая ядерная реакция', au:'Э. Резерфорд', who:'Эрнест Резерфорд', where:'Манчестер, Англия', year:'1919',
 why:'Выяснить, что происходит при столкновении α-частиц с ядрами лёгких атомов.',
 how:'Камеру с источником α-частиц заполнили азотом. На пути частиц стояла фольга, которую α-частицы не пробивали, а за ней — экран из сульфида цинка; вспышки считали в микроскоп.',
 result:'На экране всё равно появлялись вспышки — от частиц с большим пробегом: ядер водорода (протонов), выбитых из ядер азота. Реакция: ¹⁴N + ⁴He → ¹⁷O + ¹H.',
 res:'осуществлена первая ядерная реакция, открыт протон', meaning:'Первая искусственная ядерная реакция и открытие протона — составной части всех атомных ядер.',
 keys:'протон открытие протона резерфорд 1919 азот первая ядерная реакция альфа частицы кислород ядро водорода превращение ядер',
 watch:['α-частицы застревают, не долетая до фольги, — экран они не задевают', 'Одна α-частица попадает в ядро азота и выбивает из него протон', 'Протон пробивает фольгу и даёт вспышку на экране: ¹⁴N + ⁴He → ¹⁷O + ¹H'],
 scene(){ const items = [{t:'line', pts:[[0, 0], [9, 0], [9, 5], [0, 5], [0, 0]], c:'glass', w:2}, TX(4.5, 5.6, 'камера с азотом'), {t:'ball', x:0.8, y:2.5, r:0.3, c:'red'}, TX(0.8, 1.6, 'источник α'),
   {t:'line', pts:[[9, 0], [9, 5]], w:4, c:'metal'}, TX(9, -0.7, 'фольга'), {t:'band', x:10.5, y1:0, y2:5, c:'yellow'}, TX(10.5, 5.6, 'экран'), {t:'arr', a:[13.2, 2.5], b:[11.2, 2.5]}, TX(13.6, 3.1, 'микроскоп'),
   {t:'charge', x:3, y:1.2, r:0.22, sign:'+'}, {t:'charge', x:4.4, y:3.9, r:0.22, sign:'+'}, {t:'charge', x:6.6, y:1.3, r:0.22, sign:'+'}, {t:'charge', x:7.4, y:3.8, r:0.22, sign:'+'}, {t:'charge', id:'N', x:5.2, y:2.6, r:0.26, sign:'+'},
   TX(5.2, 3.4, '¹⁴N', [0, 1.3]), TX(5.9, 1.7, '¹⁷O', [1.3, 99]), {t:'ball', id:'p', x:5.2, y:2.6, r:0.1, c:'violet', when:[1.3, 2.3]}, {t:'dot', x:10.5, y:3.4, size:6, c:'green', when:[2.3, 99]}, TX(4.5, -1.4, '¹⁴N + ⁴He → ¹⁷O + ¹H')];
  const motions = [{id:'p', t:[1.3, 2.3], type:'track', pts:[[5.2, 2.6], [10.5, 3.4]]}, {id:'N', t:[1.3, 2.1], type:'move', to:[5.6, 2.3]}];
  [[0, 3.5, 7.6], [0.3, 1.8, 7.8], [0.6, 2.5, 5.2], [0.9, 4.2, 7.5]].forEach(([t0, y, xe], i) => { const id = 'a' + i, hit = xe === 5.2; items.push({t:'ball', id, x:0.8, y:2.5, r:0.12, c:'red', when:[t0, t0 + (hit ? 0.7 : 1.2)]}); motions.push({id, t:[t0, t0 + (hit ? 0.7 : 1.2)], type:'track', pts:[[0.8, 2.5], [xe, hit ? 2.6 : y]]}); });
  return {T:3, axes:[], items, motions, vectors:[]}; }});

exp({id:'chadwick', sec:4, name:'Опыт Чедвика', full:'Открытие нейтрона', au:'Дж. Чедвик', who:'Джеймс Чедвик', where:'Англия', year:'1932',
 why:'Объяснить загадочное проникающее излучение, которое возникает при облучении бериллия α-частицами (его наблюдали Боте и Беккер, Ирен и Фредерик Жолио-Кюри).',
 how:'α-частицы полония падали на бериллий. Возникшее излучение направляли на парафин, а выбитые из него частицы регистрировали ионизационной камерой.',
 result:'Излучение выбивало из парафина протоны с такой энергией, какую могла дать только нейтральная частица с массой, близкой к массе протона, — нейтрон.',
 res:'открыт нейтрон', meaning:'Открыт нейтрон. Д. Д. Иваненко и В. Гейзенберг предложили протонно-нейтронную модель ядра. Нобелевская премия Чедвику (1935).',
 keys:'чедвик нейтрон открытие нейтрона бериллий полоний парафин альфа частицы нейтральная частица модель ядра',
 watch:['α-частицы полония выбивают из бериллия нейтральное, очень проникающее излучение', 'Оно выбивает из парафина протоны — значит, это частицы с массой, близкой к массе протона', 'Нейтроны не заряжены, поэтому сами в камере следов не оставляют'],
 scene(){ const items = [{t:'ball', x:0, y:3, r:0.35, c:'red'}, TX(0, 4, 'полоний'), {t:'box', x:3, y:3, w:0.4, h:2.4, c:'grey'}, TX(3, 4.7, 'бериллий'), {t:'line', pts:[[3.2, 3], [7.4, 3]], dash:true},
   {t:'box', x:8, y:3, w:1.2, h:3, c:'light'}, TX(8, 5, 'парафин'), {t:'box', x:12.5, y:3, w:1.8, h:2.2, c:'glass'}, TX(12.5, 4.6, 'ионизационная камера'), TX(1.5, 3.6, 'α'), TX(5.3, 3.6, 'n'), TX(10.4, 3.6, 'p')], motions = [];
  for (let k = 0; k < 3; k++){ const t0 = k * 1.2; items.push({t:'ball', id:'a' + k, x:0, y:3, r:0.13, c:'red', when:[t0, t0 + 0.6]}, {t:'ball', id:'n' + k, x:3.2, y:3, r:0.12, c:'grey', when:[t0 + 0.6, t0 + 1.3]}, {t:'ball', id:'p' + k, x:8.6, y:3, r:0.1, c:'violet', when:[t0 + 1.3, t0 + 1.8]}, {t:'dot', x:12.2, y:3, size:7, c:'green', when:[t0 + 1.8, t0 + 2.2]});
   motions.push({id:'a' + k, t:[t0, t0 + 0.6], type:'track', pts:[[0.35, 3], [2.8, 3]]}, {id:'n' + k, t:[t0 + 0.6, t0 + 1.3], type:'track', pts:[[3.2, 3], [7.4, 3]]}, {id:'p' + k, t:[t0 + 1.3, t0 + 1.8], type:'track', pts:[[8.6, 3], [11.6, 3]]}); }
  return {T:4.4, axes:[], items, motions, vectors:[]}; }});

exp({id:'frankhertz', sec:4, name:'Опыт Франка — Герца', full:'Дискретные уровни энергии атома', au:'Дж. Франк, Г. Герц', who:'Джеймс Франк и Густав Герц', where:'Германия', year:'1914',
 why:'Выяснить, как атомы обмениваются энергией с налетающими на них электронами.',
 how:'Электроны из катода разгоняли напряжением в трубке с парами ртути и измеряли ток, доходивший до анода, при разных напряжениях.',
 result:'Ток рос с напряжением, но резко падал каждый раз, когда энергия электронов достигала ≈ 4,9 эВ (и кратных значений): атомы ртути поглощают энергию только определёнными порциями.',
 res:'доказано, что энергия атома принимает только определённые значения', meaning:'Прямое подтверждение постулатов Бора о дискретных уровнях энергии атома. Нобелевская премия (1925).',
 keys:'франк пары ртути уровни энергии дискретные энергия электроны катод анод сетка постулаты бора 4,9 эв',
 watch:['Электроны разгоняются напряжением и пролетают сквозь пары ртути', 'При энергии 4,9 эВ электрон отдаёт её атому ртути и почти останавливается — ток падает', 'Провалы тока повторяются через каждые 4,9 В: атом поглощает энергию порциями'],
 scene(){ const pts = []; let mx = 0; for (let U = 0; U <= 16.0001; U += 0.2){ const n = Math.floor(U / 4.9), x = U - 4.9 * n, base = 0.06 + 0.12 * n + 0.1 * Math.min(x, 4.6); const I = x < 4.6 ? base : base - (x - 4.6) / 0.3 * 0.42; pts.push([U / 16 / 0.9 * 0.95, Math.max(0.02, I)]); mx = Math.max(mx, I); }
  pts.forEach(p => p[1] = p[1] / mx * 0.95);
  const items = [{t:'line', pts:[[0, 0], [6, 0], [6, 4], [0, 4], [0, 0]], c:'glass', w:2}, TX(3, 4.6, 'трубка с парами ртути'), {t:'line', pts:[[0.5, 0.8], [0.5, 3.2]], w:4, c:'dark'}, TX(0.5, -0.6, 'катод'),
   {t:'line', pts:[[4.5, 0.6], [4.5, 3.4]], dash:true, w:2}, TX(4.5, -0.6, 'сетка'), {t:'line', pts:[[5.5, 0.8], [5.5, 3.2]], w:4, c:'metal'}, TX(5.6, -1.3, 'анод'),
   {t:'plot', box:[7.5, 0, 15.5, 4.5], xl:'U, В', yl:'I', curves:[{pts, arrow:false}], marks:pts.filter((p, i) => i > 0 && i < pts.length - 1 && p[1] >= pts[i - 1][1] && p[1] > pts[i + 1][1] + 0.05).slice(0, 3).map((p, i) => ({u:p[0], v:p[1], s:['4,9 В', '9,8 В', '14,7 В'][i]}))},
   TX(11.5, -1, 'провалы тока через каждые 4,9 В')], motions = [], atoms = [[1.6, 1.4], [2.4, 2.8], [3.3, 1.9], [2.1, 1.9], [3.7, 3]];
  atoms.forEach(([x, y]) => items.push({t:'ball', x, y, r:0.2, c:'grey'}));
  for (let i = 0; i < 6; i++){ const t0 = i * 0.55, y = 1.2 + (i * 0.37) % 1.8, id = 'e' + i, hit = i % 2 === 1, a = atoms[i % atoms.length];
   items.push({t:'ball', id, x:0.6, y, r:0.08, c:'blue', when:[t0, t0 + (hit ? 2 : 0.8)]});
   motions.push(hit ? {id, t:[t0, t0 + 0.6], type:'track', pts:[[0.6, y], [a[0] - 0.25, a[1]]]} : {id, t:[t0, t0 + 0.8], type:'track', pts:[[0.6, y], [5.4, y]]});
   if (hit) motions.push({id, t:[t0 + 0.6, t0 + 2], type:'track', pts:[[a[0] - 0.25, a[1]], [a[0] + 0.5, a[1] + 0.15]]}); }
  return {T:4.4, axes:[], items, motions, vectors:[]}; }});

/* ---------- recognizing an experiment: weighted keyword match, learns from corrections ---------- */
const ENDS = ['ами', 'ями', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'ой', 'ей', 'ий', 'ый', 'ая', 'яя', 'ое', 'ее', 'ом', 'ем', 'ам', 'ям', 'ах', 'ях', 'ов', 'ев', 'ую', 'юю', 'а', 'я', 'у', 'ю', 'е', 'и', 'ы', 'о', 'ь', 'й'];
const EXSTOP = new Set('опыт опыты эксперимент установк покаж нарисуй расскаж объясн котор кто что как зачем для был была было были провел провели сделал сделали это этот эта этого физик физика учен'.split(' '));
const stem = w => { for (const e of ENDS) if (w.length - e.length >= 3 && w.endsWith(e)) { w = w.slice(0, -e.length); break; } return w.slice(0, 6); };
const xstems = text => [...new Set((prep(text).toLowerCase().match(/[a-zа-я]+/g) || []).filter(w => w.length >= 3).map(stem).filter(s => !EXSTOP.has(s) && !STOP.has(s)))];
let xdocs = [], xidf = {};
function trainExp(extra){
  xdocs = EXPS.map(e => new Set(xstems([e.name, e.full, e.who, e.keys].join(' '))));
  xnames = EXPS.map(e => new Set(xstems([e.name, e.au, e.who].join(' ').replace(/опыт\S*/gi, ''))));
  for (const x of extra || []) if (typeof x.label === 'string' && x.label.startsWith('x:')){ const i = EXPS.findIndex(e => 'x:' + e.id === x.label); if (i >= 0) xstems(x.text).forEach(s => xdocs[i].add(s)); }
  xidf = {}; const N = xdocs.length; const df = {}; xdocs.forEach(d => d.forEach(s => df[s] = (df[s] || 0) + 1)); for (const s in df) xidf[s] = Math.log(1 + N / df[s]);
}
function matchExp(text){
  const q = xstems(text), res = EXPS.map((e, i) => ({id:e.id, score:q.reduce((s, w) => s + (xdocs[i].has(w) ? xidf[w] : 0), 0)}));
  res.sort((a, b) => b.score - a.score);
  const top = res[0].score, second = res[1] ? res[1].score : 0; res.forEach(r => r.p = top > 0 ? r.score / (top + second) : 0);
  return res;
}
const EXW = /опыт|эксперимент|открыти|открыл|установк|прибор|кто (провел|доказал|поставил)/;
let xnames = [];
function route(text, cur){
  const s = prep(text), lo = s.toLowerCase(), m = matchExp(text), isTask = scan(s).some(q => q.dim) && QW.test(lo), q = xstems(text);
  const top = m[0], i = EXPS.findIndex(e => e.id === top.id), named = top.score > 0 && q.some(w => xnames[i].has(w)), ex = EXW.test(lo);
  let mode;
  if (cur === 'exp') mode = isTask && !ex ? 'task' : 'exp';
  else if (!isTask && ((ex && top.score >= 1.2) || named)) mode = 'exp';
  else if (!isTask && top.score >= 4){ let c = 1; try { c = analyze(text).conf; } catch {} mode = c < 0.6 ? 'exp' : 'task'; }
  else mode = 'task';
  return {mode, m, isTask, named};
}

let lastExtra = [];
const train0 = train;
function trainWith(extra){ lastExtra = Array.isArray(extra) ? extra : []; train0(lastExtra); trainExp(lastExtra); }
trainWith([]);
return {
  version:'1.1.0', TYPES, NAMES, EXPS, SEC, matchExp, route,
  analyze, judge, classify, train:trainWith, parseQ, scan, prep, toks, usesOf,
  nf, supS, showU, unitBy,
  take, dimless, gq, gx, gG, D2R,
  addType(type){ def(type); trainWith(lastExtra); return type; },
  addExp(e){ exp(e); trainWith(lastExtra); return e; },
};
});
