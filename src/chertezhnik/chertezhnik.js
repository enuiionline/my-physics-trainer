/* Чертёжник — интерфейс: рисунок, анимация, проверка, память. Требует chertezhnik-engine.js. */
(() => {
'use strict';
const E = window.ChertezhnikEngine;
if (!E) throw new Error('Подключите chertezhnik-engine.js раньше chertezhnik.js');
const {prep, scan, supS, nf, TYPES, analyze, train, judge, usesOf, NAMES, showU} = E;

const $ = s => document.querySelector(s);
const A = v => Array.isArray(v) ? v : [];
const num = (v, d = 0) => (v !== null && v !== '' && v !== undefined && Number.isFinite(+v)) ? +v : d;
const f = n => (Math.round(n * 10) / 10).toString();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const SUB = /_(\{[^}]*\}|\d+|\p{L}+)/gu;
const fmt = (s, wrap) => { s = String(s ?? ''); let o = '', i = 0; for (const m of s.matchAll(SUB)) { o += esc(s.slice(i, m.index)) + wrap(esc(m[1].replace(/^\{|\}$/g, ''))); i = m.index + m[0].length; } return o + esc(s.slice(i)); };
const svgL = s => fmt(s, x => `<tspan dy="4" font-size="11.5" font-style="normal">${x}</tspan><tspan dy="-4">​</tspan>`);
const htmlL = s => fmt(s, x => `<sub>${x}</sub>`);
const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const rid = () => Math.random().toString(36).slice(2, 10);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width: 600px)');

/* ---------- scene model ---------- */
const svg = $('#svg');
let sc = null, B = {}, segs = {}, maxV = {}, maxA = {}, view = null, t = 0, playing = false, last = 0, speed = 1, hl = -1;
const show = {F:true, v:true, a:true, o:true, proj:false, axes:true, path:true};
const grp = k => k === 'F' ? 'F' : k === 'v' ? 'v' : k === 'a' ? 'a' : 'o';
const KIND = {F:'сила', v:'скорость', a:'ускорение', p:'импульс', E:'напряжённость', B:'индукция', I:'ток', r:'перемещение'};

function norm(raw){
  const r = JSON.parse(JSON.stringify(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}));
  const o = x => x && typeof x === 'object' && !Array.isArray(x);
  const s = {title:String(r.title || 'Рисунок к задаче').slice(0, 90), given:A(r.given).filter(o), find:A(r.find).filter(o), items:A(r.items).filter(o),
    vectors:A(r.vectors).filter(o), axes:A(r.axes).filter(o).slice(0, 2), motions:A(r.motions).filter(m => o(m) && m.id != null), notes:A(r.notes).map(String).slice(0, 4), lesson:typeof r.lesson === 'string' ? r.lesson.trim() : ''};
  const T = num(r.T, 0);
  for (const m of s.motions){ const tt = A(m.t); m.t0 = Math.max(0, num(tt[0], 0)); m.t1 = Math.max(m.t0, num(tt[1], T || 3)); }
  s.T = s.motions.length ? Math.min(30, Math.max(T, ...s.motions.map(m => m.t1))) : 0;
  return s;
}
function segF(m, p, u){
  const q = {x:p.x, y:p.y, rot:p.rot};
  if (m.type === 'kin'){ const v = A(m.v), a = A(m.a); q.x += num(v[0]) * u + num(a[0]) * u * u / 2; q.y += num(v[1]) * u + num(a[1]) * u * u / 2; }
  else if (m.type === 'circle'){ const c = A(m.c), cx = num(c[0]), cy = num(c[1]), R = Math.hypot(p.x - cx, p.y - cy), ph = Math.atan2(p.y - cy, p.x - cx) + num(m.w, 1) * u; q.x = cx + R * Math.cos(ph); q.y = cy + R * Math.sin(ph); }
  else if (m.type === 'osc'){ const am = A(m.A), s = Math.sin(num(m.w, 2) * u); q.x += num(am[0]) * s; q.y += num(am[1]) * s; }
  else if (m.type === 'pend'){ const pv = A(m.pivot), px = num(pv[0]), py = num(pv[1]), L = Math.hypot(p.x - px, p.y - py), th = Math.atan2(p.x - px, py - p.y) * Math.cos(num(m.w, 2) * u); q.x = px + L * Math.sin(th); q.y = py - L * Math.cos(th); }
  else if (m.type === 'spin'){ q.rot = (p.rot || 0) + (num(m.w) * u + num(m.e) * u * u / 2) * 180 / Math.PI; }
  return q;
}
function pos(id, tt){
  const b = B[id]; if (!b) return null; const ss = segs[id]; if (!ss) return b;
  let c = b; for (const m of ss){ if (tt < m.t0) break; c = segF(m, m.p0, Math.min(tt, m.t1) - m.t0); } return c;
}
function deriv(id, tt, ord){
  const ss = segs[id]; if (!ss) return [0, 0];
  let m = null; for (const s of ss) if (tt >= s.t0 - 1e-9 && tt <= s.t1 + 1e-9) m = s;
  if (!m) return [0, 0];
  const u = tt - m.t0, h = 1e-3, a = segF(m, m.p0, u - h), b = segF(m, m.p0, u), c = segF(m, m.p0, u + h);
  return ord === 1 ? [(c.x - a.x) / (2 * h), (c.y - a.y) / (2 * h)] : [(c.x - 2 * b.x + a.x) / (h * h), (c.y - 2 * b.y + a.y) / (h * h)];
}
function compile(){
  B = {}; segs = {}; maxV = {}; maxA = {};
  for (const it of sc.items) if (it.id != null && ['box','ball','pulley','charge','dot'].includes(it.t)) B[it.id] = {x:num(it.x), y:num(it.y), rot:num(it.rot), it};
  for (const m of sc.motions) if (B[m.id]) (segs[m.id] ||= []).push(m);
  for (const id in segs){
    segs[id].sort((a, b) => a.t0 - b.t0);
    let p = {x:B[id].x, y:B[id].y, rot:B[id].rot};
    for (const m of segs[id]){ m.p0 = p; p = segF(m, p, m.t1 - m.t0); }
    let mv = 0, ma = 0;
    for (let i = 0; i <= 90; i++){ const tt = sc.T * i / 90, v = deriv(id, tt, 1), a = deriv(id, tt, 2); mv = Math.max(mv, Math.hypot(v[0], v[1])); ma = Math.max(ma, Math.hypot(a[0], a[1])); }
    maxV[id] = mv; maxA[id] = ma;
  }
}
function P(ref, tt){
  if (Array.isArray(ref)) return [num(ref[0]), num(ref[1])];
  if (typeof ref !== 'string') return null;
  const [id, side] = ref.split(':'), b = B[id]; if (!b) return null;
  const p = pos(id, tt), it = b.it, box = it.t === 'box';
  const ex = box ? num(it.w, 1) / 2 : num(it.r, 0.35), ey = box ? num(it.h, 1) / 2 : num(it.r, 0.35);
  let dx = 0, dy = 0;
  if (side === 'top') dy = ey; else if (side === 'bottom') dy = -ey; else if (side === 'left') dx = -ex; else if (side === 'right') dx = ex;
  const a = box ? (p.rot || 0) * Math.PI / 180 : 0;
  return [p.x + dx * Math.cos(a) - dy * Math.sin(a), p.y + dx * Math.sin(a) + dy * Math.cos(a)];
}
function vgeo(v, tt){
  let bx, by;
  if (v.on != null && B[v.on]){ const p = pos(v.on, tt); bx = p.x; by = p.y; }
  else if (Array.isArray(v.at)){ bx = num(v.at[0]); by = num(v.at[1]); }
  else return null;
  const off = A(v.off); bx += num(off[0]); by += num(off[1]);
  const L = Math.max(0, num(v.len, 1.5));
  if (v.toward != null){ const q = P(v.toward, tt); if (q){ const dx = q[0] - bx, dy = q[1] - by, m = Math.hypot(dx, dy) || 1; return {bx, by, dx:dx / m * L, dy:dy / m * L}; } }
  if (v.live && v.on != null && segs[v.on]){
    const mode = v.live === 'v' || v.live === 'a' ? v.live : (v.k === 'v' || v.k === 'p') ? 'v' : 'a';
    const d = deriv(v.on, tt, mode === 'v' ? 1 : 2), m = Math.hypot(d[0], d[1]), mx = (mode === 'v' ? maxV : maxA)[v.on];
    if (m < 1e-6 || !mx) return {bx, by, dx:0, dy:0};
    const l = L * m / mx; return {bx, by, dx:d[0] / m * l, dy:d[1] / m * l};
  }
  const a = num(v.angle) * Math.PI / 180; return {bx, by, dx:L * Math.cos(a), dy:L * Math.sin(a)};
}
function axGeo(ax, tt){
  let o = ax.on != null && B[ax.on] ? (() => { const p = pos(ax.on, tt), off = A(ax.off); return [p.x + num(off[0]), p.y + num(off[1])]; })() : P(ax.at, tt);
  if (!o) return null;
  const a1 = num(ax.angle) * Math.PI / 180, a2 = num(ax.ay, num(ax.angle) + 90) * Math.PI / 180;
  return {o, e1:[Math.cos(a1), Math.sin(a1)], e2:[Math.cos(a2), Math.sin(a2)], L:num(ax.len, 1.5)};
}

/* ---------- fit to the box ---------- */
function ext(it, tt, add){
  const ps = l => A(l).forEach(p => { const q = P(p, tt); if (q) add(q[0], q[1]); });
  const bb = b => { b = A(b); add(num(b[0]), num(b[1])); add(num(b[2]), num(b[3])); };
  const bp = () => pos(it.id, tt) || {x:num(it.x), y:num(it.y), rot:num(it.rot)};
  switch (it.t){
    case 'ground': add(num(it.x1), num(it.y)); add(num(it.x2), num(it.y) - 0.3); break;
    case 'poly': case 'line': case 'rope': case 'ray': ps(it.pts); break;
    case 'spring': case 'mirror': case 'el': case 'dim': case 'arr': ps([it.a, it.b]); break;
    case 'box': { const p = bp(), w = num(it.w, 1) / 2, h = num(it.h, 1) / 2, r = Math.hypot(w, h); add(p.x - r, p.y - r); add(p.x + r, p.y + r); break; }
    case 'ball': case 'charge': case 'pulley': { const p = bp(), r = num(it.r, 0.35) + 0.2; add(p.x - r, p.y - r); add(p.x + r, p.y + r); break; }
    case 'dot': case 'text': { const p = bp(); add(p.x, p.y); break; }
    case 'field': case 'plot': bb(it.box); break;
    case 'lens': { const h = num(it.h, 4) / 2, F = num(it.F); add(num(it.x) - F, num(it.y) - h); add(num(it.x) + F, num(it.y) + h); break; }
    case 'angle': { const a = P(it.at, tt) || [0, 0], r = num(it.r, 1); add(a[0] - r * 0.2, a[1] - r * 0.2); break; }
  }
}
function fit(W, H){
  const pts = [], add = (x, y) => { if (Number.isFinite(x) && Number.isFinite(y)) pts.push([x, y]); };
  const N = sc.T ? 24 : 0;
  for (let i = 0; i <= N; i++){
    const tt = N ? sc.T * i / N : 0;
    for (const it of sc.items){ try { ext(it, tt, add); } catch {} }
    for (const v of sc.vectors){ const g = vgeo(v, tt); if (g){ add(g.bx, g.by); add(g.bx + g.dx, g.by + g.dy); } }
    if (!i) for (const ax of sc.axes){ const g = axGeo(ax, 0); if (g){ add(...g.o); add(g.o[0] + g.e1[0] * g.L, g.o[1] + g.e1[1] * g.L); add(g.o[0] + g.e2[0] * g.L, g.o[1] + g.e2[1] * g.L); } }
  }
  if (!pts.length){ add(0, 0); add(10, 6); }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of pts){ x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const bw = Math.max(x1 - x0, 1), bh = Math.max(y1 - y0, 1), narrow = W < 520;
  const pl = narrow ? 24 : 40, pr = narrow ? 34 : 58, pt = 34, pb = 30;
  const k = Math.min((W - pl - pr) / bw, (H - pt - pb) / bh, 150);
  return {W, H, k, ox:pl + (W - pl - pr - bw * k) / 2 - x0 * k, oy:pt + (H - pt - pb - bh * k) / 2 + y1 * k, want:Math.round(Math.min(400, Math.max(240, (W - pl - pr) * bh / bw + pt + pb)))};
}
const X = x => view.ox + x * view.k, Y = y => view.oy - y * view.k;

/* ---------- drawing ---------- */
function arrow(x1, y1, x2, y2, cls, w = 2.6, hd = 11){
  const L = Math.hypot(x2 - x1, y2 - y1); if (L < 3) return '';
  const ux = (x2 - x1) / L, uy = (y2 - y1) / L, h = Math.min(hd, L * 0.55), hw = h * 0.42, bx = x2 - ux * h, by = y2 - uy * h;
  return `<g class="${cls}"><line x1="${f(x1)}" y1="${f(y1)}" x2="${f(bx + ux)}" y2="${f(by + uy)}" stroke-width="${w}"/><path class="hd" d="M${f(x2)} ${f(y2)}L${f(bx - uy * hw)} ${f(by + ux * hw)}L${f(bx + uy * hw)} ${f(by - ux * hw)}Z"/></g>`;
}
function head(x, y, ux, uy, cls, h = 9){ const hw = h * 0.42, bx = x - ux * h, by = y - uy * h; return `<path class="${cls}" d="M${f(x)} ${f(y)}L${f(bx - uy * hw)} ${f(by + ux * hw)}L${f(bx + uy * hw)} ${f(by - ux * hw)}Z"/>`; }
function txt(x, y, s, cls = 'lb', anc = 'middle'){ return s === '' || s == null ? '' : `<text class="${cls}" x="${f(x)}" y="${f(y)}" text-anchor="${anc}">${svgL(s)}</text>`; }
function tipLabel(x2, y2, ux, uy, s, gap = 9){
  const anc = ux > 0.35 ? 'start' : ux < -0.35 ? 'end' : 'middle', dy = uy > 0.35 ? 14 : uy < -0.35 ? -2 : 5;
  return txt(x2 + ux * gap, y2 + uy * gap + dy, s, 'lb', anc);
}
function polyPts(l, tt){ return A(l).map(p => P(p, tt)).filter(Boolean).map(([x, y]) => [X(x), Y(y)]); }
function midLabel(pp, s){
  if (!s || pp.length < 2) return '';
  const i = Math.floor((pp.length - 1) / 2), [a, b] = [pp[i], pp[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; if (ny > 0.1 || (Math.abs(ny) <= 0.1 && nx < 0)){ nx = -nx; ny = -ny; }
  return txt((a[0] + b[0]) / 2 + nx * 12, (a[1] + b[1]) / 2 + ny * 12 + 5, s);
}
const ORDER = {arr:7, field:0, plot:1, ground:2, poly:2, mirror:2, lens:2, path:3, line:4, ray:4, rope:4, spring:4, el:4, box:5, ball:5, charge:5, pulley:6, dot:7, angle:7, dim:7, text:8};
function drawItem(it, tt){
  const k = view.k, bp = () => pos(it.id, tt) || {x:num(it.x), y:num(it.y), rot:num(it.rot)};
  switch (it.t){
  case 'ground': { const y = Y(num(it.y)), xa = X(Math.min(num(it.x1), num(it.x2))), xb = X(Math.max(num(it.x1), num(it.x2))); let o = `<line class="gnd" x1="${f(xa)}" y1="${f(y)}" x2="${f(xb)}" y2="${f(y)}"/>`; for (let x = xa + 8; x <= xb; x += 9) o += `<line class="hat" x1="${f(x)}" y1="${f(y)}" x2="${f(x - 7)}" y2="${f(y + 7)}"/>`; return o; }
  case 'poly': { const pp = polyPts(it.pts, tt); return pp.length > 1 ? `<path class="poly${it.hatch ? ' h' : ''}" d="M${pp.map(p => p.map(f).join(' ')).join('L')}Z"/>` : ''; }
  case 'line': case 'rope': { const pp = polyPts(it.pts, tt); if (pp.length < 2) return ''; return `<polyline class="${it.t === 'rope' ? 'rope' : 'ln'}${it.dash ? ' dash' : ''}" points="${pp.map(p => p.map(f).join(',')).join(' ')}"/>` + midLabel(pp, it.label); }
  case 'arr': { const a = P(it.a, tt), b = P(it.b, tt); if (!a || !b) return ''; const x1 = X(a[0]), y1 = Y(a[1]), x2 = X(b[0]), y2 = Y(b[1]), L = Math.hypot(x2 - x1, y2 - y1) || 1; return arrow(x1, y1, x2, y2, 'axis obj' + (it.dash ? ' dsh' : ''), 2.6, 12) + tipLabel(x2, y2, (x2 - x1) / L, (y2 - y1) / L, it.label, 6); }
  case 'ray': { const pp = polyPts(it.pts, tt); if (pp.length < 2) return ''; if (it.dash) return `<polyline class="ray dash" points="${pp.map(p => p.map(f).join(',')).join(' ')}"/>`; let o = `<polyline class="ray" points="${pp.map(p => p.map(f).join(',')).join(' ')}"/>`; for (let i = 0; i < pp.length - 1; i++){ const [a, b] = [pp[i], pp[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 24) o += head((a[0] + b[0]) / 2 + (b[0] - a[0]) / L * 5, (a[1] + b[1]) / 2 + (b[1] - a[1]) / L * 5, (b[0] - a[0]) / L, (b[1] - a[1]) / L, 'rayh'); } return o + midLabel(pp, it.label); }
  case 'spring': { const a = P(it.a, tt), b = P(it.b, tt); if (!a || !b) return ''; const x1 = X(a[0]), y1 = Y(a[1]), x2 = X(b[0]), y2 = Y(b[1]), L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, n = Math.max(3, Math.round(num(it.n, 8))), s0 = Math.min(10, L * 0.12); let d = `M${f(x1)} ${f(y1)}L${f(x1 + ux * s0)} ${f(y1 + uy * s0)}`; const step = (L - 2 * s0) / (n * 2); for (let i = 1; i < n * 2; i++){ const s = s0 + step * i, sg = i % 2 ? 7 : -7; d += `L${f(x1 + ux * s - uy * sg)} ${f(y1 + uy * s + ux * sg)}`; } d += `L${f(x2 - ux * s0)} ${f(y2 - uy * s0)}L${f(x2)} ${f(y2)}`; return `<path class="spr" d="${d}"/>` + (it.label ? txt((x1 + x2) / 2 - uy * 18, (y1 + y2) / 2 + ux * 18 + 5, it.label) : ''); }
  case 'box': { const p = bp(), cx = X(p.x), cy = Y(p.y), w = Math.max(8, num(it.w, 1) * k), h = Math.max(8, num(it.h, 1) * k), big = w > 26 && h > 20; return `<rect class="body" x="${f(cx - w / 2)}" y="${f(cy - h / 2)}" width="${f(w)}" height="${f(h)}" rx="2" transform="rotate(${f(-(p.rot || 0))} ${f(cx)} ${f(cy)})"/>` + (it.label ? (big ? (() => { const a = -(p.rot || 0) * Math.PI / 180, d = w * 0.28; return txt(cx - Math.cos(a) * d, cy - Math.sin(a) * d + 5, it.label); })() : txt(cx, cy - h / 2 - 8, it.label)) : ''); }
  case 'ball': { const p = bp(), cx = X(p.x), cy = Y(p.y), r = Math.max(5, num(it.r, 0.3) * k); return `<circle class="body" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/>` + (it.label ? (r >= 13 ? txt(cx, cy + 5, it.label) : txt(cx + r + 4, cy - r - 2, it.label, 'lb', 'start')) : ''); }
  case 'pulley': { const p = bp(), cx = X(p.x), cy = Y(p.y), r = Math.max(6, num(it.r, 0.4) * k), a = -(p.rot || 0) * Math.PI / 180, dx = Math.cos(a) * r * 0.78, dy = Math.sin(a) * r * 0.78; return `<circle class="pul" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/><line class="ln" x1="${f(cx - dx)}" y1="${f(cy - dy)}" x2="${f(cx + dx)}" y2="${f(cy + dy)}" style="stroke-width:1.2"/><circle cx="${f(cx)}" cy="${f(cy)}" r="2.6" style="fill:var(--draw)"/>`; }
  case 'charge': { const p = bp(), cx = X(p.x), cy = Y(p.y), r = Math.max(10, num(it.r, 0.35) * k), neg = String(it.sign).trim() === '-' || it.sign === '−'; return `<circle class="chg ${neg ? 'n' : 'p'}" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/><text class="sign" x="${f(cx)}" y="${f(cy + 6)}" text-anchor="middle">${neg ? '−' : '+'}</text>` + (it.label ? txt(cx + r + 4, cy + r + 12, it.label, 'lb', 'start') : ''); }
  case 'dot': { const p = bp(), cx = X(p.x), cy = Y(p.y); return `<circle cx="${f(cx)}" cy="${f(cy)}" r="3.6" style="fill:var(--draw)"/>` + (it.label ? txt(cx - 7, cy - 8, it.label, 'lb', 'end') : ''); }
  case 'text': { const p = bp(); return txt(X(p.x), Y(p.y), it.s ?? it.label, 'tx'); }
  case 'path': { if (!show.path || !segs[it.of]) return ''; let pts = []; for (let i = 0; i <= 120; i++){ const p = pos(it.of, sc.T * i / 120); pts.push(f(X(p.x)) + ',' + f(Y(p.y))); } return `<polyline class="trail" points="${pts.join(' ')}"/>`; }
  case 'field': {
    const b = A(it.box), xa = X(Math.min(num(b[0]), num(b[2]))), xb = X(Math.max(num(b[0]), num(b[2]))), ya = Y(Math.max(num(b[1]), num(b[3]))), yb = Y(Math.min(num(b[1]), num(b[3])));
    let o = `<rect class="fbox" x="${f(xa)}" y="${f(ya)}" width="${f(xb - xa)}" height="${f(yb - ya)}" rx="6"/>`;
    const st = 46, nx = Math.max(1, Math.floor((xb - xa) / st)), ny = Math.max(1, Math.floor((yb - ya) / st)), gx = (xb - xa) / nx, gy = (yb - ya) / ny;
    const dir = it.dir, ang = -num(dir) * Math.PI / 180;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++){
      const cx = xa + gx * (i + 0.5), cy = ya + gy * (j + 0.5);
      if (dir === 'in') o += `<circle class="fs" cx="${f(cx)}" cy="${f(cy)}" r="7"/><path class="fs" d="M${f(cx - 4.5)} ${f(cy - 4.5)}L${f(cx + 4.5)} ${f(cy + 4.5)}M${f(cx + 4.5)} ${f(cy - 4.5)}L${f(cx - 4.5)} ${f(cy + 4.5)}"/>`;
      else if (dir === 'out') o += `<circle class="fs" cx="${f(cx)}" cy="${f(cy)}" r="7"/><circle class="fh" cx="${f(cx)}" cy="${f(cy)}" r="2.4"/>`;
      else { const ux = Math.cos(ang), uy = Math.sin(ang); o += `<line class="fs" x1="${f(cx - ux * 14)}" y1="${f(cy - uy * 14)}" x2="${f(cx + ux * 10)}" y2="${f(cy + uy * 10)}"/>` + head(cx + ux * 14, cy + uy * 14, ux, uy, 'fh', 8); }
    }
    return o + `<text class="lb fl" x="${f(xa + 10)}" y="${f(ya + 22)}">${svgL(it.label || it.kind || 'E')}</text>`;
  }
  case 'el': {
    const a = P(it.a, tt), b = P(it.b, tt); if (!a || !b) return '';
    const x1 = X(a[0]), y1 = Y(a[1]), x2 = X(b[0]), y2 = Y(b[1]), L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, deg = Math.atan2(uy, ux) * 180 / Math.PI;
    const kind = String(it.kind || 'R'), S = {R:18, bat:4, C:5, L:18, lamp:11, A:12, V:12, key:15, diode:9}, s = Math.min(S[kind] ?? 18, L / 2 - 1);
    let sym = '', letter = '';
    if (kind === 'bat') sym = `<line x1="-4" y1="-7" x2="-4" y2="7" style="stroke-width:4"/><line x1="4" y1="-14" x2="4" y2="14"/>`;
    else if (kind === 'C') sym = `<line x1="-5" y1="-13" x2="-5" y2="13" style="stroke-width:2.4"/><line x1="5" y1="-13" x2="5" y2="13" style="stroke-width:2.4"/>`;
    else if (kind === 'L') sym = `<path d="M-18 0a4.5 4.5 0 0 1 9 0a4.5 4.5 0 0 1 9 0a4.5 4.5 0 0 1 9 0a4.5 4.5 0 0 1 9 0" style="fill:none"/>`;
    else if (kind === 'lamp') sym = `<circle r="11"/><path d="M-7.8 -7.8L7.8 7.8M7.8 -7.8L-7.8 7.8"/>`;
    else if (kind === 'A' || kind === 'V'){ sym = `<circle r="12"/>`; letter = kind; }
    else if (kind === 'key') sym = `<circle cx="-15" r="2.4" style="fill:var(--draw)"/><circle cx="15" r="2.4" style="fill:var(--draw)"/><line x1="-15" y1="0" x2="12" y2="-11"/>`;
    else if (kind === 'diode') sym = `<path d="M-9 -8L5 0L-9 8Z"/><line x1="7" y1="-9" x2="7" y2="9" style="stroke-width:2.4"/>`;
    else sym = `<rect x="-18" y="-7" width="36" height="14"/>`;
    let nx = -uy, ny = ux; if (ny > 0.1 || (Math.abs(ny) <= 0.1 && nx < 0)){ nx = -nx; ny = -ny; }
    const lab = it.label ? txt(mx + nx * 26, my + ny * 22 + 5, it.label, 'lb', Math.abs(nx) > 0.5 ? (nx > 0 ? 'start' : 'end') : 'middle') : '';
    return `<line class="ln" x1="${f(x1)}" y1="${f(y1)}" x2="${f(mx - ux * s)}" y2="${f(my - uy * s)}"/><line class="ln" x1="${f(mx + ux * s)}" y1="${f(my + uy * s)}" x2="${f(x2)}" y2="${f(y2)}"/><g class="el" transform="translate(${f(mx)} ${f(my)}) rotate(${f(deg)})">${sym}</g>` + (letter ? `<text class="sign" x="${f(mx)}" y="${f(my + 6)}" text-anchor="middle">${letter}</text>` : '') + lab;
  }
  case 'lens': {
    const x = X(num(it.x)), yc = Y(num(it.y)), h = num(it.h, 4) * k / 2, conv = it.kind !== 'div', s = conv ? 1 : -1;
    let o = `<line class="ln" x1="${f(x)}" y1="${f(yc - h)}" x2="${f(x)}" y2="${f(yc + h)}" style="stroke-width:2.2"/>`;
    o += `<path class="ln" d="M${f(x - 6)} ${f(yc - h + 9 * s)}L${f(x)} ${f(yc - h)}L${f(x + 6)} ${f(yc - h + 9 * s)}M${f(x - 6)} ${f(yc + h - 9 * s)}L${f(x)} ${f(yc + h)}L${f(x + 6)} ${f(yc + h - 9 * s)}"/>`;
    const F = num(it.F); if (F > 0) for (const sg of [-1, 1]){ const fx = X(num(it.x) + sg * F); o += `<circle cx="${f(fx)}" cy="${f(yc)}" r="3.2" style="fill:var(--draw)"/>` + txt(fx, yc + 20, 'F'); }
    return o + (it.label ? txt(x, yc - h - 10, it.label) : '');
  }
  case 'mirror': { const a = P(it.a, tt), b = P(it.b, tt); if (!a || !b) return ''; const x1 = X(a[0]), y1 = Y(a[1]), x2 = X(b[0]), y2 = Y(b[1]), L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L; let o = `<line class="ln" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" style="stroke-width:2.4"/>`; for (let s = 4; s < L; s += 8){ const px = x1 + ux * s, py = y1 + uy * s; o += `<line class="hat" x1="${f(px)}" y1="${f(py)}" x2="${f(px - uy * 7 - ux * 5)}" y2="${f(py + ux * 7 - uy * 5)}"/>`; } return o; }
  case 'angle': {
    const at = P(it.at, tt); if (!at) return ''; const cx = X(at[0]), cy = Y(at[1]), R = Math.max(18, num(it.r, 1) * k), a1 = num(it.a1) * Math.PI / 180, a2 = num(it.a2) * Math.PI / 180;
    const sx = cx + R * Math.cos(a1), sy = cy - R * Math.sin(a1), ex = cx + R * Math.cos(a2), ey = cy - R * Math.sin(a2), lg = Math.abs(a2 - a1) > Math.PI ? 1 : 0, sw = a2 > a1 ? 0 : 1, am = (a1 + a2) / 2;
    return `<path class="ln" style="stroke-width:1.3" d="M${f(sx)} ${f(sy)}A${f(R)} ${f(R)} 0 ${lg} ${sw} ${f(ex)} ${f(ey)}"/>` + txt(cx + (R + 12) * Math.cos(am), cy - (R + 12) * Math.sin(am) + 5, it.label);
  }
  case 'dim': {
    const a = P(it.a, tt), b = P(it.b, tt); if (!a || !b) return ''; const L0 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nwx = -(b[1] - a[1]) / L0, nwy = (b[0] - a[0]) / L0, off = num(it.off, 0);
    const x1 = X(a[0] + nwx * off), y1 = Y(a[1] + nwy * off), x2 = X(b[0] + nwx * off), y2 = Y(b[1] + nwy * off), L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    let o = `<line class="ln" style="stroke-width:1.1" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>` + head(x2, y2, ux, uy, 'dimh', 8) + head(x1, y1, -ux, -uy, 'dimh', 8);
    if (off) o += `<line class="ln dash" x1="${f(X(a[0]))}" y1="${f(Y(a[1]))}" x2="${f(x1)}" y2="${f(y1)}"/><line class="ln dash" x1="${f(X(b[0]))}" y1="${f(Y(b[1]))}" x2="${f(x2)}" y2="${f(y2)}"/>`;
    let nx = -uy, ny = ux; if (ny > 0.1 || (Math.abs(ny) <= 0.1 && nx < 0)){ nx = -nx; ny = -ny; }
    return o + txt((x1 + x2) / 2 + nx * 12, (y1 + y2) / 2 + ny * 12 + 5, it.label, 'lb', Math.abs(nx) > 0.5 ? (nx > 0 ? 'start' : 'end') : 'middle');
  }
  case 'plot': {
    const b = A(it.box), xa = X(Math.min(num(b[0]), num(b[2]))), xb = X(Math.max(num(b[0]), num(b[2]))), yt = Y(Math.max(num(b[1]), num(b[3]))), yb = Y(Math.min(num(b[1]), num(b[3])));
    const U = u => xa + num(u) * (xb - xa) * 0.9, V = v => yb - num(v) * (yb - yt) * 0.9;
    let o = arrow(xa, yb, xb, yb, 'axis', 1.4, 9) + arrow(xa, yb, xa, yt, 'axis', 1.4, 9) + txt(xb, yb + 20, it.xl || 'x', 'lb', 'end') + txt(xa - 8, yt + 6, it.yl || 'y', 'lb', 'end') + txt(xa - 6, yb + 16, '0', 'tx', 'end');
    for (const m of A(it.marks)) if (m && typeof m === 'object'){ const mx = U(m.u), my = V(m.v); o += `<path class="ln dash" d="M${f(mx)} ${f(my)}V${f(yb)}M${f(mx)} ${f(my)}H${f(xa)}"/>`; }
    for (const c of A(it.curves)){ if (!c || typeof c !== 'object') continue; const pp = A(c.pts).filter(Array.isArray).map(p => [U(p[0]), V(p[1])]); if (pp.length < 2) continue; o += `<polyline class="crv" points="${pp.map(p => p.map(f).join(',')).join(' ')}"/>`; const i = Math.floor((pp.length - 1) / 2), [p, q] = [pp[i], pp[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; if (c.arrow !== false) o += head((p[0] + q[0]) / 2 + (q[0] - p[0]) / L * 5, (p[1] + q[1]) / 2 + (q[1] - p[1]) / L * 5, (q[0] - p[0]) / L, (q[1] - p[1]) / L, 'crvh', 10); if (c.label) o += txt((p[0] + q[0]) / 2 + (p[1] - q[1]) / L * 14, (p[1] + q[1]) / 2 + (q[0] - p[0]) / L * 14 + 5, c.label); }
    for (const m of A(it.marks)) if (m && typeof m === 'object'){ const mx = U(m.u), my = V(m.v); o += `<circle cx="${f(mx)}" cy="${f(my)}" r="4" style="fill:var(--draw)"/>` + txt(mx + 8, my - 8, m.s, 'lb', 'start'); }
    return o;
  }
  }
  return '';
}
function render(){
  if (!sc) return; const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
  if (!view || view.W !== W || view.H !== H) view = fit(W, H);
  const fg = $('#fig'); if (phone.matches){ if (Math.abs(H - view.want) > 4){ fg.style.height = view.want + 'px'; return; } } else if (fg.style.height) fg.style.height = '';
  let o = `<defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="hatchl" x1="0" y1="0" x2="0" y2="7"/></pattern></defs>`;
  const items = sc.items.map((it, i) => [it, i]).sort((a, b) => ((ORDER[a[0].t] ?? 4) - (ORDER[b[0].t] ?? 4)) || a[1] - b[1]);
  for (const [it] of items){ try { o += drawItem(it, t); } catch {} }
  const ax0 = sc.axes[0] ? axGeo(sc.axes[0], t) : null;
  if (show.axes) for (const ax of sc.axes){ const g = axGeo(ax, t); if (!g) continue; const ox = X(g.o[0]), oy = Y(g.o[1]), L = g.L * view.k; for (const [e, nm] of [[g.e1, ax.x || 'x'], [g.e2, ax.y || 'y']]){ const x2 = ox + e[0] * L, y2 = oy - e[1] * L; o += arrow(ox, oy, x2, y2, 'axis', 1.3, 9) + tipLabel(x2, y2, e[0], -e[1], nm, 6); } }
  const e1 = ax0 ? ax0.e1 : [1, 0], e2 = ax0 ? ax0.e2 : [0, 1], n1 = sc.axes[0]?.x || 'x', n2 = sc.axes[0]?.y || 'y';
  sc.vectors.forEach((v, i) => {
    if (!show[grp(v.k)]) return; if (v.when && (t < num(v.when[0]) - 1e-9 || t > num(v.when[1]) + 1e-9)) return; const g = vgeo(v, t); if (!g) return;
    const cls = `vec k-${grp(v.k)}${i === hl ? ' hl' : ''}`, x1 = X(g.bx), y1 = Y(g.by), x2 = X(g.bx + g.dx), y2 = Y(g.by + g.dy), L = Math.hypot(x2 - x1, y2 - y1);
    if (L < 3) return;
    if (show.proj && v.comp){
      const s = String(v.s || ''), sub = n => s.includes('_') ? s.replace(/_(\{[^}]*\}|\d+|\p{L}+)/u, (m, x) => `_{${x.replace(/^\{|\}$/g, '')},${n}}`) : `${s}_${n}`;
      for (const [e, n] of [[e1, n1], [e2, n2]]){
        const c = g.dx * e[0] + g.dy * e[1], cx = X(g.bx + e[0] * c), cy = Y(g.by + e[1] * c);
        if (Math.abs(c) * view.k < 5 || Math.abs(c) > 0.985 * Math.hypot(g.dx, g.dy)) continue;
        o += `<g class="${cls}"><line class="guide" x1="${f(x2)}" y1="${f(y2)}" x2="${f(cx)}" y2="${f(cy)}"/></g>` + arrow(x1, y1, cx, cy, cls + ' comp', 1.8, 9);
        const cl = Math.hypot(cx - x1, cy - y1); if (cl > 16) o += `<g class="${cls}">${tipLabel(cx, cy, (cx - x1) / cl, (cy - y1) / cl, sub(n), 6)}</g>`;
      }
    }
    o += arrow(x1, y1, x2, y2, cls, i === hl ? 4 : 2.6, i === hl ? 13 : 11) + `<g class="${cls}">${tipLabel(x2, y2, (x2 - x1) / L, (y2 - y1) / L, v.s)}</g>`;
  });
  svg.innerHTML = o;
  const sl = $('#scrub'); if (sc.T){ sl.value = Math.round(t / sc.T * 1000); $('#time').textContent = t.toFixed(1).replace('.', ',') + ' с'; }
}

/* ---------- player ---------- */
const PLAY = '<svg viewBox="0 0 20 20"><path d="M5 3l12 7-12 7z"/></svg>', PAUSE = '<svg viewBox="0 0 20 20"><path d="M4 3h4v14H4zM12 3h4v14h-4z"/></svg>', AGAIN = '<svg viewBox="0 0 20 20"><path d="M10 4V1L5.5 5 10 9V6a4.5 4.5 0 1 1-4.5 4.5H3.5A6.5 6.5 0 1 0 10 4z"/></svg>';
function updPlay(){ const b = $('#playBtn'); b.innerHTML = playing ? PAUSE : (sc && t >= sc.T - 1e-6 ? AGAIN : PLAY); b.setAttribute('aria-label', playing ? 'Пауза' : 'Запустить'); }
function frame(now){ if (!playing) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt * speed; if (t >= sc.T){ t = sc.T; playing = false; updPlay(); } render(); if (playing) requestAnimationFrame(frame); }
function play(){ if (!sc || !sc.T) return; if (t >= sc.T - 1e-6) t = 0; playing = true; last = performance.now(); updPlay(); requestAnimationFrame(frame); }
function pause(){ playing = false; updPlay(); }
$('#playBtn').onclick = () => playing ? pause() : play();
$('#scrub').oninput = e => { if (!sc) return; pause(); t = sc.T * e.target.value / 1000; render(); updPlay(); };
$('#speed').onclick = e => { const b = e.target.closest('button'); if (!b) return; speed = +b.dataset.s; for (const x of $('#speed').children) x.setAttribute('aria-pressed', x === b); };
const ro = new ResizeObserver(() => { view = null; render(); }); ro.observe($('#fig'));


/* ---------- panels ---------- */
function renderToggles(){
  const has = g => sc.vectors.some(v => grp(v.k) === g);
  const list = [['F', 'Силы', 'var(--cF)'], ['v', 'Скорости', 'var(--cV)'], ['a', 'Ускорения', 'var(--cA)'], ['o', 'Токи', 'var(--cO)']].filter(([g]) => has(g));
  if (sc.vectors.some(v => v.comp)) list.push(['proj', 'Проекции', 'var(--btn)']);
  if (sc.axes.length) list.push(['axes', 'Оси', 'var(--ink)']);
  if (sc.items.some(it => it.t === 'path')) list.push(['path', 'Траектория', 'var(--ink)']);
  $('#tgs').innerHTML = list.map(([g, n, c]) => `<button type="button" class="tg" data-g="${g}" aria-pressed="${show[g]}" style="--c:${c}"><i></i>${n}</button>`).join('');
  $('#projBtn').setAttribute('aria-pressed', show.proj); $('#projBtn').lastChild.textContent = show.proj ? 'Скрыть проекции' : 'Показать проекции';
  $('#projBtn').hidden = !sc.vectors.some(v => v.px || v.py);
}
$('#tgs').onclick = e => { const b = e.target.closest('.tg'); if (!b) return; show[b.dataset.g] = !show[b.dataset.g]; renderToggles(); renderVecs(); render(); };
$('#projBtn').onclick = () => { show.proj = !show.proj; renderToggles(); renderVecs(); render(); };
function renderGiven(){
  const row = x => `<span class="sym">${htmlL(x.s)}</span><span class="val${x.x ? ' x' : ''}">${x.s ? '= ' : ''}${esc(x.v)}</span><span class="dsc${x.x ? ' x' : ''}">${esc(x.d || '')}</span>`;
  const g = sc.given.map(row).join(''), fd = sc.find.map(x => `<span class="sym">${htmlL(x.s)}</span><span class="val">— ?${x.u ? ' ' + esc(x.u) : ''}</span><span class="dsc">${esc(x.d || '')}</span>`).join('');
  $('#given').innerHTML = (g ? `<div class="given">${g}</div>` : '<p class="empty">Данных нет.</p>') + (fd ? `<div class="findh"><h3>Найти</h3><div class="given">${fd}</div></div>` : '');
}
function renderVecs(){
  const n1 = sc.axes[0]?.x || 'x', n2 = sc.axes[0]?.y || 'y', anyP = sc.vectors.some(v => v.px || v.py), sp = show.proj && anyP;
  $('#thx').textContent = 'Проекция на ' + n1; $('#thy').textContent = 'Проекция на ' + n2;
  $('#thx').hidden = $('#thy').hidden = !sp;
  const sw = g => `<svg width="24" height="10" aria-hidden="true" class="vec k-${g}"><line x1="1" y1="5" x2="16" y2="5" stroke-width="2.4"/><path class="hd" d="M23 5L15 1.2V8.8Z"/></svg>`;
  $('#vbody').innerHTML = sc.vectors.length ? sc.vectors.map((v, i) => `<tr data-i="${i}"${i === hl ? ' class="on"' : ''}><td><span class="vn">${sw(grp(v.k))}<span class="sym">${htmlL(v.s)}</span></span><span class="dsc">${esc(KIND[v.k] || '')}</span></td><td>${esc(v.d || '')}</td>` +
    (sp ? `<td data-l="на ${esc(n1)}"><span class="pj">${htmlL(v.px ?? '') || '—'}</span></td><td data-l="на ${esc(n2)}"><span class="pj">${htmlL(v.py ?? '') || '—'}</span></td>` : '') + '</tr>').join('')
    : '<tr><td colspan="4" class="empty">На этом рисунке векторов нет: это схема.</td></tr>';
  const ad = sc.axes[0]?.d;
  $('#axd').textContent = !anyP ? '' : sp ? (ad || 'Оси: x — вправо, y — вверх.') : 'Проекции скрыты: сначала попробуйте записать их сами, потом сверьтесь.';
}
$('#vbody').onmouseover = e => { const r = e.target.closest('tr[data-i]'), i = r ? +r.dataset.i : -1; if (i !== hl){ hl = i; for (const x of $('#vbody').children) x.classList.toggle('on', +x.dataset.i === hl); render(); } };
$('#vbody').onmouseleave = () => { hl = -1; for (const x of $('#vbody').children) x.classList.remove('on'); render(); };
function setScene(raw, opts = {}){
  pause(); sc = norm(raw); compile(); view = null; t = 0; hl = -1;
  $('#scTitle').textContent = sc.title;
  $('#player').hidden = !sc.T;
  $('#notes').innerHTML = sc.notes.map(n => `<li>${htmlL(n)}</li>`).join('');
  renderToggles(); renderGiven(); renderVecs();
  render(); updPlay();
  if (sc.T && !reduce && opts.autoplay !== false) play();
}

/* ---------- memory: learned examples and answer keys ---------- */
const LS = 'chertezhnik-local-v2', isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const cleanMem = m => ({ex:A(m?.ex).filter(isObj).map(x => ({id:String(x.id || rid()), text:String(x.text || '').slice(0, 3000), label:String(x.label || '')})).filter(x => x.text && TYPES.some(T => T.id === x.label)),
  keys:A(m?.keys).filter(isObj).map(x => ({id:String(x.id || rid()), h:String(x.h || ''), text:String(x.text || '').slice(0, 200), ans:String(x.ans || '').slice(0, 60)})).filter(x => x.h && x.ans)});
let mem = cleanMem(lsGet(LS, {})), saving = Promise.resolve();
const hsh = s => { s = prep(s).toLowerCase().replace(/\s+/g, ' ').trim(); let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const tname = id => (TYPES.find(T => T.id === id) || {}).name || id;
function saveMem(){
  lsSet(LS, mem);
  if (!store) return;
  const body = {ex:mem.ex, keys:mem.keys};
  saving = saving.then(() => store.save(body)).catch(() => {});
}
function renderMem(){
  $('#stats').innerHTML = `Знаю <b>${TYPES.length}</b> типов задач · выучил <b>${mem.ex.length}</b> ${plural(mem.ex.length, 'пример', 'примера', 'примеров')} от вас · ответов из сборника: <b>${mem.keys.length}</b>`;
  $('#exList').innerHTML = mem.ex.length ? mem.ex.slice().reverse().map(x => `<li><div><b>${esc(tname(x.label))}</b><small>${esc(x.text.slice(0, 150))}${x.text.length > 150 ? '…' : ''}</small></div><button class="btn ghost sm" data-del-ex="${esc(x.id)}" type="button">Забыть</button></li>`).join('') : '<li><p class="empty">Пока пусто. Если я перепутаю тип задачи — поправьте меня, и я запомню.</p></li>';
  $('#keyList').innerHTML = mem.keys.length ? mem.keys.slice().reverse().map(x => `<li><div><b>${esc(x.ans)}</b><small>${esc(x.text)}</small></div><button class="btn ghost sm" data-del-key="${esc(x.id)}" type="button">Удалить</button></li>`).join('') : '<li><p class="empty">Ответов из сборника пока нет.</p></li>';
}
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
function learn(text, label){ mem.ex = mem.ex.filter(x => hsh(x.text) !== hsh(text)); mem.ex.push({id:rid(), text:text.slice(0, 3000), label}); saveMem(); train(mem.ex); renderMem(); }
$('#exList').onclick = e => { const id = e.target.dataset.delEx; if (id){ mem.ex = mem.ex.filter(x => x.id !== id); saveMem(); train(mem.ex); renderMem(); } };
$('#keyList').onclick = e => { const id = e.target.dataset.delKey; if (id){ mem.keys = mem.keys.filter(x => x.id !== id); saveMem(); renderMem(); } };
$('#teachType').innerHTML = TYPES.map(T => `<option value="${T.id}">${esc(T.name)}</option>`).join('');
$('#teachForm').onsubmit = e => { e.preventDefault(); const v = $('#teachText').value.trim(); if (!v){ $('#teachText').focus(); return; } learn(v, $('#teachType').value); $('#teachText').value = ''; status('Запомнил пример: «' + tname($('#teachType').value) + '».'); };
/* Storage: localStorage by default. To keep memory on your server, define before this script:
   window.chertezhnikStorage = {load: async () => data | null, save: async data => {}, label: 'text for the page'} */
const store = window.chertezhnikStorage || null;
if (store){
  Promise.resolve().then(() => store.load()).then(d => { if (d){ mem = cleanMem(d); lsSet(LS, mem); train(mem.ex); renderMem(); } }).catch(() => {});
  $('#memWhere').textContent = store.label || 'Память сохраняется на сервере.';
}

/* ---------- drawing a problem ---------- */
let cur = null;
function status(msg, err){ const s = $('#status'); s.textContent = msg || ''; s.classList.toggle('err', !!err); }
function drawText(text, force, quiet){
  text = String(text || '').trim();
  if (!text){ status('Вставьте условие задачи.', true); $('#prob').focus(); return; }
  let an; try { an = analyze(text, force); } catch (e){ status('Не получилось разобрать условие. Попробуйте другую формулировку.', true); return; }
  cur = an;
  const t = an.T.T[an.key], au = an.Q.au && an.Q.au.dim === t.dim ? an.Q.au.s : t.u, sc0 = an.T.scene(an.p, an.key, an.Q.g);
  sc0.given = an.given; sc0.find = [{s:t.s, u:showU(au), d:t.d}];
  setScene(sc0);
  attempts = []; renderAtt(); $('#verdict').hidden = true; $('#keyText').value = '';
  const key = mem.keys.find(k => k.h === hsh(text)); $('#keyBox').open = false; if (key) $('#keyText').value = key.ans;
  renderRecog();
  renderFormulas(an.T.id); // [тренажёр] формулы к задаче
  if (!quiet) status('');
  pushRecent(text);
}
function renderRecog(){
  const an = cur, miss = usesOf(an), other = [...an.miss].filter(k => !miss.includes(k));
  $('#recog').hidden = false;
  $('#recogMain').innerHTML = `Распознал: <b>${esc(an.T.name)}</b> <span class="dsc">· уверенность ${Math.round(an.conf * 100)}%</span>`;
  $('#recogMiss').textContent = (an.conf < 0.4 ? 'Не уверен: возможно, такой тип задач я ещё не знаю. Выберите похожий тип ниже. ' : '') + (miss.length ? `Не нашёл в условии: ${miss.map(k => NAMES[k] || k).join(', ')}. Рисунок примерный, ответ проверить не получится.` : '');
  $('#typeChips').innerHTML = an.ranking.map(r => `<button type="button" class="chip" data-t="${r.id}" aria-current="${r.id === an.T.id}">${esc(tname(r.id))}</button>`).join('');
  $('#recogFix').open = an.conf < 0.6;
}
$('#typeChips').onclick = e => { const b = e.target.closest('.chip'); if (!b || !cur) return; const id = b.dataset.t; if (id === cur.T.id) return; learn(cur.Q.raw, id); drawText(cur.Q.raw, id, true); status('Запомнил: такие задачи — «' + tname(id) + '».'); };
$('#drawBtn').onclick = () => { exIdx = -1; markEx(); drawText($('#prob').value); };
$('#prob').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#drawBtn').click(); };

/* ---------- answer check: local solver, the answer is never shown ---------- */
let attempts = [];
const VERD = {correct:'Верно', close:'Почти', wrong:'Неверно', unclear:'Не могу проверить'};
function renderAtt(){ $('#att').innerHTML = attempts.slice(1).map(a => `<li><span>${esc(a.ans)}</span><span>${VERD[a.v]}</span></li>`).join(''); }
function check(){
  if (!cur){ status('Сначала нарисуйте задачу.', true); return; }
  const ans = $('#ans').value.trim(); if (!ans){ $('#ans').focus(); return; }
  const key = mem.keys.find(k => k.h === hsh(cur.Q.raw)), r = judge(cur, ans, key ? key.ans : null), vd = $('#verdict');
  vd.hidden = false; vd.className = 'verdict ' + r.v; vd.innerHTML = `<b>${VERD[r.v]}</b><span></span>`;
  if (r.hint) vd.lastChild.innerHTML = htmlL(r.c); else vd.lastChild.textContent = r.c;
  attempts.unshift({ans, v:r.v}); renderAtt();
}
$('#checkForm').onsubmit = e => { e.preventDefault(); check(); };
$('#keyBtn').onclick = () => {
  if (!cur) return; const v = $('#keyText').value.trim(); if (!v){ $('#keyText').focus(); return; }
  if (!scan(prep(v)).length){ status('В ответе из сборника не вижу числа.', true); return; }
  const h = hsh(cur.Q.raw); mem.keys = mem.keys.filter(k => k.h !== h); mem.keys.push({id:rid(), h, text:cur.Q.raw.slice(0, 120) + (cur.Q.raw.length > 120 ? '…' : ''), ans:v}); saveMem(); renderMem();
  status('Запомнил ответ из сборника для этой задачи.'); if ($('#ans').value.trim()) check();
};

/* ---------- examples and recent ---------- */
const EX = [
 ['Наклонная плоскость', 'Брусок массой 2 кг начинает соскальзывать с наклонной плоскости с углом наклона 30°. Коэффициент трения бруска о плоскость 0,2. Найдите ускорение бруска.'],
 ['Бросок под углом', 'Камень бросили с поверхности земли со скоростью 20 м/с под углом 45° к горизонту. Найдите максимальную высоту подъёма камня. Сопротивлением воздуха пренебречь.'],
 ['Бросок горизонтально', 'Мяч бросили горизонтально с балкона высотой 15 м со скоростью 8 м/с. На каком расстоянии от дома мяч упадёт на землю?'],
 ['Тянут за верёвку', 'Ящик массой 10 кг тянут по полу за верёвку с силой 50 Н, направленной под углом 30° к горизонту. Коэффициент трения 0,2. Найдите ускорение ящика.'],
 ['Брусок на столе', 'Брусок массой 3 кг лежит на гладком горизонтальном столе и связан нерастяжимой нитью, перекинутой через неподвижный блок, с грузом массой 1 кг. Найдите силу натяжения нити.'],
 ['Грузы через блок', 'Через неподвижный блок перекинута нить, к концам которой подвешены грузы массами 3 кг и 5 кг. Найдите ускорение грузов.'],
 ['Пуля в бруске', 'Пуля массой 10 г, летящая горизонтально со скоростью 500 м/с, попадает в брусок массой 2 кг, лежащий на гладком столе, и застревает в нём. Какое количество теплоты выделилось при ударе?'],
 ['Маятник', 'Математический маятник длиной 2,5 м совершает малые колебания. Найдите период колебаний. Ответ округлите до десятых.'],
 ['Пружина', 'Груз массой 400 г колеблется на пружине жёсткостью 160 Н/м. Найдите частоту колебаний.'],
 ['Протон в поле', 'Протон влетает в однородное магнитное поле с индукцией 0,1 Тл перпендикулярно линиям индукции со скоростью 10⁶ м/с. Найдите радиус окружности, по которой он движется.'],
 ['Закон Кулона', 'Два точечных заряда 4 нКл и −6 нКл находятся в вакууме на расстоянии 3 см друг от друга. С какой силой они взаимодействуют?'],
 ['Цепь с вольтметром', 'Источник с ЭДС 12 В и внутренним сопротивлением 1 Ом подключён к двум последовательно соединённым резисторам 2 Ом и 3 Ом. Что покажет вольтметр, подключённый к резистору 3 Ом?'],
 ['Линза', 'Предмет высотой 3 см находится на расстоянии 30 см от собирающей линзы с фокусным расстоянием 20 см. Найдите высоту изображения.']
];
let exIdx = 0, recent = A(lsGet('chertezhnik-recent-v2', [])).filter(x => typeof x === 'string').slice(0, 6);
function markEx(){ for (const b of $('#examples').children) b.setAttribute('aria-current', +b.dataset.i === exIdx); }
$('#examples').innerHTML = EX.map(([n], i) => `<button type="button" class="chip" data-i="${i}">${esc(n)}</button>`).join('');
$('#examples').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; exIdx = +b.dataset.i; $('#prob').value = EX[exIdx][1]; markEx(); drawText(EX[exIdx][1]); };
function renderRecent(){ const r = recent.filter(x => !EX.some(e => e[1] === x)); $('#recentWrap').hidden = !r.length; $('#recent').innerHTML = r.map(x => `<button type="button" class="chip" data-t="${esc(x)}">${esc(x.slice(0, 34))}…</button>`).join(''); }
function pushRecent(text){ if (EX.some(e => e[1] === text)) return; recent = [text, ...recent.filter(x => x !== text)].slice(0, 6); lsSet('chertezhnik-recent-v2', recent); renderRecent(); }
$('#recent').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; $('#prob').value = b.dataset.t; exIdx = -1; markEx(); drawText(b.dataset.t); };

/* ---------- [тренажёр] связь с «Тренажёром формул» ----------
   window.CH_FORMULAS (links.js) — формулы из базы тренажёра к каждому типу задач, уже отрисованные.
   Ссылка ../index.html#f74 открывает формулу в справочнике, #train-f13-f17 запускает тест на сборку из них. */
function renderFormulas(typeId){
  const box = $('#fcard'), d = (window.CH_FORMULAS || {})[typeId];
  if (!box) return;
  if (!d || !d.items.length){ box.hidden = true; return; }
  box.hidden = false;
  $('#flist').innerHTML = d.items.map(x => `<li><a href="../index.html#${esc(x.id)}"><span class="fn-name">${esc(x.name)}</span>${x.html}</a></li>`).join('');
  $('#ftrain').href = '../index.html#train-' + d.items.map(x => x.id).join('-');
  $('#ftrain').textContent = `Потренировать эти формулы (${d.items.length}) →`;
}
/* пример нужного типа по ссылке вида chertezhnik/#incline */
const EX_BY_TYPE = {incline:0, kin:1, pull:3, table:4, atwood:5, collision:6, pendulum:7, spring:8, magnetic:9, coulomb:10, circuit:11, lens:12};
function openFromHash(){
  const i = EX_BY_TYPE[location.hash.slice(1)];
  exIdx = i ?? 0; $('#prob').value = EX[exIdx][1]; drawText(EX[exIdx][1]); markEx();
}
window.addEventListener('hashchange', openFromHash);

train(mem.ex); renderMem(); renderRecent();
window.chertezhnik = {drawText, setScene, engine:E};
openFromHash();
})();
