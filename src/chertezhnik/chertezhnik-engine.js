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
const prep = s => String(s || '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, m => '^' + [...m].map(c => SUPM[c]).join('')).replace(/ё/g, 'е').replace(/Ё/g, 'Е').replace(/[   ]/g, ' ').replace(/−/g, '-');
const supS = s => String(s).replace(/\^\(?(-?\d+)\)?/g, (m, e) => [...e].map(c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join(''));
const nf = x => { if (!Number.isFinite(x)) return '∞'; const a = Math.abs(x); if (a !== 0 && (a < 1e-3 || a >= 1e5)){ const e = Math.floor(Math.log10(a)); return String(+(x / 10 ** e).toPrecision(3)).replace('.', ',') + '·10' + supS('^' + e); } return String(+x.toPrecision(3)).replace('.', ','); };
const UNITS = [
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
 ['°C','T',null],['°С','T',null],['К','T',1],['°','ang',1],['градус','ang',1,1]
];
const UNITRE = UNITS.map(([s, dim, f, sfx]) => ({s, dim, f, re:new RegExp('^' + s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + (sfx ? '[а-я]*' : '') + '(?![A-Za-zА-Яа-я0-9])')}));
const unitBy = s => UNITRE.find(u => u.s === prep(s));
function scan(s){
  const qs = [], lo = s.toLowerCase(), re = /\d+(?:[.,]\d+)?/g; let m, prevEnd = 0;
  while ((m = re.exec(s))){
    const st = m.index; if (st > 0 && /[A-Za-zА-Яа-я_]/.test(s[st - 1])) continue;
    let val = parseFloat(m[0].replace(',', '.')), end = st + m[0].length, mm, mult = 1;
    const dec = (m[0].split(/[.,]/)[1] || '').length, rest = s.slice(end);
    if ((mm = rest.match(/^\s*[·*×xх]\s*10\s*(?:\^\s*\(?\s*(-?\d+)\s*\)?|(-\d+))/))){ mult = 10 ** +(mm[1] ?? mm[2]); end += mm[0].length; }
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
  return qs;
}
const QW = /(найди|найти|определи|вычисли|рассчита|чему\s+равн|каков|какой|какую|какая|каково|какое|каких|сколько|что покажет|во сколько|на како|на каком|с какой|за какое|через какое|где )/;
function parseQ(text){
  const s = prep(text), lo = s.toLowerCase(), qs = scan(s);
  let qStart = -1;
  for (const m of lo.matchAll(/[^.!?]+[.!?]?/g)){ const k = m[0].search(QW); if (k >= 0) qStart = m.index + k; }
  if (qStart < 0){ const k = lo.slice(0, -1).lastIndexOf('. '); qStart = k >= 0 ? k + 2 : 0; }
  let g = 10; const gm = lo.match(/g\s*=\s*(9[.,]8\d?|10)/); if (gm) g = parseFloat(gm[1].replace(',', '.'));
  let au = null; const am = s.match(/[Оо]твет\S*\s+(?:дайте|выразите|запишите|приведите|укажите)?\s*в\s+([^\s,;)]+)/);
  if (am){ const w = am[1].replace(/\.$/, ''); au = UNITRE.find(u => u.f != null && u.re.test(w)) || null; }
  return {raw:text, s, lo, qs, qStart, question:lo.slice(qStart), g, au};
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
  const v = take(Q, 'vel', /скорост|брос|брош|вылет|запущ|выпущ|бьет|удар|лет/), a = take(Q, 'ang', /угл|горизонт/), h = take(Q, 'len', /высот|балкон|крыш|обрыв|башн|мост|скал|этаж|окн|стол|вершин/, {strict:true});
  const p = {v0:v ? Math.abs(v.si) : 0, h0:h ? Math.abs(h.si) : 0}; let src = '';
  if (a) p.al = (/вниз|ниже горизонт/.test(a.ctx + a.after) ? -1 : 1) * Math.abs(a.si);
  else if (/горизонтально(?![а-я])/.test(lo)){ p.al = 0; src = 'брошено горизонтально'; }
  else if (/вверх/.test(lo)){ p.al = 90; src = 'вертикально вверх'; }
  else if (/вниз/.test(lo) && v){ p.al = -90; src = 'вертикально вниз'; }
  else if (!v || /свободн|пада|упал|уронил|отпусти|без начальн|сорвал/.test(lo)){ p.al = -90; if (v) src = 'вертикально вниз'; else { p.v0 = 0; src = 'fall'; } }
  else { p.al = 45; miss.add('al'); }
  if (v) given.push(gq('v_0', v, 'начальная скорость'));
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
 targets:[[/(максимальн|наибольш)\S*\s+высот|высот\S*\s+подъем|на какую (максимальную |наибольшую )?высоту|какой (максимальной |наибольшей )?высоты/, 'hmax'], [/скорост\S*.*(в (верхней|высшей|наивысшей) точке)/, 'vtop'], [/угол.*(падени|приземлен|землей|в момент)/, 'beta'], [/время подъема|за какое время .*подним|время, за которое .*подним/, 'tup'], [/дальност|расстояни|как далеко|на каком расстоянии|на какое расстояние/, 'L'], [/скорост/, 'vland'], [/врем|сколько (времени|секунд)|через какое|за какое|продолжительн/, 'tf']],
 defT:p => p.al === 0 ? 'L' : p.al > 0 ? 'hmax' : 'tf',
 hint:'Разложите движение на две оси: по x оно равномерное, по y — с ускорением g. Включите «Проекции» и посмотрите на v_x и v_y.',
 T:{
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
  return {N, Ftr:p.mu * N, a:Math.abs(ac), v, s, t};
}
def({id:'incline', name:'Наклонная плоскость',
 seeds:['Брусок соскальзывает с наклонной плоскости с углом наклона 30°. Коэффициент трения бруска о плоскость 0,2. Найдите ускорение бруска.',
  'Шайбу толкнули вверх по наклонной плоскости со скоростью 4 м/с. Угол наклона плоскости 30°. Какой путь пройдёт шайба до остановки?',
  'Тело лежит на наклонной плоскости, угол наклона 20°. Найдите силу трения покоя, действующую на тело.',
  'Санки скатываются с горки высотой 5 м, угол наклона горки 30° к горизонту. Трение отсутствует. Найдите скорость у подножия горки.',
  'С какой силой брусок давит на наклонную плоскость? Наклонная плоскость длиной 2 м, угол при основании.'],
 read(Q){
  const lo = Q.lo, p = {}, given = [], miss = new Set();
  const a = take(Q, 'ang', /угл|наклон/), m = take(Q, 'm', null), v = take(Q, 'vel', null), L = take(Q, 'len', /длин|путь|расстоян|пройд|скатыв|съезж|спуст/, {strict:true}), h = take(Q, 'len', /высот/, {strict:true}), tq = take(Q, 'time', null, {strict:false});
  const mu = dimless(Q, /трени|μ|мю/);
  if (m){ p.m = m.si; given.push(gq('m', m, 'масса тела')); } else { p.m = 1; miss.add('m'); }
  if (a){ p.al = a.si; given.push(gq('α', a, 'угол наклона')); } else { p.al = 30; miss.add('al'); given.push(gx('α', '30°')); }
  if (mu){ p.mu = mu.val; given.push({s:'μ', v:mu.str, d:'коэффициент трения'}); } else { p.mu = 0; given.push({s:'μ', v:'0', d:noMu(lo)}); }
  p.v0 = v ? Math.abs(v.si) : 0; if (v) given.push(gq('v_0', v, 'начальная скорость'));
  p.up = !!v && /вверх/.test(lo);
  if (L){ p.L = L.si; given.push(gq('L', L, 'путь вдоль плоскости')); } else if (h){ p.h = h.si; p.L = h.si / Math.sin(p.al * D2R); given.push(gq('h', h, 'высота')); } else { p.L = null; miss.add('L'); }
  if (tq){ p.tg = tq.si; given.push(gq('t', tq, 'время движения')); }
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
  s:{s:'s', u:'м', dim:'len', d:'путь', uses:p => p.up ? ['al'] : p.tg != null ? ['al'] : ['al','L'], f:(p, g) => incS(p, g).s, wrong:(p, g) => [[p.v0 ** 2 / (2 * g * Math.sin(p.al * D2R)), 'Вы не учли силу трения'], [2 * (incS(p, g).s || 0), 'Путь до остановки s = v_0²/(2a) — не потеряйте двойку в знаменателе']]},
  v:{s:'v', u:'м/с', dim:'vel', d:'скорость в конце пути', uses:p => p.tg != null ? ['al'] : ['al','L'], f:(p, g) => incS(p, g).v, wrong:(p, g) => [[Math.sqrt(2 * g * (p.L || 0) * Math.sin(p.al * D2R)), 'Вы не учли силу трения'], [Math.sqrt(2 * g * (p.L || 0)), 'Тело опускается не на L, а на высоту L·sin α']]},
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
  const m = take(Q, 'm', null), F = take(Q, 'F', /сил|тяг|тян|приложен|действ|динамометр|толка/), b = take(Q, 'ang', /угл|горизонт/), mu = dimless(Q, /трени|μ|мю/);
  p.uni = /равномерн|с постоянной скорост/.test(lo);
  if (m){ p.m = m.si; given.push(gq('m', m, 'масса тела')); } else { p.m = 1; miss.add('m'); given.push(gx('m', '1 кг')); }
  if (F){ p.F = F.si; given.push(gq('F', F, 'сила тяги')); } else { p.F = null; if (!p.uni) miss.add('F'); }
  if (b){ p.be = b.si; given.push(gq('β', b, 'угол между силой и горизонтом')); } else p.be = 0;
  if (mu){ p.mu = mu.val; given.push({s:'μ', v:mu.str, d:'коэффициент трения'}); } else { p.mu = 0; given.push({s:'μ', v:'0', d:noMu(lo)}); }
  if (p.uni) given.push({s:'v', v:'const', d:'движение равномерное'});
  given.push(gG(Q));
  return {p, given, miss};
 },
 targets:[[/ускорени/, 'a'], [/сил\S*\s+трени/, 'Ftr'], [/реакци|давлени|нормальн|давит/, 'N'], [/(как\S*|с какой)\s+сил|сил\S*\s+тяги|динамометр|сил\S*,?\s+(котор|необходим|нужн|надо)/, 'F']],
 defT:p => p.uni ? 'F' : 'a',
 hint:'Разложите силу тяги на проекции и запишите второй закон Ньютона для осей x и y. Сила трения равна μN.',
 T:{
  a:{s:'a', u:'м/с²', dim:'acc', d:'ускорение тела', uses:['m','F'], f:(p, g) => p.uni ? 0 : pullS(p, g).a, wrong:(p, g) => { const b = p.be * D2R; return [[p.F / p.m, 'Вы не учли силу трения'], [(p.F * Math.cos(b) - p.mu * p.m * g) / p.m, 'При тяге под углом N = mg − F·sin β, а не mg'], [(p.F - p.mu * p.m * g) / p.m, 'Ускорение создаёт только горизонтальная проекция силы F·cos β']]; }},
  Ftr:{s:'F_тр', u:'Н', dim:'F', d:'сила трения', uses:['m'], f:(p, g) => pullS(p, g).Ftr, wrong:(p, g) => [[p.mu * p.m * g, 'При тяге под углом N ≠ mg — вертикальная проекция силы уменьшает давление на опору']]},
  N:{s:'N', u:'Н', dim:'F', d:'сила реакции опоры', uses:['m'], f:(p, g) => pullS(p, g).N, wrong:(p, g) => [[p.m * g, 'Вертикальная проекция силы тяги F·sin β уменьшает N']]},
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
  if (v2){ p.v2 = Math.abs(v2.si); given.push(gq('v_2', v2, p.opp ? 'скорость второго, навстречу' : 'скорость второго тела')); } else { p.v2 = 0; given.push({s:'v_2', v:'0', d:'второе тело покоится'}); }
  given.push({s:'', v:p.el ? 'упругий удар' : 'неупругий удар', d:p.el ? 'тела разлетаются' : 'тела движутся вместе'});
  return {p, given, miss};
 },
 targets:[[/количеств\S*\s+теплот|выделил|потер|перешл\S*\s+во внутренн|механическ\S*\s+энерги/, 'Q'], [/импульс/, 'P'], [/кинетическ/, 'E'], [/скорост/, 'u']],
 defT:() => 'u',
 hint:'Запишите закон сохранения импульса в проекции на ось x. Следите за знаками скоростей.',
 T:{
  u:{s:'u', u:'м/с', dim:'vel', d:'скорость после удара', uses:['m1','m2','v1'], f:(p, g, Q) => { const r = colS(p); return Math.abs(p.el ? (/втор|покоивш|покоящ|неподвижн/.test(Q.question) ? r.w2 : r.w1) : r.u); }, wrong:p => [[p.m1 * p.v1 / p.m2, 'После удара движутся оба тела — масса m_1 + m_2'], [(p.m1 * p.v1 + p.m2 * p.v2) / (p.m1 + p.m2), 'Тела движутся навстречу — у проекций скоростей разные знаки'], [(p.v1 + p.v2) / 2, 'Среднее значение не подходит — используйте закон сохранения импульса']]},
  Q:{s:'Q', u:'Дж', dim:'E', d:'выделившееся количество теплоты', uses:['m1','m2','v1'], f:p => colS(p).Q, wrong:p => { const r = colS(p); return [[r.E0, 'Не вся энергия переходит в тепло — после удара тела продолжают двигаться'], [(p.m1 + p.m2) * r.u ** 2 / 2, 'Тепло — это разность энергий до и после удара']]; }},
  P:{s:'p', u:'кг·м/с', dim:null, d:'импульс системы', uses:['m1','m2','v1'], f:p => colS(p).P, wrong:p => [[p.m1 * p.v1 + p.m2 * p.v2, 'Импульс — вектор: при движении навстречу проекции вычитаются']]},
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
  const sg = q => q && /отрицат/.test(q.ctx.slice(-30)) ? -Math.abs(q.si) : q ? q.si : null;
  p.q1 = sg(a); p.q2 = sg(b);
  if (p.q1 == null){ p.q1 = 1e-9; miss.add('q'); given.push(gx('q_1', '1 нКл')); } else given.push(gq('q_1', a, 'первый заряд'));
  if (p.q2 == null){ if (a && (/одинаков|равн|кажд/.test(lo) || /по\s*$/.test(a.ctx))){ p.q2 = p.q1; given.push({s:'q_2', v:a.str, d:'заряды одинаковые'}); } else { p.q2 = 1e-9; miss.add('q'); given.push(gx('q_2', '1 нКл')); } } else given.push(gq('q_2', b, 'второй заряд'));
  if (r){ p.r = r.si; given.push(gq('r', r, 'расстояние между зарядами')); } else { p.r = 0.1; miss.add('r'); given.push(gx('r', '10 см')); }
  p.eps = e ? e.val : /в воде/.test(lo) ? 81 : /керосин/.test(lo) ? 2 : /масл/.test(lo) ? 2.5 : 1;
  given.push({s:'ε', v:nf(p.eps), d:p.eps === 1 ? 'вакуум (воздух)' : 'диэлектрическая проницаемость'}, {s:'k', v:'9·10⁹ Н·м²/Кл²', d:'коэффициент в законе Кулона'});
  return {p, given, miss};
 },
 targets:[[/сил/, 'F']],
 defT:() => 'F',
 hint:'Закон Кулона: F = k|q_1||q_2| / (εr²). Переведите все величины в СИ.',
 T:{F:{s:'F', u:'Н', dim:'F', d:'сила взаимодействия', uses:['q','r'], f:p => 9e9 * Math.abs(p.q1 * p.q2) / (p.eps * p.r * p.r), wrong:p => [[9e9 * Math.abs(p.q1 * p.q2) / (p.eps * p.r), 'Расстояние в законе Кулона стоит в квадрате'], [9e9 * Math.abs(p.q1 * p.q2) / (p.r * p.r), 'Не забудьте диэлектрическую проницаемость среды'], [Math.abs(p.q1 * p.q2) / (p.eps * p.r * p.r), 'Не забудьте коэффициент k = 9·10⁹ Н·м²/Кл²']]}},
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
  const I = p.E != null ? p.E / (Rx + p.r) : p.U / Rx, Ux = I * Rx;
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
  if (!p.R.length){ p.R = [5]; miss.add('R'); given.push(gx('R', '5 Ом')); }
  p.R = p.R.slice(0, 4);
  const ord = Q.question.match(/(перв|втор|трет|четверт)\S*\s+(резистор|сопротивлен|лампоч)/);
  if (ref == null && ord) ref = ['перв', 'втор', 'трет', 'четверт'].indexOf(ord[1]);
  p.ref = ref != null && ref < p.R.length ? ref : (p.R.length === 1 ? 0 : null);
  p.par = /параллельн/.test(lo) && p.R.length > 1;
  p.ext = /зажим|клемм|полюс|внешн/.test(Q.question);
  given.push({s:'', v:p.R.length > 1 ? (p.par ? 'параллельно' : 'последовательно') : 'один резистор', d:'соединение'});
  return {p, given, miss};
 },
 targets:[[/мощност/, 'P'], [/напряжени|вольтметр/, 'U'], [/сил\S*\s+тока|ток|амперметр/, 'I'], [/сопротивлени\S*\s+(цеп|участк)|общ\S*\s+сопротивлени|эквивалент/, 'Rx']],
 defT:() => 'I',
 hint:'Сначала найдите общее сопротивление внешней цепи, затем ток по закону Ома для полной цепи: I = ε/(R + r).',
 T:{
  I:{s:'I', u:'А', dim:'I', d:'сила тока', uses:['R'], f:p => { const r = cirS(p); return p.par && p.ref != null && /резистор|через/.test(p._q || '') ? r.Ii[p.ref] : r.I; }, wrong:p => { const r = cirS(p); return [[p.E != null ? p.E / r.Rx : NaN, 'Не забудьте внутреннее сопротивление источника: I = ε/(R + r)'], [p.par && p.E != null ? p.E / (p.R.reduce((s, x) => s + x, 0) + p.r) : NaN, 'При параллельном соединении 1/R = 1/R_1 + 1/R_2']]; }},
  U:{s:'U', u:'В', dim:'U', d:'напряжение', uses:['R'], f:p => { const r = cirS(p); return p.ext || p.ref == null ? r.Ux : r.Ui[p.ref]; }, wrong:p => { const r = cirS(p); return [[p.E ?? NaN, 'Напряжение на внешней цепи меньше ЭДС — часть его падает внутри источника'], [r.Ux, 'Вольтметр показывает напряжение только на своём резисторе']]; }},
  P:{s:'P', u:'Вт', dim:'P', d:'мощность', uses:['R'], f:p => { const r = cirS(p); return p.ref != null && p.R.length > 1 ? r.Pi[p.ref] : r.P; }, wrong:p => { const r = cirS(p); return [[(p.E ?? 0) * r.I, 'Это полная мощность источника; нужна мощность на внешнем участке']]; }},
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
    let miss = 0; try { miss = T.read(Q).miss.size; } catch { miss = 9; }
    res.push({id:T.id, s:lp - 1.5 * miss});
  }
  const mx = Math.max(...res.map(r => r.s)), z = res.reduce((s, r) => s + Math.exp((r.s - mx) / 2), 0);
  res.forEach(r => r.p = Math.exp((r.s - mx) / 2) / z);
  return res.sort((a, b) => b.s - a.s);
}
function analyze(text, force){
  const Q = parseQ(text), ranking = classify(Q), id = force || ranking[0].id, T = TYPES.find(t => t.id === id);
  Q.qs.forEach(q => q.used = false);
  const r = T.read(Q);
  let key = null; for (const [re, k] of T.targets) if (re.test(Q.question) && T.T[k]){ key = k; break; }
  key ||= T.defT(r.p);
  r.p._q = Q.question;
  return {Q, T, ranking, p:r.p, given:r.given, miss:r.miss, key, conf:(ranking.find(x => x.id === id) || {}).p || 0};
}


/* ---------- answer check: the correct answer never leaves this function ---------- */
const NAMES = {al:'угол', v0:'начальная скорость', h0:'высота', m:'масса', m1:'масса первого тела', m2:'масса второго тела', L:'путь', F:'сила тяги', l:'длина нити', k:'жёсткость пружины', A:'амплитуда', B:'индукция поля', v:'скорость', q:'заряд', r:'расстояние', E:'ЭДС', R:'сопротивление', Ff:'фокусное расстояние', d:'расстояние до предмета', h:'высота предмета', v1:'скорость первого тела'};
const showU = u => supS(String(u || '').replace('м/с^2', 'м/с²'));
const usesOf = an => { const t = an.T.T[an.key]; return (typeof t.uses === 'function' ? t.uses(an.p) : t.uses || []).filter(k => an.miss.has(k)); };
const unitF = u => { const U = unitBy(u || ''); return U && U.f != null ? U.f : 1; };
function toSI(str, t, Q){
  const q = scan(prep(str))[0]; if (!q) return null;
  if (q.unit){ if (q.dim !== t.dim) return {bad:q.unit}; return {x:q.si, tol:q.tolRaw * q.f, neg:q.val < 0}; }
  const f = Q.au && Q.au.dim === t.dim ? Q.au.f : unitF(t.u);
  return {x:q.val * f, tol:q.tolRaw * f, neg:q.val < 0};
}
function judge(an, ansText, keyText){
  const t = an.T.T[an.key], miss = usesOf(an);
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

let lastExtra = [];
const train0 = train;
function trainWith(extra){ lastExtra = Array.isArray(extra) ? extra : []; train0(lastExtra); }
trainWith([]);
return {
  version:'1.0.0', TYPES, NAMES,
  analyze, judge, classify, train:trainWith, parseQ, scan, prep, toks, usesOf,
  nf, supS, showU, unitBy,
  take, dimless, gq, gx, gG, D2R,
  addType(type){ def(type); trainWith(lastExtra); return type; },
};
});
