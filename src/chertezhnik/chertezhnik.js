/* Чертёжник — интерфейс: рисунок, анимация, проверка, память. Требует chertezhnik-engine.js. */
(() => {
'use strict';
const E = window.ChertezhnikEngine;
if (!E) throw new Error('Подключите chertezhnik-engine.js раньше chertezhnik.js');
const {prep, scan, supS, nf, TYPES, analyze, train, judge, usesOf, NAMES, showU, EXPS, SEC, matchExp, route} = E;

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
const show = {F:true, v:true, a:true, p:true, o:true, proj:false, axes:true, path:true};
const grp = k => k === 'F' ? 'F' : k === 'v' ? 'v' : k === 'a' ? 'a' : k === 'p' ? 'p' : 'o';
const KIND = {F:'сила', v:'скорость', a:'ускорение', p:'импульс', E:'напряжённость', B:'индукция', I:'ток', r:'перемещение'};

function norm(raw){
  const r = JSON.parse(JSON.stringify(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}));
  const o = x => x && typeof x === 'object' && !Array.isArray(x);
  const s = {title:String(r.title || 'Рисунок к задаче').slice(0, 90), given:A(r.given).filter(o), find:A(r.find).filter(o), items:A(r.items).filter(o),
    vectors:A(r.vectors).filter(o), axes:A(r.axes).filter(o).slice(0, 2), motions:A(r.motions).filter(m => o(m) && m.id != null), notes:A(r.notes).map(String).slice(0, 4), lesson:typeof r.lesson === 'string' ? r.lesson.trim() : ''};
  const T = num(r.T, 0);
  for (const m of s.motions){ const tt = A(m.t); m.t0 = Math.max(0, num(tt[0], 0)); m.t1 = Math.max(m.t0, num(tt[1], T || 3)); }
  s.T = Math.min(30, Math.max(T, 0, ...s.motions.map(m => m.t1)));
  return s;
}
function segF(m, p, u){
  const q = {x:p.x, y:p.y, rot:p.rot};
  if (m.type === 'kin'){ const v = A(m.v), a = A(m.a); q.x += num(v[0]) * u + num(a[0]) * u * u / 2; q.y += num(v[1]) * u + num(a[1]) * u * u / 2; }
  else if (m.type === 'circle'){ const c = A(m.c), cx = num(c[0]), cy = num(c[1]), R = Math.hypot(p.x - cx, p.y - cy), ph = Math.atan2(p.y - cy, p.x - cx) + num(m.w, 1) * u; q.x = cx + R * Math.cos(ph); q.y = cy + R * Math.sin(ph); }
  else if (m.type === 'osc'){ const am = A(m.A), s = Math.sin(num(m.w, 2) * u); q.x += num(am[0]) * s; q.y += num(am[1]) * s; }
  else if (m.type === 'pend'){ const pv = A(m.pivot), px = num(pv[0]), py = num(pv[1]), L = Math.hypot(p.x - px, p.y - py), th = Math.atan2(p.x - px, py - p.y) * Math.cos(num(m.w, 2) * u); q.x = px + L * Math.sin(th); q.y = py - L * Math.cos(th); }
  else if (m.type === 'spin'){ q.rot = (p.rot || 0) + (num(m.w) * u + num(m.e) * u * u / 2) * 180 / Math.PI; }
  else if (m.type === 'track'){ const pts = trackPts(m); if (pts.length){ const L = pts.cum[pts.length - 1], d = Math.max(0, Math.min(1, u / Math.max(1e-6, m.t1 - m.t0))) * L; let i = 1; while (i < pts.length - 1 && pts.cum[i] < d) i++; const a = pts[i - 1], b = pts[i] || a, seg = (pts.cum[i] - pts.cum[i - 1]) || 1, fr = Math.max(0, Math.min(1, (d - pts.cum[i - 1]) / seg)); q.x = a[0] + (b[0] - a[0]) * fr; q.y = a[1] + (b[1] - a[1]) * fr; } }
  else if (m.type === 'move'){ const to = A(m.to), e = ease(u / Math.max(1e-6, m.t1 - m.t0)); q.x = p.x + (num(to[0], p.x) - p.x) * e; q.y = p.y + (num(to[1], p.y) - p.y) * e; }
  else if (m.type === 'rot'){ q.rot = (p.rot || 0) + (num(m.to) - (p.rot || 0)) * ease(u / Math.max(1e-6, m.t1 - m.t0)); }
  else if (m.type === 'pendsin'){ const pv = A(m.pivot), px = num(pv[0]), py = num(pv[1]), L = Math.hypot(p.x - px, p.y - py), th = Math.atan2(p.x - px, py - p.y) + num(m.amp, 20) * Math.PI / 180 * Math.sin(num(m.w, 2) * u); q.x = px + L * Math.sin(th); q.y = py - L * Math.cos(th); }
  else if (m.type === 'swing'){ q.rot = (p.rot || 0) + num(m.amp) * Math.sin(num(m.w, 2) * u + num(m.ph)); }
  return q;
}
function ease(x){ return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); }
function trackPts(m){
  if (m._pts) return m._pts;
  const pts = A(m.pts).filter(Array.isArray).map(q => [num(q[0]), num(q[1])]); pts.cum = [0];
  for (let i = 1; i < pts.length; i++) pts.cum.push(pts.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return (m._pts = pts);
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
  for (const it of sc.items) if (it.id != null && ['box','ball','pulley','charge','dot','rod','ring','hemi','pt'].includes(it.t)) B[it.id] = {x:num(it.x), y:num(it.y), rot:num(it.rot), it};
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
  if (v.end && v.on != null && B[v.on] && B[v.on].it.t === 'rod'){ const p = pos(v.on, tt), h = num(B[v.on].it.len, 4) / 2 * num(v.end), a = (p.rot || 0) * Math.PI / 180; bx += h * Math.cos(a); by += h * Math.sin(a); }
  const off = A(v.off); bx += num(off[0]); by += num(off[1]);
  const L = Math.max(0, num(v.len, 1.5));
  for (const [key, sg] of [['toward', 1], ['away', -1]]) if (v[key] != null){ const q = P(v[key], tt); if (q){ const dx = (q[0] - bx) * sg, dy = (q[1] - by) * sg, m = Math.hypot(dx, dy) || 1; return {bx, by, dx:dx / m * L, dy:dy / m * L}; } }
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
    case 'dot': case 'text': case 'pt': { const p = bp(); add(p.x, p.y); break; }
    case 'rod': case 'ring': case 'hemi': { const p = bp(), r = it.t === 'rod' ? num(it.len, 4) / (it.kind === 'pointer' ? 1 : 2) + num(it.r, 0) : num(it.r, 1); add(p.x - r, p.y - r); add(p.x + r, p.y + r); break; }
    case 'level': add(num(it.x), num(it.y)); add(num(it.x) + num(it.w, 1), num(it.y) + Math.max(num(it.h), num(it.h2, num(it.h)))); break;
    case 'waves': add(num(it.x), num(it.y)); break;
    case 'fringes': case 'band': add(num(it.x) - num(it.w, 0.3), num(it.y1)); add(num(it.x) + num(it.w, 0.3), num(it.y2)); break;
    case 'spark': ps([it.a, it.b]); break;
    case 'coil': add(num(it.x) - num(it.w, 4) / 2, num(it.y) - num(it.h, 2) / 2); add(num(it.x) + num(it.w, 4) / 2, num(it.y) + num(it.h, 2) / 2); break;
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
const CW = new Set(['red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gold', 'metal', 'hg', 'water', 'dark', 'light', 'glass', 'grey']);
const cc = it => it.c && CW.has(it.c) ? ' c-' + it.c : '';
const sw = it => it.w ? ` style="stroke-width:${num(it.w, 2)}"` : '';
const ORDER = {ebar:8, level:1, ring:2, fringes:2, waves:3, coil:4, hemi:5, rod:6, band:6, spark:7, pt:9, arr:7, field:0, plot:1, ground:2, poly:2, mirror:2, lens:2, path:3, line:4, ray:4, rope:4, spring:4, el:4, box:5, ball:5, charge:5, pulley:6, dot:7, angle:7, dim:7, text:8};
function drawItem(it, tt){
  const k = view.k, bp = () => pos(it.id, tt) || {x:num(it.x), y:num(it.y), rot:num(it.rot)};
  switch (it.t){
  case 'ground': { const y = Y(num(it.y)), xa = X(Math.min(num(it.x1), num(it.x2))), xb = X(Math.max(num(it.x1), num(it.x2))); let o = `<line class="gnd" x1="${f(xa)}" y1="${f(y)}" x2="${f(xb)}" y2="${f(y)}"/>`; for (let x = xa + 8; x <= xb; x += 9) o += `<line class="hat" x1="${f(x)}" y1="${f(y)}" x2="${f(x - 7)}" y2="${f(y + 7)}"/>`; return o; }
  case 'poly': { const pp = polyPts(it.pts, tt); return pp.length > 1 ? `<path class="poly${it.hatch ? ' h' : cc(it)}" d="M${pp.map(p => p.map(f).join(' ')).join('L')}Z"/>` : ''; }
  case 'line': case 'rope': { const pp = polyPts(it.pts, tt); if (pp.length < 2) return ''; return `<polyline class="${it.t === 'rope' ? 'rope' : 'ln'}${it.dash ? ' dash' : ''}${cc(it)}"${sw(it)} points="${pp.map(p => p.map(f).join(',')).join(' ')}"/>` + midLabel(pp, it.label); }
  case 'arr': { const a = P(it.a, tt), b = P(it.b, tt); if (!a || !b) return ''; const x1 = X(a[0]), y1 = Y(a[1]), x2 = X(b[0]), y2 = Y(b[1]), L = Math.hypot(x2 - x1, y2 - y1) || 1; return arrow(x1, y1, x2, y2, 'axis obj' + (it.dash ? ' dsh' : ''), 2.6, 12) + tipLabel(x2, y2, (x2 - x1) / L, (y2 - y1) / L, it.label, 6); }
  case 'ray': { const pp = polyPts(it.pts, tt); if (pp.length < 2) return ''; if (it.dash) return `<polyline class="ray dash${cc(it)}" points="${pp.map(p => p.map(f).join(',')).join(' ')}"/>`; let o = `<polyline class="ray${cc(it)}" points="${pp.map(p => p.map(f).join(',')).join(' ')}"/>`; for (let i = 0; i < pp.length - 1; i++){ const [a, b] = [pp[i], pp[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 24) o += head((a[0] + b[0]) / 2 + (b[0] - a[0]) / L * 5, (a[1] + b[1]) / 2 + (b[1] - a[1]) / L * 5, (b[0] - a[0]) / L, (b[1] - a[1]) / L, 'rayh' + cc(it)); } return o + midLabel(pp, it.label); }
  case 'spring': { const a = P(it.a, tt), b = P(it.b, tt); if (!a || !b) return ''; const x1 = X(a[0]), y1 = Y(a[1]), x2 = X(b[0]), y2 = Y(b[1]), L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, n = Math.max(3, Math.round(num(it.n, 8))), s0 = Math.min(10, L * 0.12); let d = `M${f(x1)} ${f(y1)}L${f(x1 + ux * s0)} ${f(y1 + uy * s0)}`; const step = (L - 2 * s0) / (n * 2); for (let i = 1; i < n * 2; i++){ const s = s0 + step * i, sg = i % 2 ? 7 : -7; d += `L${f(x1 + ux * s - uy * sg)} ${f(y1 + uy * s + ux * sg)}`; } d += `L${f(x2 - ux * s0)} ${f(y2 - uy * s0)}L${f(x2)} ${f(y2)}`; return `<path class="spr" d="${d}"/>` + (it.label ? txt((x1 + x2) / 2 - uy * 18, (y1 + y2) / 2 + ux * 18 + 5, it.label) : ''); }
  case 'box': { const p = bp(), cx = X(p.x), cy = Y(p.y), w = Math.max(8, num(it.w, 1) * k), h = Math.max(8, num(it.h, 1) * k), big = w > 26 && h > 20; return `<rect class="body${cc(it)}" x="${f(cx - w / 2)}" y="${f(cy - h / 2)}" width="${f(w)}" height="${f(h)}" rx="2" transform="rotate(${f(-(p.rot || 0))} ${f(cx)} ${f(cy)})"/>` + (it.label ? (big ? (() => { const a = -(p.rot || 0) * Math.PI / 180, d = w * 0.28; return txt(cx - Math.cos(a) * d, cy - Math.sin(a) * d + 5, it.label); })() : txt(cx, cy - h / 2 - 8, it.label)) : ''); }
  case 'ball': { const p = bp(), cx = X(p.x), cy = Y(p.y), r = Math.max(3, num(it.r, 0.3) * k); return `<circle class="body${cc(it)}" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/>` + (it.label ? (r >= 13 ? txt(cx, cy + 5, it.label) : txt(cx + r + 4, cy - r - 2, it.label, 'lb', 'start')) : ''); }
  case 'pulley': { const p = bp(), cx = X(p.x), cy = Y(p.y), r = Math.max(6, num(it.r, 0.4) * k), a = -(p.rot || 0) * Math.PI / 180, dx = Math.cos(a) * r * 0.78, dy = Math.sin(a) * r * 0.78; return `<circle class="pul" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/><line class="ln" x1="${f(cx - dx)}" y1="${f(cy - dy)}" x2="${f(cx + dx)}" y2="${f(cy + dy)}" style="stroke-width:1.2"/><circle cx="${f(cx)}" cy="${f(cy)}" r="2.6" style="fill:var(--draw)"/>`; }
  case 'charge': { const p = bp(), cx = X(p.x), cy = Y(p.y), r = Math.max(10, num(it.r, 0.35) * k), neg = String(it.sign).trim() === '-' || it.sign === '−'; return `<circle class="chg ${neg ? 'n' : 'p'}" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/><text class="sign" x="${f(cx)}" y="${f(cy + 6)}" text-anchor="middle">${neg ? '−' : '+'}</text>` + (it.label ? txt(cx + r + 4, cy + r + 12, it.label, 'lb', 'start') : ''); }
  case 'dot': { const p = bp(), cx = X(p.x), cy = Y(p.y), r = num(it.size, 3.6); return `<circle class="dt${cc(it)}" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/>` + (it.label ? txt(cx - r - 4, cy - r - 5, it.label, 'lb', 'end') : ''); }
  case 'pt': return '';
  case 'ebar': { const b = pos(it.of, tt); if (!b) return ''; const y0 = 0.35, fr = Math.max(0, Math.min(1, (b.y - y0) / Math.max(1e-6, num(it.hmax, 6) - y0))), v = it.what === 'p' ? fr : 1 - fr, x = X(num(it.x)), yb = Y(num(it.y)), w = num(it.w, 0.6) * k, H = num(it.h, 5) * k, h = Math.max(1, v * H); return `<rect class="lvl c-grey" x="${f(x)}" y="${f(yb - H)}" width="${f(w)}" height="${f(H)}" style="opacity:.35"/><rect class="lvl${cc(it)}" x="${f(x)}" y="${f(yb - h)}" width="${f(w)}" height="${f(h)}"/>` + txt(x + w / 2, yb + 18, it.label || ''); }
  case 'rod': {
    const p = bp(), cx = X(p.x), cy = Y(p.y), kind = it.kind || 'bar', a = -(p.rot || 0) * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), L = num(it.len, 4) * k / (kind === 'pointer' ? 1 : 2);
    const e1 = [cx + ux * L, cy + uy * L], e2 = kind === 'pointer' ? [cx, cy] : [cx - ux * L, cy - uy * L], pv = `<circle class="dt" cx="${f(cx)}" cy="${f(cy)}" r="2.8"/>`, ln = (p, q, cls, w) => `<line class="${cls}" x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(q[0])}" y2="${f(q[1])}" style="stroke-width:${w}"/>`;
    if (kind === 'needle'){ const w = 6.5, n = [-uy * w, ux * w], c1 = [cx + n[0], cy + n[1]], c2 = [cx - n[0], cy - n[1]], pt = q => q.map(f).join(' '); return `<path class="ndl n" d="M${pt(e1)}L${pt(c1)}L${pt(c2)}Z"/><path class="ndl s" d="M${pt(e2)}L${pt(c1)}L${pt(c2)}Z"/>` + pv; }
    let o = ln(e1, e2, 'ln', kind === 'pointer' ? 2.2 : 2.6);
    const r = Math.max(5, num(it.r, 0.3) * k), lb = A(it.labels), lab = (e, s, sg) => s ? txt(e[0] + ux * sg * (r + 12), e[1] + uy * sg * (r + 12) + 5, s) : '';
    if (kind === 'balls' || kind === 'charged'){ o += `<circle class="${kind === 'charged' ? 'chg p' : 'body' + cc(it)}" cx="${f(e1[0])}" cy="${f(e1[1])}" r="${f(r)}"/>` + `<circle class="body${cc(it)}" cx="${f(e2[0])}" cy="${f(e2[1])}" r="${f(kind === 'charged' ? r * 0.55 : r)}"/>`; if (kind === 'charged') o += `<text class="sign" x="${f(e1[0])}" y="${f(e1[1] + 6)}" text-anchor="middle">+</text>`; o += lab(e1, lb[0], 1) + lab(e2, lb[1], -1); }
    if (kind === 'vanes'){ const v = (s0, s1) => [[cx + ux * L * s0, cy + uy * L * s0], [cx + ux * L * s1, cy + uy * L * s1]]; const [p1, q1] = v(0.62, 1), [p2, q2] = v(-0.62, -1); o += ln(p1, q1, 'vane dk', 7) + ln(p2, q2, 'vane lt', 7); }
    if (kind === 'cross'){ const f2 = [cx - uy * L, cy + ux * L], f3 = [cx + uy * L, cy - ux * L]; o += ln(f2, f3, 'ln', 2.6); for (const e of [e1, e2, f2, f3]) o += `<circle class="body" cx="${f(e[0])}" cy="${f(e[1])}" r="5"/>`; }
    return o + pv;
  }
  case 'ring': {
    const p = bp(), cx = X(p.x), cy = Y(p.y), R = Math.max(4, num(it.r, 1) * k), g = A(it.gap), cls = `ring${it.dash ? ' dash' : ''}${cc(it)}`;
    let o;
    if (g.length === 2){ const rot = p.rot || 0, a1 = (num(g[1]) + rot) * Math.PI / 180, a2 = (num(g[0]) + 360 + rot) * Math.PI / 180, sx = cx + R * Math.cos(a1), sy = cy - R * Math.sin(a1), ex = cx + R * Math.cos(a2), ey = cy - R * Math.sin(a2); o = `<path class="${cls}" d="M${f(sx)} ${f(sy)}A${f(R)} ${f(R)} 0 ${a2 - a1 > Math.PI ? 1 : 0} 0 ${f(ex)} ${f(ey)}"/>`; }
    else o = `<circle class="${cls}" cx="${f(cx)}" cy="${f(cy)}" r="${f(R)}"/>`;
    return o + (it.label ? txt(cx, cy - R - 10, it.label, 'tx') : '');
  }
  case 'hemi': { const p = bp(), cx = X(p.x), cy = Y(p.y), R = num(it.r, 2) * k, r = it.side === 'r'; return `<path class="hemi${cc(it) || ' c-metal'}" d="M${f(cx)} ${f(cy - R)}A${f(R)} ${f(R)} 0 0 ${r ? 1 : 0} ${f(cx)} ${f(cy + R)}Z"/><line class="ln" x1="${f(cx)}" y1="${f(cy - R - 7)}" x2="${f(cx)}" y2="${f(cy + R + 7)}" style="stroke-width:4"/>`; }
  case 'level': { const s = A(it.span), t0 = num(s[0]), t1 = num(s[1], t0 + 1), h = num(it.h) + (num(it.h2, num(it.h)) - num(it.h)) * ease((tt - t0) / Math.max(1e-6, t1 - t0)), x0 = X(num(it.x)), y0 = Y(num(it.y)), hp = Math.max(0, h * k); return `<rect class="lvl${cc(it)}" x="${f(x0)}" y="${f(y0 - hp)}" width="${f(num(it.w, 1) * k)}" height="${f(hp)}"/>`; }
  case 'waves': {
    const R = num(it.v, 2) * (tt - num(it.t0)), lam = Math.max(0.2, num(it.lam, 1)), rmax = num(it.rmax, 8); if (R <= 0) return '';
    const cx = X(num(it.x)), cy = Y(num(it.y)), a1 = num(it.a1, 0) * Math.PI / 180, a2 = num(it.a2, 360) * Math.PI / 180, full = a2 - a1 >= 2 * Math.PI - 1e-6; let o = '';
    for (let r = R % lam; r <= Math.min(R, rmax) + 1e-9; r += lam){ if (r < 0.08) continue; const rp = r * k, op = f(0.15 + 0.75 * (1 - r / (rmax + 0.01)));
      o += full ? `<circle class="wv${cc(it)}" cx="${f(cx)}" cy="${f(cy)}" r="${f(rp)}" style="opacity:${op}"/>` : `<path class="wv${cc(it)}" style="opacity:${op}" d="M${f(cx + rp * Math.cos(a1))} ${f(cy - rp * Math.sin(a1))}A${f(rp)} ${f(rp)} 0 ${a2 - a1 > Math.PI ? 1 : 0} 0 ${f(cx + rp * Math.cos(a2))} ${f(cy - rp * Math.sin(a2))}"/>`; }
    return o;
  }
  case 'fringes': {
    const x = X(num(it.x)), ya = Y(Math.max(num(it.y1), num(it.y2))), yb = Y(Math.min(num(it.y1), num(it.y2))), w = Math.max(6, num(it.w, 0.5) * k), n = Math.max(1, num(it.n, 7)), N = 70, hgt = yb - ya, yc = (ya + yb) / 2, per = hgt / n;
    let o = `<rect class="scr" x="${f(x - w / 2)}" y="${f(ya)}" width="${f(w)}" height="${f(hgt)}"/>`;
    for (let i = 0; i < N; i++){ const y = ya + hgt * (i + 0.5) / N, I = Math.cos(Math.PI * (y - yc) / per) ** 2 * Math.exp(-(((y - yc) / hgt) ** 2) * 3); o += `<rect class="fr" x="${f(x - w / 2)}" y="${f(ya + hgt * i / N)}" width="${f(w)}" height="${f(hgt / N + 0.6)}" style="opacity:${f(I)}"/>`; }
    return o;
  }
  case 'band': return `<line class="band${cc(it)}" x1="${f(X(num(it.x)))}" y1="${f(Y(num(it.y1)))}" x2="${f(X(num(it.x)))}" y2="${f(Y(num(it.y2)))}"/>`;
  case 'spark': { const a = P(it.a, tt), b = P(it.b, tt); if (!a || !b) return ''; const x1 = X(a[0]), y1 = Y(a[1]), x2 = X(b[0]), y2 = Y(b[1]), L = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / L, ny = (x2 - x1) / L; let d = `M${f(x1)} ${f(y1)}`; for (let i = 1; i < 5; i++){ const s = i / 5, j = i % 2 ? 5 : -5; d += `L${f(x1 + (x2 - x1) * s + nx * j)} ${f(y1 + (y2 - y1) * s + ny * j)}`; } d += `L${f(x2)} ${f(y2)}`; return `<circle class="glow" cx="${f((x1 + x2) / 2)}" cy="${f((y1 + y2) / 2)}" r="13"/><path class="spk" d="${d}"/>`; }
  case 'coil': { const cx = X(num(it.x)), cy = Y(num(it.y)), w = num(it.w, 4) * k, h = num(it.h, 2) * k, n = Math.max(2, Math.round(num(it.n, 8))); let o = ''; for (let i = 0; i < n; i++) o += `<ellipse class="coil" cx="${f(cx - w / 2 + w * (i + 0.5) / n)}" cy="${f(cy)}" rx="${f(w / n * 0.6)}" ry="${f(h / 2)}"/>`; return o + (it.label ? txt(cx, cy - h / 2 - 10, it.label, 'tx') : ''); }
  case 'text': { const p = bp(); return txt(X(p.x), Y(p.y), it.s ?? it.label, 'tx'); }
  case 'path': { if (!show.path || !segs[it.of]) return ''; let pts = []; const T1 = it.grow ? tt : sc.T; for (let i = 0; i <= 120; i++){ const p = pos(it.of, T1 * i / 120); pts.push(f(X(p.x)) + ',' + f(Y(p.y))); } return `<polyline class="trail" points="${pts.join(' ')}"/>`; }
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
  for (const [it] of items){ if (it.when && (t < num(A(it.when)[0]) - 1e-9 || t > num(A(it.when)[1], 1e9) + 1e-9)) continue; try { o += drawItem(it, t); } catch {} }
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
  const list = [['F', 'Силы', 'var(--cF)'], ['v', 'Скорости', 'var(--cV)'], ['a', 'Ускорения', 'var(--cA)'], ['p', 'Импульсы', 'var(--cO)'], ['o', 'Поля и токи', 'var(--cO)']].filter(([g]) => has(g));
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
  const VS = sc.vectors.map((v, i) => [v, i]).filter(([v]) => v.d);
  $('#vbody').innerHTML = VS.length ? VS.map(([v, i]) => `<tr data-i="${i}"${i === hl ? ' class="on"' : ''}><td><span class="vn">${sw(grp(v.k))}<span class="sym">${htmlL(v.s)}</span></span><span class="dsc">${esc(v.kn || KIND[v.k] || '')}</span></td><td>${esc(v.d || '')}</td>` +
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
  $('#vecCard').hidden = mode === 'exp' && !sc.vectors.some(v => v.d);
  if (mode !== 'exp') $('#scSub').hidden = true;
  render(); updPlay();
  if (sc.T && !reduce && opts.autoplay !== false) play();
}

/* ---------- memory: learned examples and answer keys ---------- */
const LS = 'chertezhnik-local-v2', isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const cleanMem = m => ({ex:A(m?.ex).filter(isObj).map(x => ({id:String(x.id || rid()), text:String(x.text || '').slice(0, 3000), label:String(x.label || '')})).filter(x => x.text && (TYPES.some(T => T.id === x.label) || EXPS.some(e => 'x:' + e.id === x.label))),
  keys:A(m?.keys).filter(isObj).map(x => ({id:String(x.id || rid()), h:String(x.h || ''), text:String(x.text || '').slice(0, 200), ans:String(x.ans || '').slice(0, 60)})).filter(x => x.h && x.ans)});
let mem = cleanMem(lsGet(LS, {})), saving = Promise.resolve();
const hsh = s => { s = prep(s).toLowerCase().replace(/\s+/g, ' ').trim(); let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const tname = id => String(id).startsWith('x:') ? (EXPS.find(e => 'x:' + e.id === id) || {}).name || id : (TYPES.find(T => T.id === id) || {}).name || id;
function saveMem(){
  lsSet(LS, mem);
  if (!store) return;
  const body = {ex:mem.ex, keys:mem.keys};
  saving = saving.then(() => store.save(body)).catch(() => {});
}
function renderMem(){
  $('#stats').innerHTML = `Знаю <b>${TYPES.length}</b> типов задач и <b>${EXPS.length}</b> ${plural(EXPS.length, 'опыт', 'опыта', 'опытов')} · выучил <b>${mem.ex.length}</b> ${plural(mem.ex.length, 'пример', 'примера', 'примеров')} от вас · ответов из сборника: <b>${mem.keys.length}</b>`;
  $('#exList').innerHTML = mem.ex.length ? mem.ex.slice().reverse().map(x => `<li><div><b>${esc(tname(x.label))}</b><small>${esc(x.text.slice(0, 150))}${x.text.length > 150 ? '…' : ''}</small></div><button class="btn ghost sm" data-del-ex="${esc(x.id)}" type="button">Забыть</button></li>`).join('') : '<li><p class="empty">Пока пусто. Если я перепутаю тип задачи или опыт — поправьте меня, и я запомню.</p></li>';
  $('#keyList').innerHTML = mem.keys.length ? mem.keys.slice().reverse().map(x => `<li><div><b>${esc(x.ans)}</b><small>${esc(x.text)}</small></div><button class="btn ghost sm" data-del-key="${esc(x.id)}" type="button">Удалить</button></li>`).join('') : '<li><p class="empty">Ответов из сборника пока нет.</p></li>';
}
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
function learn(text, label){ mem.ex = mem.ex.filter(x => hsh(x.text) !== hsh(text)); mem.ex.push({id:rid(), text:text.slice(0, 3000), label}); saveMem(); train(mem.ex); renderMem(); }
$('#exList').onclick = e => { const id = e.target.dataset.delEx; if (id){ mem.ex = mem.ex.filter(x => x.id !== id); saveMem(); train(mem.ex); renderMem(); } };
$('#keyList').onclick = e => { const id = e.target.dataset.delKey; if (id){ mem.keys = mem.keys.filter(x => x.id !== id); saveMem(); renderMem(); } };
$('#teachType').innerHTML = `<optgroup label="Задачи">${TYPES.map(T => `<option value="${T.id}">${esc(T.name)}</option>`).join('')}</optgroup>` + SEC.map((n, i) => `<optgroup label="Опыты: ${esc(n)}">${EXPS.filter(e => e.sec === i).map(e => `<option value="x:${e.id}">${esc(e.name)}</option>`).join('')}</optgroup>`).join('');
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
  const t = an.tt || an.T.T[an.key], au = an.Q.au && an.Q.au.dim === t.dim ? an.Q.au.s : t.u, sc0 = an.T.scene(an.p, an.key, an.Q.g);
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
  const an = cur, miss = usesOf(an);
  $('#recog').hidden = false; $('#recogFix').querySelector('summary').textContent = 'Не тот тип задачи? Выберите верный — я запомню';
  $('#recogMain').innerHTML = `Распознал: <b>${esc(an.T.name)}</b> <span class="dsc">· уверенность ${Math.round(an.conf * 100)}%</span>`;
  $('#recogMiss').textContent = (an.conf < 0.4 ? 'Не уверен: возможно, такой тип задач я ещё не знаю. Выберите похожий тип ниже. ' : '') + (miss.length ? `Не нашёл в условии: ${miss.map(k => NAMES[k] || k).join(', ')}. Рисунок примерный, ответ проверить не получится.` : '');
  $('#typeChips').innerHTML = an.ranking.map(r => `<button type="button" class="chip" data-t="${r.id}" aria-current="${r.id === an.T.id}">${esc(tname(r.id))}</button>`).join('');
  $('#recogFix').open = an.conf < 0.6;
}
$('#typeChips').onclick = e => {
  const b = e.target.closest('.chip'); if (!b) return;
  if (b.dataset.all){ $('#typeChips').innerHTML = EXPS.map(x => `<button type="button" class="chip" data-x="${x.id}" aria-current="${!!(curExp && curExp.e && curExp.e.id === x.id)}">${esc(x.name)}</button>`).join(''); return; }
  if (b.dataset.x){ const id = b.dataset.x, q = curExp && curExp.text; if (q && (!curExp.e || curExp.e.id !== id)){ learn(q, 'x:' + id); status('Запомнил: «' + q.slice(0, 40) + '» — это ' + tname('x:' + id) + '.'); } showExp(id, q || null, true); return; }
  if (!cur) return; const id = b.dataset.t; if (id === cur.T.id) return; learn(cur.Q.raw, id); drawText(cur.Q.raw, id, true); status('Запомнил: такие задачи — «' + tname(id) + '».');
};

/* ---------- experiments: drawing, story and a quick quiz ---------- */
let mode = 'task', curExp = null;
function setMode(m){
  mode = m;
  $('#tabTask').setAttribute('aria-selected', m === 'task'); $('#tabExp').setAttribute('aria-selected', m === 'exp');
  $('#probCap').textContent = m === 'exp' ? 'Название или описание опыта' : 'Условие задачи';
  $('#prob').placeholder = m === 'exp' ? 'Например: опыт Резерфорда, или «стрелка компаса возле провода с током»' : 'Вставьте условие задачи';
  $('#givenCard').hidden = $('#checkCard').hidden = m === 'exp';
  $('#aboutCard').hidden = $('#quizCard').hidden = m !== 'exp';
  document.querySelector('.app').classList.toggle('exp', m === 'exp'); $('#lower').classList.toggle('two', m === 'exp');
  if (m === 'task') $('#vecCard').hidden = false;
  $('#recog').hidden = true; renderExamples();
}
$('#tabTask').onclick = () => { if (mode !== 'task'){ setMode('task'); exIdx = EX0; $('#prob').value = EX[EX0][2]; markEx(); drawText(EX[EX0][2]); } };
$('#tabExp').onclick = () => { if (mode !== 'exp'){ setMode('exp'); const e = EXPS.find(x => x.id === 'rutherford') || EXPS[0]; $('#prob').value = e.name; showExp(e.id, null); } };
function showExp(id, text, quiet){
  const e = EXPS.find(x => x.id === id); if (!e) return;
  if (mode !== 'exp') setMode('exp');
  const sc0 = e.scene(); sc0.title = e.name; sc0.notes = e.watch; sc0.given = []; sc0.find = [];
  curExp = {e, text};
  setScene(sc0);
  $('#scSub').textContent = e.full + ' · ' + e.au + ', ' + e.year; $('#scSub').hidden = false;
  $('#abWho').textContent = e.who + ' — ' + e.where + ', ' + e.year + '.';
  $('#abWhy').textContent = e.why; $('#abHow').textContent = e.how; $('#abRes').textContent = e.result; $('#abMean').textContent = e.meaning;
  buildQuiz(e); markEx();
  renderFormulas('x:' + e.id); // [тренажёр] формулы к опыту
  if (text){
    const m = matchExp(text), r = m.find(x => x.id === id);
    $('#recog').hidden = false;
    $('#recogMain').innerHTML = `Узнал опыт: <b>${esc(e.name)}</b>` + (r && r.p ? ` <span class="dsc">· уверенность ${Math.round(Math.min(1, r.p) * 100)}%</span>` : '');
    $('#recogMiss').textContent = '';
    $('#recogFix').querySelector('summary').textContent = 'Не тот опыт? Выберите верный — я запомню';
    const opts = m.slice(0, 6); if (!opts.some(x => x.id === id)) opts.unshift({id});
    $('#typeChips').innerHTML = opts.map(x => `<button type="button" class="chip" data-x="${x.id}" aria-current="${x.id === id}">${esc(tname('x:' + x.id))}</button>`).join('') + '<button type="button" class="chip" data-all="1">Все опыты…</button>';
    $('#recogFix').open = !r || r.p < 0.45;
    pushRecent(text);
  } else $('#recog').hidden = true;
  if (!quiet) status('');
}
function drawExpText(text){
  const m = matchExp(text);
  if (!m[0].score){
    curExp = {e:null, text};
    $('#recog').hidden = false; $('#recogMain').innerHTML = '<b>Не узнал опыт.</b>';
    $('#recogMiss').textContent = 'Выберите его из списка — я запомню, как вы его назвали.';
    $('#recogFix').querySelector('summary').textContent = 'Какой это опыт?';
    $('#typeChips').innerHTML = EXPS.map(x => `<button type="button" class="chip" data-x="${x.id}">${esc(x.name)}</button>`).join('');
    $('#recogFix').open = true; return;
  }
  showExp(m[0].id, text, true);
}
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function buildQuiz(e){
  const others = shuffle(EXPS.filter(x => x.id !== e.id)), uniq = (key, n) => { const out = [], seen = new Set([e[key]]); for (const x of others){ if (!seen.has(x[key])){ seen.add(x[key]); out.push(x[key]); } if (out.length === n) break; } return out; };
  const qs = [['Кто провёл этот опыт?', 'au'], ['Что получили в этом опыте?', 'res'], ['Когда его провели?', 'year']].map(([q, key]) => ({q, right:e[key], opts:shuffle([e[key], ...uniq(key, 2)])}));
  let done = 0, ok = 0;
  $('#quiz').innerHTML = qs.map((x, i) => `<div class="qq" data-q="${i}"><p>${esc(x.q)}</p>${x.opts.map(o => `<button type="button" class="qopt">${esc(o)}</button>`).join('')}</div>`).join('') + '<div class="qscore" id="qscore" aria-live="polite"></div>';
  $('#quiz').onclick = ev => {
    const b = ev.target.closest('.qopt'); if (!b || b.disabled) return;
    const box = b.closest('.qq'), x = qs[+box.dataset.q], good = b.textContent === x.right;
    for (const o of box.querySelectorAll('.qopt')){ o.disabled = true; if (o.textContent === x.right) o.classList.add('ok'); }
    if (!good) b.classList.add('bad');
    done++; if (good) ok++;
    if (done === qs.length) $('#qscore').textContent = ok === qs.length ? 'Все три ответа верные!' : `Верно: ${ok} из ${qs.length}. Перечитайте карточку «Об опыте».`;
  };
}
function go(text){
  text = String(text || '').trim();
  if (!text){ status(mode === 'exp' ? 'Напишите название или описание опыта.' : 'Вставьте условие задачи.', true); $('#prob').focus(); return; }
  const r = route(text, mode); let note = '';
  if (r.mode !== mode){ note = r.mode === 'exp' ? 'Похоже, это опыт — переключил на «Опыт».' : 'Похоже, это задача — переключил на «Задача».'; setMode(r.mode); }
  exIdx = -1;
  if (mode === 'exp') drawExpText(text); else { markEx(); drawText(text, null, true); }
  status(note);
}
$('#drawBtn').onclick = () => go($('#prob').value);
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
const EX = [ // [раздел, название, условие]
 ['Кинематика', 'Бросок под углом', 'Камень бросили с поверхности земли со скоростью 20 м/с под углом 45° к горизонту. Найдите максимальную высоту подъёма камня. Сопротивлением воздуха пренебречь.'],
 ['Кинематика', 'Бросок горизонтально', 'Мяч бросили горизонтально с балкона высотой 15 м со скоростью 8 м/с. На каком расстоянии от дома мяч упадёт на землю?'],
 ['Кинематика', 'Уравнение движения', 'Координата тела меняется по закону x = 10 + 4t − t² (все величины в СИ). Через сколько секунд тело остановится?'],
 ['Динамика', 'Наклонная плоскость', 'Брусок массой 2 кг начинает соскальзывать с наклонной плоскости с углом наклона 30°. Коэффициент трения бруска о плоскость 0,2. Найдите ускорение бруска.'],
 ['Динамика', 'Тянут за верёвку', 'Ящик массой 10 кг тянут по полу за верёвку с силой 50 Н, направленной под углом 30° к горизонту. Коэффициент трения 0,2. Найдите ускорение ящика.'],
 ['Динамика', 'Брусок на столе', 'Брусок массой 3 кг лежит на гладком горизонтальном столе и связан нерастяжимой нитью, перекинутой через неподвижный блок, с грузом массой 1 кг. Найдите силу натяжения нити.'],
 ['Динамика', 'Грузы через блок', 'Через неподвижный блок перекинута нить, к концам которой подвешены грузы массами 3 кг и 5 кг. Найдите ускорение грузов.'],
 ['Динамика', 'Вес в лифте', 'В лифте, который разгоняется вверх с ускорением 2 м/с², стоит человек массой 60 кг. Чему равен вес человека?'],
 ['Динамика', 'Закон Гука', 'К пружине жёсткостью 250 Н/м подвесили груз массой 500 г. На сколько сантиметров растянется пружина?'],
 ['Импульс', 'Импульс при отскоке', 'Мяч массой 400 г падает на пол со скоростью 6 м/с и отскакивает вертикально вверх с такой же по модулю скоростью. Найдите модуль изменения импульса мяча.'],
 ['Импульс', 'Импульс системы', 'Два шара массами 2 кг и 3 кг движутся во взаимно перпендикулярных направлениях со скоростями 3 м/с и 2 м/с. Найдите модуль импульса системы шаров.'],
 ['Импульс', 'Импульс силы', 'Мяч массой 0,5 кг после удара, длившегося 0,02 с, приобрёл скорость 10 м/с. Найдите среднюю силу удара.'],
 ['Импульс', 'Отдача пушки', 'Из пушки массой 800 кг вылетает снаряд массой 10 кг со скоростью 400 м/с под углом 60° к горизонту. С какой скоростью откатится пушка?'],
 ['Импульс', 'Пуля в бруске', 'Пуля массой 10 г, летящая горизонтально со скоростью 500 м/с, попадает в брусок массой 2 кг, лежащий на гладком столе, и застревает в нём. Какое количество теплоты выделится?'],
 ['Импульс', 'Баллистический маятник', 'Пуля массой 10 г, летящая горизонтально со скоростью 500 м/с, попадает в ящик с песком массой 2,49 кг, подвешенный на длинной нити, и застревает в нём. На какую высоту поднимется ящик?'],
 ['Энергия и колебания', 'Энергия и высота', 'Камень массой 200 г брошен вертикально вверх со скоростью 12 м/с. На какую высоту он поднимется, если на преодоление сопротивления воздуха ушло 20 % начальной энергии?'],
 ['Энергия и колебания', 'Маятник', 'Математический маятник длиной 2,5 м совершает малые колебания. Найдите период колебаний. Ответ округлите до десятых.'],
 ['Энергия и колебания', 'Пружина', 'Груз массой 400 г колеблется на пружине жёсткостью 160 Н/м. Найдите частоту колебаний.'],
 ['Энергия и колебания', 'Уравнение колебаний', 'Координата груза на пружине меняется по закону x = 0,1 sin(2πt/T), период T = 0,8 с. Через какое минимальное время кинетическая энергия груза впервые станет равной нулю?'],
 ['Энергия и колебания', 'Во сколько раз', 'Длину нити математического маятника увеличили в 4 раза. Во сколько раз увеличился период его колебаний?'],
 ['Электричество и оптика', 'Протон в поле', 'Протон влетает в однородное магнитное поле с индукцией 0,1 Тл перпендикулярно линиям индукции со скоростью 10⁶ м/с. Найдите радиус окружности, по которой он движется.'],
 ['Электричество и оптика', 'Закон Кулона', 'Два точечных заряда 4 нКл и −6 нКл находятся в вакууме на расстоянии 3 см друг от друга. С какой силой они взаимодействуют?'],
 ['Электричество и оптика', 'Сила Ампера', 'Прямой проводник длиной 40 см, по которому течёт ток 5 А, находится в однородном магнитном поле с индукцией 0,1 Тл. Угол между проводником и линиями индукции 30°. Найдите силу Ампера.'],
 ['Электричество и оптика', 'Цепь с вольтметром', 'Источник с ЭДС 12 В и внутренним сопротивлением 1 Ом подключён к двум последовательно соединённым резисторам 2 Ом и 3 Ом. Что покажет вольтметр, подключённый к резистору 3 Ом?'],
 ['Электричество и оптика', 'Мощность тока', 'Электрический чайник мощностью 2 кВт включён в сеть напряжением 220 В. Найдите силу тока в нагревательном элементе.'],
 ['Электричество и оптика', 'Линза', 'Предмет высотой 3 см находится на расстоянии 30 см от собирающей линзы с фокусным расстоянием 20 см. Найдите высоту изображения.'],
];
const EX0 = Math.max(0, EX.findIndex(e => e[1] === 'Импульс при отскоке'));
let exIdx = EX0, recent = A(lsGet('chertezhnik-recent-v2', [])).filter(x => typeof x === 'string').slice(0, 6);
function markEx(){ for (const b of $('#examples').querySelectorAll('.chip')) b.setAttribute('aria-current', b.dataset.x ? !!(curExp && curExp.e && curExp.e.id === b.dataset.x && !curExp.text) : +b.dataset.i === exIdx); }
function renderExamples(){
  $('#examples').innerHTML = mode === 'exp'
    ? SEC.map((n, i) => `<div class="sec-h">${esc(n)}</div><div class="chips">${EXPS.filter(e => e.sec === i).map(e => `<button type="button" class="chip" data-x="${e.id}">${esc(e.name)}</button>`).join('')}</div>`).join('')
    : `<div class="chips-h">Примеры — хотя бы по одному на каждый тип, который я знаю</div>` + [...new Set(EX.map(e => e[0]))].map(sec => `<div class="sec-h">${esc(sec)}</div><div class="chips">${EX.map((e, i) => e[0] === sec ? `<button type="button" class="chip" data-i="${i}">${esc(e[1])}</button>` : '').join('')}</div>`).join('');
  markEx();
}
$('#examples').onclick = e => {
  const b = e.target.closest('.chip'); if (!b) return;
  if (b.dataset.x){ const x = EXPS.find(q => q.id === b.dataset.x); $('#prob').value = x.name; showExp(x.id, null); markEx(); return; }
  exIdx = +b.dataset.i; $('#prob').value = EX[exIdx][2]; markEx(); drawText(EX[exIdx][2]);
};
function renderRecent(){ const r = recent.filter(x => !EX.some(e => e[2] === x)); $('#recentWrap').hidden = !r.length; $('#recent').innerHTML = r.map(x => `<button type="button" class="chip" data-t="${esc(x)}">${esc(x.slice(0, 34))}…</button>`).join(''); }
function pushRecent(text){ if (EX.some(e => e[2] === text)) return; recent = [text, ...recent.filter(x => x !== text)].slice(0, 6); lsSet('chertezhnik-recent-v2', recent); renderRecent(); }
$('#recent').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; $('#prob').value = b.dataset.t; go(b.dataset.t); };

train(mem.ex); renderMem(); renderRecent();
window.chertezhnik = {drawText, showExp, setMode, go, setScene, engine:E};
renderExamples();

/* ---------- [тренажёр] связь с «Тренажёром формул» ----------
   window.CH_FORMULAS (links.js) — формулы из базы тренажёра к каждому типу задач (ключ — id типа)
   и к опытам (ключ — x:id опыта), уже отрисованные.
   Ссылка ../index.html#f74 открывает формулу в справочнике, #train-f13-f17 запускает тест на сборку из них. */
function renderFormulas(key){
  const box = $('#fcard'), d = (window.CH_FORMULAS || {})[key];
  if (!box) return;
  if (!d || !d.items.length){ box.hidden = true; return; }
  box.hidden = false;
  $('#fh').textContent = String(key).startsWith('x:') ? 'Формулы к этому опыту' : 'Формулы к этой задаче';
  $('#flist').innerHTML = d.items.map(x => `<li><a href="../index.html#${esc(x.id)}"><span class="fn-name">${esc(x.name)}</span>${x.html}</a></li>`).join('');
  $('#ftrain').href = '../index.html#train-' + d.items.map(x => x.id).join('-');
  $('#ftrain').textContent = `Потренировать эти формулы (${d.items.length}) →`;
}
/* открыть по ссылке: chertezhnik/#incline — первый пример задачи этого типа, chertezhnik/#x-young — опыт */
let exByType = null;
function exampleFor(typeId){
  if (!exByType){ exByType = {}; EX.forEach((e, i) => { try { const id = analyze(e[2]).T.id; if (!(id in exByType)) exByType[id] = i; } catch {} }); }
  return exByType[typeId] ?? EX0;
}
function openFromHash(){
  const h = decodeURIComponent(location.hash.slice(1)), e = h.startsWith('x-') && EXPS.find(x => x.id === h.slice(2));
  if (e){ $('#prob').value = e.name; showExp(e.id, null); return; }
  if (mode !== 'task') setMode('task');
  exIdx = h ? exampleFor(h) : EX0; $('#prob').value = EX[exIdx][2]; drawText(EX[exIdx][2]); markEx();
}
window.addEventListener('hashchange', openFromHash);
openFromHash();
})();
