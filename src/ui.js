import { DAYS, PL, ST, MODE, SRC, BUDGET, TODO, LINKS, RATE, m } from './data.js';
import { makeScene } from './scene.js';
import SPR from '../sprites.json';
import GEO from '../geo.json';

const $ = (s, r = document) => r.querySelector(s), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const I = {
  bus: '<rect x="4" y="4" width="16" height="13" rx="3"/><path d="M4 11h16M8 17v2.5M16 17v2.5M7.5 14h.01M16.500 14h.01"/>', cab: '<path d="M4 16v-3l2-5h12l2 5v3zM9.500 8V5.500h5V8M4 13h16M7 16v2.500M17 16v2.500"/>',
  walk: '<circle cx="13" cy="4.500" r="1.800"/><path d="M12.500 8.500 10 14l3 2.500 1 5M10 14l-2.500 6.500M12.500 8.500 8.500 10 7.500 13M12.500 8.500l2.500 3 3 .8"/>', fly: '<path d="M10.500 13 3.500 11l1.500-1.500 7 .5 5-5c1.300-1.300 3-1.500 3.500-1s.3 2.200-1 3.500l-5 5 .5 7-1.500 1.500-2-7-3 3v2.500L7 21l-1.200-2.800L3 17l1.500-1.500H7z"/>',
  rail: '<path d="M4 15c0-6 5-10 12-10 3 0 4 2 4 5v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM12 5.500V11h8M7 20.500h10"/>', metro: '<rect x="5" y="3.500" width="14" height="14" rx="4"/><path d="M5 11h14M8.500 14.300h.01M15.500 14.300h.01M8 17.500 6 21M16 17.500l2 3.500"/>',
  ok: '<path d="m5 12.500 4.500 4.500L19 7"/>', eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', wide: '<rect x="2.500" y="7" width="19" height="11" rx="2.500"/><path d="M8 3.500a9 9 0 0 1 8 0M16 3.500V1M16 3.500h-2.500"/>', out: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
}; I.snow = '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500"/>';
const ic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const img = (k, a = '') => `<img src="${SPR[k]}" alt="${a}" draggable="false">`;
const ft = (t, tz) => { t = Math.round(t - (tz === 'cn' ? 60 : 0)); if (t >= 1440) t -= t === 1440 ? 0 : 1440; return String(t / 60 | 0).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0') };
const dur = n => { n = Math.round(n); return n < 60 ? n + ' 分' : (n / 60 | 0) + ' 小时' + (n % 60 ? ' ' + n % 60 + ' 分' : '') };
const won = n => '₩' + n.toLocaleString('en-US'), yuan = n => '¥' + Math.round(n).toLocaleString('en-US');
const costS = c => !c ? '' : (c.krw ? (c.est ? '约 ' : '') + won(c.krw) : yuan(c.cny)) + '/' + c.per;
const sp = s => /^[A-Za-z0-9]/.test(s) ? ' ' + s : s;
const icOf = id => PL[id]?.ic || 'bus';
const nm = id => PL[id] ? (PL[id].sn || PL[id].n) : ST[id][0];

// ───── 保存在本机
const KEY = 'jeju-2027-v1', def = { done: {}, todo: {}, marks: [], notes: {}, food: 750, bag: true, whole: false, show: {} };
let db = { ...def }; try { db = { ...def, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { toast('浏览器不让保存，关掉页面会丢失标记') } };
let tt; const toast = s => { let e = $('#toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.append(e) } e.textContent = s; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2400) };

document.querySelector('#logo').src = document.querySelector('#loadimg').src = SPR.orange;
const map = $('#map'), S = makeScene(map, $('#gl'), GEO), ink = $('#ink'), gx = ink.getContext('2d'), LB = $('#labels'), PN = $('#pins');
const st = { day: 0, leg: -1, clock: 720, play: false, tour: false, speed: 1, hidden: new Set(), stops: false, tab: 'trip', follow: false, view: 0, add: false, top: false };
const D = () => DAYS[st.day - 1], coarse = matchMedia('(pointer:coarse)').matches, phone = () => coarse && Math.min(innerWidth, innerHeight) <= 600;
const im = () => st.im, mob = () => !st.im && innerWidth <= 900, small = () => st.im || innerWidth <= 900; // im 是手机横屏铺满，mob 是竖屏
const SHOW = { hotel: '酒店', spot: '景点', stop: '上下车站', pass: '经停站', tag: '路上用时', time: '时间', cost: '花费', mark: '我的标记', hud: '当前时刻', views: '区域按钮', line: '时间轴', legend: '图例', zoom: '放大缩小按钮' };
const show = k => db.show[k] ?? !(st.im && (k === 'legend' || k === 'zoom'));
const applyShow = () => { map.classList.toggle('no-time', !show('time')); map.classList.toggle('no-cost', !show('cost')); for (const k of ['mark', 'hud', 'views', 'line', 'legend', 'zoom']) document.body.classList.toggle('h-' + k, !show(k)) };
const sm = t => { const [a, b] = t.split(':').map(Number); return a * 60 + b };

// ───── 地图标注
let L = []; // {el,p,type,pr,drop,...}
const mkLb = (cls, html, p, o) => { const e = document.createElement('button'); e.type = 'button'; e.className = 'lb'; e.innerHTML = `<div class="${cls}"${o.c ? ` style="--c:${o.c}"` : ''}>${html}</div>`; e.addEventListener('pointerdown', x => x.stopPropagation()); const kd = o.type === 'place' ? (/ ho/.test(cls) ? 'hotel' : 'spot') : o.id === 'halla' ? 'spot' : o.type === 'pass' && !st.day ? '' : o.type; if (kd && !show(kd)) return { legs: [] }; if (o.go) e.onclick = o.go; else e.tabIndex = -1; LB.append(e); const q = { el: e, p, cx: 0, cy: 0, tx: 0, ty: 0, fresh: true, ...o }; L.push(q); return q };
const line = (t, tz, s) => `<span class="tv"><span class="num" style="display:inline">${ft(t, tz)}</span> ${s}</span>`;
function nodes(d) {
  const N = new Map(), get = id => { if (!N.has(id)) N.set(id, { id, ev: [], legs: [] }); return N.get(id) };
  d.legs.forEach((l, i) => {
    if (l.k === 'move') { if (l.dl) { const n = get(l.a); n.ev.push([l.t0, l.tz, l.dl]); n.legs.push(i); n.mode ??= l.mode } if (l.al) { const n = get(l.b); n.ev.push([l.t1, l.tz1 || l.tz, l.al]); n.legs.push(i); n.mode ??= l.mode } for (const q of l.stops || []) { const n = get(q.id + '@' + i); n.pass = [q, l]; n.legs.push(i) } }
    else { const n = get(l.p); n.legs.push(i); if (l.al) n.ev.push([l.t0, l.tz, l.al]); if (l.dl) n.ev.push([l.t1, l.tz, l.dl]) }
  }); return [...N.values()];
}
function buildLabels() {
  LB.innerHTML = ''; L = [];
  if (st.day) {
    const d = D(), vis = l => !st.hidden.has(l.mode);
    for (const n of nodes(d)) {
      if (n.pass) { const [q, l] = n.pass; if (vis(l)) mkLb('ps', `<span class="num">${ft(q.t)}</span> ${ST[q.id][0]}`, S.vec(S.posOf(q.id), .05), { type: 'pass', pr: 5, drop: 1, c: MODE[l.mode].c, legs: n.legs, id: q.id, go: () => stopSheet(q.id, l, q.t) }); continue }
      if (!n.ev.length) continue; const P = PL[n.id], ev = n.ev.map(e => line(...e)).join('');
      if (P) { const ho = P.hotel; const pr = d.hotel === n.id ? `<span class="y">¥${d.price} / 间</span>` : ''; mkLb('pc' + (ho ? ' ho' : ''), img(P.ic) + `<div><b>${P.sn || P.n}</b>${ev}${pr}</div>`, S.vec(P.p, .05), { type: 'place', pr: ho ? 1 : 2, c: ho ? '#e0620a' : '#3a3033', legs: n.legs, id: n.id, go: () => placeSheet(n.id) }) }
      else mkLb('sp', ic(n.mode === 'walk' || n.mode === 'cab' ? 'bus' : n.mode) + `<div><div>${ST[n.id][0]}</div>${n.ev.map(e => `<div class="tv"><span class="num">${ft(e[0], e[1])}</span> ${e[2]}</div>`).join('')}</div>`, S.vec(S.posOf(n.id), .05), { type: 'stop', pr: 3, drop: small() ? 1 : 0, c: MODE[n.mode === 'cab' || n.mode === 'walk' ? 'bus' : n.mode].c, legs: n.legs, id: n.id, go: () => stopSheet(n.id) });
    }
    for (const id of d.extra || []) mkLb('pc op', img(PL[id].ic) + `<div><b>${PL[id].n}</b><span>备选，看体力</span></div>`, S.vec(PL[id].p, .05), { type: 'place', pr: 4, drop: 1, c: '#8a7f7a', legs: [], id, go: () => placeSheet(id) });
    const pk = l => l.mode + l.path.replace(/^-/, ''), tags = {}; d.legs.forEach((l, i) => { if (l.k !== 'move' || !vis(l)) return; if (tags[pk(l)]) { tags[pk(l)].legs.push(i); return } const r = S.route(l), walk = l.mode === 'walk', rt = d.legs.some((m, j) => j > i && m.k === 'move' && pk(m) === pk(l) && m.t1 - m.t0 === l.t1 - l.t0); tags[pk(l)] = mkLb('tg', ic(l.mode) + `<span>${rt ? '单程' + (walk ? '' : ' ') : ''}${l.no ? l.no + ' 路，' : ''}${walk ? '走 ' : ''}${dur(l.t1 - l.t0)}${l.cost && !walk ? `<span class="co">，${costS(l.cost)}</span>` : ''}</span>`, S.at(r, l.path[0] === '-' ? .35 : .5), { type: 'tag', pr: 6, drop: 1, c: MODE[l.mode].c, legs: [i], id: 't' + i, go: () => goLeg(i) }) });
  } else {
    const by = {}; DAYS.forEach((d, k) => { const seen = new Set(); for (const n of nodes(d)) { const P = PL[n.id]; if (!P || !n.ev.length || seen.has(n.id) || (P.main && n.id !== 'nkg') || (P.hotel && d.hotel !== n.id)) continue; seen.add(n.id); const e = P.hotel ? n.ev.find(e => /入住|到酒店/.test(e[2])) : n.ev[0]; (by[n.id] ??= []).push([d, e, k + 1]) } });
    for (const id in by) { const P = PL[id]; mkLb('pc' + (P.hotel ? ' ho' : ''), img(P.ic) + `<div><b>${P.sn || P.n}</b>${by[id].map(([d, e]) => `<span><span class="tv" style="display:inline">${d.d} 日 <span class="num" style="display:inline">${ft(e[0], e[1])}</span> ${e[2]}</span>${P.hotel ? ` <span class="y" style="display:inline">¥${d.price}</span>` : ''}</span>`).join('')}</div>`, S.vec(P.p, .05), { type: 'place', pr: P.hotel ? 1 : 2, c: P.hotel ? '#e0620a' : '#3a3033', legs: [], id, go: () => placeSheet(id) }) }
    if (st.stops) DAYS.forEach((d, k) => { for (const n of nodes(d)) { const id = n.pass ? n.pass[0].id : n.id; if (PL[id]) continue; const c = MODE[n.pass ? n.pass[1].mode : n.mode === 'snow' ? 'snow' : 'bus'].c, t = n.pass ? n.pass[0].t : n.ev[0]?.[0]; if (t == null) continue; mkLb('ps', `${d.d} 日 <span class="num">${ft(t)}</span> ${ST[id][0]}`, S.vec(S.posOf(id), .05), { type: 'pass', pr: 5, drop: 1, c, legs: [], id, go: () => setDay(k + 1) }) } });
    else for (const [day, i, s] of [[2, 3, '201 路'], [3, 2, '201 路'], [4, 2, '1100-1 路'], [4, 10, '202 路'], [4, 14, '202 路']]) { const l = DAYS[day - 1].legs[i]; mkLb('tg', ic(l.mode) + `<span>${s}，${dur(l.t1 - l.t0)}</span>`, S.at(S.route(l), l.mode === 'snow' ? .72 : .5), { type: 'tag', pr: 6, drop: 1, c: MODE[l.mode].c, legs: [], id: 'o' + day + i, go: () => setDay(day, i) }) }
  }
  mkLb('geo', '汉拿山<small>1,947 米</small>', S.vec([-1.7, 2], .1), { type: 'tag', pr: 7, drop: 1, c: '#fff', legs: [], id: 'halla' });
  for (const q of L) { q.w = q.el.offsetWidth; q.h = q.el.offsetHeight } S_dirty = true; markHot();
}
let S_dirty = true, lastSolve = 0, lastKey = '', rtPts = [];
const rectIn = e => { const r = e.getBoundingClientRect(); if (st.rot) return [r.top, innerWidth - r.right, r.height, r.width]; const b = map.getBoundingClientRect(); return [r.left - b.left, r.top - b.top, r.width, r.height] };
function reserve() { const R = []; for (const s of ['#hud', '#views', '#legend', '#tools', '#sheet', '#acts', ...(st.im ? ['#days', '#line', ...(st.dr ? ['#side'] : [])] : [])]) { const e = $(s); if (e.hidden || !e.offsetWidth) continue; const r = rectIn(e); R.push([r[0] - 4, r[1] - 4, r[2] + 8, r[3] + 8]) } return R }
const ov = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
function solve() {
  const [W, H] = S.size, R = reserve(), placed = [], A = [];
  for (const q of L) { const [x, y, z] = S.project(q.p); q.x = x; q.y = y; q.on = z < 1 && x > -4 && y > -4 && x < W + 4 && y < H + 4; if (q.on && q.type !== 'tag') A.push(q) }
  const pts = []; for (const p of rtPts) { const [x, y] = S.project(p); if (x > 0 && y > 0 && x < W && y < H) pts.push([x, y]) }
  if (st.day && !st.play && S.actor()) { const [x, y] = S.project(S.actor()); placed.push([x - 24, y - 40, 48, 46]) }
  const ord = L.filter(q => q.on).sort((a, b) => (b.hot | 0) - (a.hot | 0) || a.pr - b.pr);
  for (const q of ord) {
    let best = 1e12, B = null; const { w, h } = q, big = q.type === 'place' || q.type === 'stop', rad = q.type === 'tag' ? [0, 16, 34] : big ? (small() && q.type === 'stop' && !q.hot ? [16, 34, 58] : [16, 34, 58, 90, 130, 175]) : [9, 22, 42, 66];
    for (const r of rad) for (let k = 0; k < (r ? 16 : 1); k++) {
      const a = k / 16 * 6.2832 - Math.PI / 2, ux = Math.cos(a), uy = Math.sin(a), s = r ? Math.min(Math.abs(ux) > .02 ? (w / 2) / Math.abs(ux) : 1e9, Math.abs(uy) > .02 ? (h / 2) / Math.abs(uy) : 1e9) + r : 0;
      const cx = ux * s, cy = uy * s, bx = [q.x + cx - w / 2 - 3, q.y + cy - h / 2 - 3, w + 6, h + 6];
      let hit = 0; for (const o of placed) hit += ov(bx, o); for (const o of R) hit += ov(bx, o) * 1.5; const out = Math.max(0, 4 - bx[0]) + Math.max(0, bx[0] + bx[2] - W + 4) + Math.max(0, 10 - bx[1]) + Math.max(0, bx[1] + bx[3] - H + 4); hit += out * 90;
      let c = hit * 7 + r * 9 + (uy > .3 ? 22 : 0); if (c > best) continue;
      for (const o of A) if (o !== q && o.x > bx[0] - 3 && o.x < bx[0] + bx[2] + 3 && o.y > bx[1] - 3 && o.y < bx[1] + bx[3] + 3) c += 260;
      if (q.type !== 'tag') for (const p of pts) if (p[0] > bx[0] && p[0] < bx[0] + bx[2] && p[1] > bx[1] && p[1] < bx[1] + bx[3]) c += 13;
      if (!q.fresh && Math.abs(cx - q.tx) + Math.abs(cy - q.ty) < 3) c -= 90;
      if (c < best) { best = c; B = [cx, cy, bx, hit] }
    }
    q.show = !(q.drop && B[3] > 24) || q.hot && q.type !== 'tag'; if (q.show) { placed.push(B[2]); q.tx = B[0]; q.ty = B[1]; if (q.fresh) { q.cx = q.tx; q.cy = q.ty; q.fresh = false } }
  }
}
S.onFrame = (dt, dist) => {
  const now = performance.now(), s = S.state(), key = [s.c.x, s.c.z, s.D, s.az, s.pol].map(v => v.toFixed(2)).join();
  if (S_dirty || (key !== lastKey && now - lastSolve > 130)) { solve(); lastSolve = now; lastKey = key; S_dirty = false }
  const [W, H] = S.size, k = 1 - Math.exp(-dt * 11), r = Math.min(devicePixelRatio, 2); if (ink.width !== Math.round(W * r) || ink.height !== Math.round(H * r)) { ink.width = Math.round(W * r); ink.height = Math.round(H * r) } gx.setTransform(r, 0, 0, r, 0, 0); gx.clearRect(0, 0, W, H);
  const ac = st.play && S.actor(), [ax, ay] = ac ? S.project(ac) : [-999, -999];
  for (const q of L) {
    const [x, y] = S.project(q.p); q.el.classList.toggle('thru', Math.abs(x + q.cx - ax) < q.w / 2 + 18 && Math.abs(y + q.cy - ay + 16) < q.h / 2 + 18); q.cx += (q.tx - q.cx) * k; q.cy += (q.ty - q.cy) * k; const on = q.on && q.show; q.el.classList.toggle('off', !on); if (!on) { if (q.on && q.type !== 'tag') dot(x, y, 3.5, q.c); continue }
    q.el.style.transform = `translate(${(x + q.cx - q.w / 2).toFixed(1)}px,${(y + q.cy - q.h / 2).toFixed(1)}px)`;
    if (q.type !== 'tag') { const ex = x + clamp(-q.cx, -1e4, 1e4), t = Math.min(1, Math.min(Math.abs(q.cx) > .1 ? (q.w / 2 - 8) / Math.abs(q.cx) : 9, Math.abs(q.cy) > .1 ? (q.h / 2 - 8) / Math.abs(q.cy) : 9)); gx.lineCap = 'round'; gx.beginPath(); gx.moveTo(x, y); gx.lineTo(x + q.cx * (1 - t), y + q.cy * (1 - t)); gx.strokeStyle = '#fffdf5'; gx.lineWidth = q.hot ? 6 : 4.5; gx.stroke(); gx.strokeStyle = q.hot ? '#c08a00' : q.c; gx.lineWidth = 2; gx.stroke(); dot(x, y, q.type === 'pass' ? 3.5 : 5.5, q.c) }
  }
  for (const p of pins) { const [x, y, z] = S.project(p.v); p.el.style.transform = `translate(${x - 4}px,${y - 41}px)`; p.el.style.display = z < 1 ? '' : 'none' }
  const nd = $('#tools .cp i'); if (nd) nd.style.transform = `rotate(${s.az.toFixed(3)}rad)`;
  tick(dt);
};
const dot = (x, y, r, c) => { gx.beginPath(); gx.arc(x, y, r + 2, 0, 7); gx.fillStyle = '#fffdf5'; gx.fill(); gx.beginPath(); gx.arc(x, y, r, 0, 7); gx.fillStyle = c; gx.fill() };
S.onResize = () => { S_dirty = true; clearTimeout(S.rz); S.rz = setTimeout(() => { for (const q of L) { q.w = q.el.offsetWidth; q.h = q.el.offsetHeight } S_dirty = true; if (!st.touched) home(0) }, 120) };
S.onUser = () => { st.touched = true; if (st.follow) { st.follow = false; drawTools() } };

// ───── 镜头
const drw = () => st.im && st.dr ? $('#side').offsetWidth : 0;
const pad = () => im() ? [78, 74 + drw(), show('line') ? 76 : 26, 46] : mob() ? [84, 50, 74, 40] : [120, 118, 84, 100];
const ang = () => ({ az: 0, pol: st.top ? .03 : .84 });
const ptsOf = l => { if (l.k === 'stay') return [S.vec(S.posOf(l.p))]; const r = S.route(l), o = []; for (let i = 0; i <= 14; i++) o.push(S.at(r, i / 14)); return o };
function home(ms = 1100) {
  st.touched = false; let P = []; S.setFollow(null);
  if (!st.day) P = [[-37, 9], [38, -9], [0, 15.5], [-30, 14], [-5, -17], [36, -4], ...(small() ? [] : [[-42, -18]])].map(p => S.vec(p)); else { const z = st.view > 0 && D().zooms[st.view - 1]; if (z) P = z[1].map(k => S.vec(S.posOf(k))); else for (const l of D().legs) if (l.k === 'move') P.push(...ptsOf(l)) }
  S.flyTo(S.fit(P, { ...ang(), pad: st.day ? pad() : im() ? [54, 56 + drw(), show('line') ? 62 : 16, 26] : mob() ? [60, 26, 60, 26] : [96, 92, 66, 30], min: 4.2 }), ms);
}

// ───── 选择日期、行程段、钟点
function setDay(n, leg = -1, keep) {
  st.day = n; st.leg = -1; st.view = keep ? -1 : 0; if (!keep) { st.play = false; st.tour = false } closeSheet(); map.dataset.day = n;
  $('#days').innerHTML = [['总览', '12–16 日'], ...DAYS.map(d => [d.short, `${d.d} 日 ${d.wk}`])].map(([a, b], i) => `<button aria-pressed="${i === n}" data-i="${i}"><span>${a}</span><small>${b}</small></button>`).join('');
  $('#days').querySelectorAll('button').forEach(b => b.onclick = () => setDay(+b.dataset.i)); if (small()) { const q = $('#days'), c = q.children[n]; q.scrollLeft = c.offsetLeft - (q.clientWidth - c.offsetWidth) / 2 }
  S.showMain(!n || n === 1 || n === 5); routes(); drawViews(); drawLegend(); drawTools(); buildLabels(); if (st.tab !== 'trip' && !keep) { } drawPanel(); drawLine();
  if (n) { if (leg >= 0) goLeg(leg); else { setClock(D().legs[0].k === 'stay' && D().legs[0].quiet ? D().legs[0].t1 : D().legs[0].t0); if (!keep) home() } } else { S.setActor(null, S.vec([0, 0]), 0); S.setHour(720, 456, 1065); drawHud(); home() }
}
function routes() { const legs = st.day ? D().legs : DAYS.flatMap(d => d.legs); S.setRoutes(legs, st.hidden, st.day ? 1 : .82); rtPts = []; const seen = new Set(); for (const l of legs) if (l.k === 'move' && !seen.has(l.path)) { seen.add(l.path); const r = S.route(l), n = Math.ceil(clamp(r.len, 3, 40)); for (let i = 0; i <= n; i++) rtPts.push(S.at(r, i / n)) } }
const legAt = t => { const G = D().legs; let k = 0; for (let i = 0; i < G.length; i++) if (G[i].t0 <= t + .001) k = i; return k };
const knots = new WeakMap(); const prog = (l, t) => { let K = knots.get(l); if (!K) { const r = S.route(l); K = [[l.t0, 0], ...(l.stops || []).map(q => [q.t, S.fracNear(r, S.posOf(q.id))]), [l.t1, 1]]; knots.set(l, K) } for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const [a, x] = K[i - 1], [b, y] = K[i]; return x + (y - x) * clamp((t - a) / (b - a), 0, 1) } return 1 };
let now = {};
function setClock(t) {
  const G = D().legs; t = clamp(t, G[0].t0, G[G.length - 1].t1); st.clock = t; const i = legAt(t), l = G[i], [r, s] = D().sun; S.setHour(t, sm(r), sm(s));
  if (l.k === 'move') { const R = S.route(l), f = prog(l, t), p = S.at(R, f), a = S.at(R, Math.min(1, f + .004)), b = S.at(R, Math.max(0, f - .004)), dir = Math.atan2(-(a.z - b.z), a.x - b.x); const wait = t > l.t1 && G[i + 1]; const pos = p.clone(); if (l.mode === 'fly') pos.y += .1; S.setActor(wait ? 'walk' : l.mode, pos, wait || l.mode === 'walk' ? walkDir(dir, l) : dir, !wait && f < 1); now = { p, l, i, wait } }
  else { const p = S.vec(S.posOf(l.p), .04); S.setActor('walk', p, -Math.PI / 2 + .25, false); now = { p, l, i } }
  if (i !== st.leg) { st.leg = i; markHot(); S.highlight(l.k === 'move' ? l : null); markPanel() } drawHud(); cursor();
}
const walkDir = d => d; // 橘子脸朝前进方向
function markHot() { for (const q of L) { q.hot = st.day > 0 && q.legs.includes(st.leg) && q.type !== 'pass'; q.el.classList.toggle('hot', !!q.hot) } S_dirty = true }
function goLeg(i, ms = 1000) { st.play = false; st.tour = false; closeSheet(); const l = D().legs[i]; setClock(l.k === 'move' ? l.t0 : Math.min(l.t0 + 1, l.t1)); st.view = -1; drawViews(); drawPlay(); st.touched = true; S.setFollow(null); S.flyTo(S.fit(ptsOf(l), { ...ang(), pad: l.k === 'stay' ? [60, 60 + drw(), 60, 60] : pad(), min: l.k === 'stay' ? 9 : l.mode === 'walk' ? 5 : 8 }), ms); markPanel(true) }

// ───── 播放
function tick(dt) {
  if (!st.play || !st.day) return; const G = D().legs, l = G[st.leg], end = G[G.length - 1].t1; const wait = st.clock >= l.t1, L2 = wait ? (G[st.leg + 1]?.t0 ?? end) - l.t1 : l.t1 - l.t0;
  const sec = wait ? .7 : l.k === 'move' ? clamp(2.4 + L2 / 18, 2.8, 7.5) : clamp(1 + L2 / 80, 1.2, 2.6); let t = st.clock + Math.max(L2, .5) / sec * dt * st.speed;
  const cross = !wait && t > l.t1 ? l.t1 : t; setClock(Math.min(cross, end) + (wait ? 0 : 0)); if (!wait && t > l.t1) { const n = G[st.leg + 1]; if (n && n.t0 <= l.t1) setClock(n.t0 + .01) }
  if (st.follow) { const q = now.l; S.setFollow({ pos: now.p, D: (q.tz === 'cn' || q.tz1 === 'cn') && q.mode !== 'fly' ? 24 : q.k === 'stay' ? 13 : q.mode === 'walk' ? 8 : clamp(S.route(q).len * .95, 11, 40) }) }
  if (st.clock >= end - .02) { if (st.tour && st.day < 5) { setDay(st.day + 1, -1, true); st.play = true; drawPlay() } else { st.play = false; st.tour = false; st.view = 0; drawViews(); drawPlay(); home() } }
}
function play(v = !st.play) { if (!st.day) { setDay(1, -1, true); st.tour = true; v = true } if (v && st.clock >= D().legs.at(-1).t1 - .1) setClock(D().legs[0].t0); st.play = v; st.follow = v; if (v) { st.view = -1; drawViews() } if (!v) S.setFollow(null); closeSheet(); drawPlay(); drawTools() }

// ───── 浮层
function drawHud() {
  const e = $('#hud'); if (!st.day) { e.innerHTML = `<div><div class="clk">5 天 4 晚</div><small>顺时针绕岛一圈</small></div>`; return }
  const { l, wait, i } = now, n = D().legs[i + 1], t = st.clock, tz = l.k === 'move' && l.mode === 'fly' ? (t < l.t1 ? l.tz || 'kr' : l.tz1) : l.tz; let s;
  if (wait) s = `等${n.no ? ' ' + n.no + ' 路' : '车'}，<span class="nb">${ft(n.t0, n.tz)} 出发</span>`; else if (l.k === 'stay') s = l.title; else { const nx = [...(l.stops || []).map(q => [q.t, ST[q.id][0]]), [l.t1, nm(l.b)]].find(q => q[0] > t) || [l.t1, nm(l.b)]; s = l.no ? `${l.no} 路，下一站${sp(nx[1])} <span class="nb">${ft(nx[0])}</span>` : `${MODE[l.mode].n}去${sp(nx[1])}，<span class="nb">${ft(nx[0], l.tz1 || l.tz)} 到</span>` }
  e.innerHTML = `<div><div class="clk num">${ft(t, tz)}</div><small>${tz === 'cn' ? '中国时间' : '韩国时间'}</small></div><p>${s}</p>`;
}
function drawViews() { const e = $('#views'); e.innerHTML = st.day ? ['全天路线', ...D().zooms.map(z => z[0])].map((n, i) => `<button class="btn s" aria-pressed="${i === st.view}">${n}</button>`).join('') : ''; [...e.children].forEach((b, i) => b.onclick = () => { st.view = i; st.play = false; drawPlay(); drawViews(); home() }) }
const sty = { cab: 'd', fly: 'd', rail: 'd', walk: 'o' }, modes = () => Object.keys(MODE).filter(k => (st.day ? D().legs : DAYS.flatMap(d => d.legs)).some(l => l.mode === k));
function flip(k) { st.hidden.has(k) ? st.hidden.delete(k) : st.hidden.add(k); redo() }
function redo() { routes(); if (st.day) { const l = D().legs[st.leg]; S.highlight(l?.k === 'move' && !st.hidden.has(l.mode) ? l : null) } drawLegend(); buildLabels() }
function drawLegend() {
  const ms = modes();
  $('#legend').innerHTML = ms.map(k => `<button data-k="${k}" aria-pressed="${!st.hidden.has(k)}" title="点一下隐藏或显示"><i class="${sty[k] || ''}" style="--c:${MODE[k].c}"></i>${MODE[k].n}</button>`).join('') + (st.day ? '' : `<button data-k="stops" aria-pressed="${st.stops}">${ic('bus')}公交站时刻</button>`);
  $('#legend').querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.k; if (k === 'stops') { st.stops = !st.stops; redo() } else flip(k) });
}
function drawTools() {
  $('#tools').innerHTML = (st.play && !st.follow ? '<button class="btn s" data-a="follow">跟着走</button>' : '') + `<button class="btn p" data-a="add">${st.add ? '取消标记' : '加标记'}</button><div class="g"><button class="zm" data-a="in" aria-label="放大">＋</button><button class="zm" data-a="out" aria-label="缩小">－</button><button data-a="north" class="cp" aria-label="转回北面朝上"><i></i></button><button class="rot" data-a="l" aria-label="向左转">↺</button><button class="rot" data-a="r" aria-label="向右转">↻</button><button class="t" data-a="top">${st.top ? '立体' : '俯视'}</button><button class="t" data-a="home">复位</button></div>`;
  $('#tools').querySelectorAll('button').forEach(b => b.onclick = () => { const a = b.dataset.a, s = S.state(); if (a === 'add') return addMode(!st.add); if (a === 'home') { st.view = 0; drawViews(); return home() } if (a === 'follow') { st.follow = true; return drawTools() } st.touched = true; if (a === 'top') { st.top = !st.top; s.pol = st.top ? .03 : .84; drawTools() } if (a === 'in') s.D = Math.max(3, s.D * .62); if (a === 'out') s.D = Math.min(160, s.D * 1.55); if (a === 'l') s.az -= .5; if (a === 'r') s.az += .5; if (a === 'north') s.az = 0; S.setFollow(null); S.flyTo(s, 420) });
}
for (const s of ['#hud', '#views', '#bl', '#tools', '#sheet', '#banner']) for (const t of ['pointerdown', 'wheel']) $(s).addEventListener(t, e => e.stopPropagation(), { passive: true });

function closeSheet() { const e = $('#sheet'); e.classList.remove('opt'); if (!e.hidden) { e.hidden = true; S_dirty = true } }
function sheet(html) { const e = $('#sheet'); e.classList.remove('opt'); if (st.dr) drawer(false); e.innerHTML = `<button class="x" aria-label="关闭">×</button>` + html; e.hidden = false; e.scrollTop = 0; $('.x', e).onclick = closeSheet; S_dirty = true; return e }
const naver = q => 'https://map.naver.com/p/search/' + encodeURIComponent(q);
function placeSheet(id) {
  const P = PL[id], rows = []; DAYS.forEach((d, k) => nodes(d).filter(n => n.id === id).forEach(n => n.ev.forEach(e => rows.push(`<b class="num">${d.d} 日 ${ft(e[0], e[1])}</b><span>${e[2]}${P.hotel && d.hotel === id && /入住|到酒店/.test(e[2]) ? `，¥${d.price} / 间` : ''}</span>`))));
  const e = sheet(`<div class="hd">${img(P.ic)}<div><h3>${P.n}</h3>${P.ko ? `<div class="ko" lang="ko">${P.ko}</div>` : ''}</div></div>${P.d ? `<p class="d">${P.d}</p>` : ''}<div class="ts">${rows.join('')}</div>${P.ko ? `<div class="ac"><button class="btn s p" data-a="drv">给司机看</button><button class="btn s" data-a="near">放大看</button><a class="btn s" target="_blank" rel="noopener" href="${naver(P.ko)}">Naver 地图</a></div>` : ''}`);
  if (P.ko) { $('[data-a=drv]', e).onclick = () => driver(P); $('[data-a=near]', e).onclick = () => { st.touched = true; S.setFollow(null); S.flyTo(S.fit([S.vec(P.p)], { ...ang(), min: 7 })) } }
}
function stopSheet(id, l, t) {
  l ??= st.day && D().legs.find(l => l.no && (l.a === id || l.b === id)); const [n, ko] = ST[id], ev = t ? `<b class="num">${ft(t)}</b><span>${l.no} 路经过</span>` : nodes(D()).find(q => q.id === id).ev.map(e => `<b class="num">${ft(e[0], e[1])}</b><span>${e[2]}</span>`).join('');
  const nx = l && l.a === id && l.next ? `<h3>没赶上？后面几班</h3><div class="ts">${l.next.map(([a, b]) => `<b class="num">${a}</b><span>${b} 到${nm(l.b)}</span>`).join('')}</div>` : '';
  const e = sheet(`<div class="hd"><div><h3>${n}</h3><div class="ko" lang="ko">${ko}</div></div></div><div class="ts">${ev}</div>${nx}<div class="ac"><button class="btn s p" data-a="drv">给司机看</button><a class="btn s" target="_blank" rel="noopener" href="${naver(ko)}">Naver 地图</a></div>`); $('[data-a=drv]', e).onclick = () => driver({ n, ko });
}
const dlg = $('#dlg'); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close() });
const open = h => { dlg.innerHTML = h; dlg.querySelectorAll('[data-x]').forEach(b => b.onclick = () => dlg.close()); if (!dlg.open) dlg.showModal() };
const driver = P => open(`<div class="drv"><p lang="ko">여기로 가 주세요</p><div class="k" lang="ko">${P.ko}</div><p>请送我们到${sp(P.n)}</p><p style="margin-top:20px"><button class="btn p" data-x>关闭</button></p></div>`);

// ───── 侧栏
function drawTabs() { $('#tabs').innerHTML = [['trip', '行程'], ['money', '花费'], ['mark', '标记'], ['todo', '准备']].map(([k, n]) => `<button role="tab" aria-selected="${k === st.tab}" data-k="${k}">${n}</button>`).join(''); $('#tabs').querySelectorAll('button').forEach(b => b.onclick = () => { st.tab = b.dataset.k; drawPanel(); $('#panel').scrollTop = 0 }) }
function drawPanel() { drawTabs(); const x = document.createElement('button'); x.className = 'xx'; x.textContent = '×'; x.setAttribute('aria-label', '收起'); x.onclick = () => drawer(false); $('#tabs').append(x); ({ trip, money, mark, todo })[st.tab]() }
const panel = $('#panel');
function budget() { const k = db.whole ? 3 : 1, a = BUDGET.map(b => ({ ...b, v: db.whole ? b.all : b.pp })); if (!db.bag) { a[0].v = 904 * k; a[0].s = '只带 7 kg 手提' } a[4].v = db.food * k; return a }
function trip() {
  if (!st.day) {
    panel.innerHTML = `<h2>五天四晚，绕岛一圈</h2><p class="meta">点一天看当天的路线和时刻。</p>${DAYS.map((d, i) => `<button class="dayc" data-i="${i + 1}">${img(['plane', 'cape', 'falls', 'snow', 'orange'][i])}<b>${d.title}</b><span class="pr">${d.price ? '住宿 ¥' + d.price : ''}</span><small>${d.d} 日 ${d.wk}，${['南京南、济州机场、莲洞', '城山日出峰、涉地可支', '偶来市场、正房瀑布、天地渊瀑布', '1100 高地、山茶花、挟才、涯月', '济州机场、南京、合肥'][i]}</small></button>`).join('')}<button class="sum"><small>每人大约（含托运行李）</small><b>¥2,575–2,875</b><small>机票和酒店都还没订，是 12 月 26 日的参考价</small></button><div class="memo g">钟点分四种来源：公交时刻表、按站距推算、秋儿方案原文、我排的建议时间。每一步后面都有标注。</div>`;
    panel.querySelectorAll('.dayc').forEach(b => b.onclick = () => setDay(+b.dataset.i)); $('.sum', panel).onclick = () => { st.tab = 'money'; drawPanel() }; return;
  }
  const d = D(), k = st.day; panel.innerHTML = `<h2>${d.title}</h2><p class="meta">1 月 ${d.d} 日 ${d.wk}，日出 ${d.sun[0]}，日落 ${d.sun[1]}</p><div class="memo">${d.note}</div><ol class="legs">${d.legs.map((l, i) => {
    const mv = l.k === 'move', id = k + '-' + i, nt = db.notes[id], c = mv ? costS(l.cost) : l.ticket ? won(l.ticket) + '/人' : l.hotel ? '¥' + d.price : '';
    const more = [...(l.stops || []).map(q => `<span><b class="num">${ft(q.t)}</b> ${ST[q.id][0]}</span>`)].join('') + (l.next ? `<span>下一班 <b class="num">${l.next[0][0]}</b>，${l.next[0][1]} 到</span>` : '');
    return `<li class="lg ${mv ? 'mv' : 'st'} ${l.mode === 'walk' ? 'wk' : ''} ${db.done[id] ? 'ok' : ''}" data-i="${i}"${mv ? ` style="--c:${MODE[l.mode].c}"` : ''}><div class="tm num">${ft(l.t0, l.tz)}${mv ? `<small>到 ${ft(l.t1, l.tz1 || l.tz)}</small>` : ''}</div><div class="rail"><span class="dot">${mv ? ic(l.mode) : img(icOf(l.p))}</span></div><div class="tx"><button><b>${mv ? l.t : l.title}<span class="sr ${l.src}" title="${SRC[l.src].t}">${SRC[l.src].n}</span></b>${l.d ? `<p>${l.d}</p>` : ''}</button></div><div class="rt"><button class="ck" aria-label="打卡" aria-pressed="${!!db.done[id]}">${ic('ok')}</button><span class="y">${c}</span></div><div class="mo">${more}<button class="nt">${nt ? '改备注' : '写备注'}</button>${nt ? `<span style="background:#fff6c9;white-space:pre-wrap">${esc(nt)}</span>` : ''}</div></li>`
  }).join('')}</ol>`;
  panel.querySelectorAll('.lg').forEach(li => { const i = +li.dataset.i, id = k + '-' + i; $('.tx button', li).onclick = () => goLeg(i); $('.ck', li).onclick = () => { db.done[id] ? delete db.done[id] : db.done[id] = 1; save(); li.classList.toggle('ok', !!db.done[id]); $('.ck', li).setAttribute('aria-pressed', !!db.done[id]) }; $('.nt', li).onclick = () => { const m = $('.mo', li); if ($('textarea', m)) return; const t = document.createElement('textarea'); t.value = db.notes[id] || ''; t.placeholder = '比如：谁负责买票、想吃哪家'; t.onchange = () => { const v = t.value.trim(); v ? db.notes[id] = v : delete db.notes[id]; save(); trip() }; m.append(t); t.focus() } }); markPanel();
}
function markPanel(scroll) { if (st.tab !== 'trip' || !st.day) return; panel.querySelectorAll('.lg').forEach(li => { const on = +li.dataset.i === st.leg; li.classList.toggle('on', on); if (on && !mob() && (scroll || st.play)) { const a = li.offsetTop, b = a + li.offsetHeight; if (a < panel.scrollTop + 10 || b > panel.scrollTop + panel.clientHeight - 60) panel.scrollTo({ top: a - 90, behavior: 'smooth' }) } }) }
function money() {
  const B = budget(), tot = B.reduce((a, b) => a + b.v, 0); let isl = 0, tk = 0; DAYS.forEach(d => d.legs.forEach(l => { if (l.cost?.krw) isl += l.cost.per === '车' ? l.cost.krw / 3 : l.cost.krw; tk += l.ticket || 0 }));
  panel.innerHTML = `<h2>要花多少钱</h2><div class="seg"><button aria-pressed="${!db.whole}">每人</button><button aria-pressed="${db.whole}">三人合计</button></div><div class="big num">${yuan(tot)}</div><p class="meta">按下面的选择算出来的，秋儿的估价区间是${db.whole ? '三人 ¥7,724–8,624' : '每人 ¥2,575–2,875'}。</p><div class="bar">${B.map(b => `<i style="--c:${b.c};flex:${b.v}" title="${b.k} ${yuan(b.v)}"></i>`).join('')}</div>${B.map(b => `<div class="ro" style="--c:${b.c}"><i></i><b>${b.k}</b><span class="y num">${yuan(b.v)}</span><small>${b.s}</small></div>`).join('')}
  <label class="rg">吃喝和门票：每人 <span class="num" id="fv">¥${db.food}</span><input type="range" min="600" max="900" step="10" value="${db.food}"></label><button class="btn s" id="bag" style="margin-top:12px">${db.bag ? '改成不托运，每人省 ¥108' : '改回含 20 kg 托运'}</button>
  <h3 class="sec">四晚住哪里</h3>${DAYS.slice(0, 4).map(d => `<button class="hs" data-p="${d.hotel}">${img(PL[d.hotel].ic)}<b>${PL[d.hotel].n}</b><span class="y num">¥${d.price}</span><small>1 月 ${d.d} 日，三人一间</small></button>`).join('')}
  <h3 class="sec">逐段车费和门票</h3>${DAYS.map(d => { const r = d.legs.filter(l => l.cost && l.mode !== 'fly' || l.ticket); return r.length ? `<p style="font-weight:800;margin-top:10px">${d.d} 日</p>` + r.map(l => `<div class="ro" style="--c:${l.ticket ? '#e5a50a' : MODE[l.mode].c};padding:5px 0"><i></i><span>${l.ticket ? PL[l.p].n + '门票' : l.t}</span><span class="num" style="font-weight:800">${l.ticket ? won(l.ticket) + '/人' : costS(l.cost)}</span></div>`).join('') : '' }).join('')}
  <div class="memo">岛内交通逐段加起来，每人约 ${won(Math.round(isl / 100) * 100)}，折 ${yuan(isl / RATE)}，比原估的 ¥100 多一点，因为多了涉地可支和山茶花之丘的来回打车。门票每人 ${won(tk)}，折 ${yuan(tk / RATE)}，已经含在吃喝门票里。行李配送没算进去。</div><p class="src">汇率按 ¥1 ≈ ₩${RATE}。住宿四晚共 ¥2,144，每人 ¥714.67，表里取整。带“约”的打车费按里程估，以计价器为准。</p>`;
  const sg = panel.querySelectorAll('.seg button'); sg[0].onclick = () => { db.whole = false; save(); money() }; sg[1].onclick = () => { db.whole = true; save(); money() }; $('#bag').onclick = () => { db.bag = !db.bag; save(); money() };
  const r = $('input[type=range]', panel); r.oninput = () => { db.food = +r.value; $('#fv').textContent = '¥' + db.food; const B = budget(); $('.big', panel).textContent = yuan(B.reduce((a, b) => a + b.v, 0)); [...$('.bar', panel).children].forEach((e, i) => e.style.flex = B[i].v); panel.querySelectorAll('.ro .y')[4].textContent = yuan(B[4].v) }; r.onchange = save; panel.querySelectorAll('.hs').forEach(b => b.onclick = () => placeSheet(b.dataset.p));
}
function todo() {
  const n = TODO.filter((_, i) => db.todo[i]).length; panel.innerHTML = `<h2>出发前要办的事</h2><p class="meta">办完 ${n} 件，还剩 ${TODO.length - n} 件。</p>${TODO.map((t, i) => `<button class="td" aria-pressed="${!!db.todo[i]}"><span class="ck">${ic('ok')}</span><b>${t[0]}</b><em>${t[2]}</em><small>${t[1]}</small></button>`).join('')}<p class="src">资料来源：秋儿 12 月 26 日的方案和 GPX；${LINKS.map(([a, b]) => `<a href="${b}" target="_blank" rel="noopener">${a}</a>`).join('、')}。日出日落按景点坐标计算。地形为 Mapzen 高程数据，海岸线为 GSHHG，道路为 © OpenStreetMap 贡献者。山的高度放大了约 4 倍，中国大陆那座小岛只是示意。</p>`;
  panel.querySelectorAll('.td').forEach((b, i) => b.onclick = () => { db.todo[i] ? delete db.todo[i] : db.todo[i] = 1; save(); const s = panel.scrollTop; todo(); panel.scrollTop = s });
}

// ───── 我的标记
const EM = ['📍', '🍜', '☕', '📷', '🛍️', '🏪', '🚻', '⚠️', '❤️', '⭐']; let pins = [];
function drawPins() {
  PN.innerHTML = ''; pins = db.marks.map(k => { const e = document.createElement('button'); e.type = 'button'; e.className = 'pin'; e.setAttribute('aria-label', '标记 ' + k.n); e.innerHTML = `<i><span>${esc(k.e)}</span></i>${k.n ? `<em>${esc(k.n)}</em>` : ''}`; PN.append(e); const q = { el: e, k, v: S.vec([k.x, k.z], .03) }; let s = null, mvd = false;
    e.onpointerdown = v => { v.stopPropagation(); s = [v.clientX, v.clientY]; mvd = false; e.setPointerCapture(v.pointerId) }; e.onpointermove = v => { if (!s) return; if (!mvd && Math.hypot(v.clientX - s[0], v.clientY - s[1]) < 6) return; mvd = true; e.classList.add('drag'); const p = S.pick(...S.loc(v)); if (p) { k.x = p[0]; k.z = p[1]; q.v = S.vec(p, .03) } };
    e.onpointerup = () => { if (s) { s = null; e.classList.remove('drag'); if (mvd) { save(); toast('标记已移动') } else editMark(k) } }; e.onpointercancel = () => { s = null }; e.onclick = v => { if (v.detail === 0) editMark(k) }; return q });
}
function addMode(v) { st.add = v; map.classList.toggle('adding', v); const b = $('#banner'); b.hidden = !v; b.innerHTML = '点地图上的位置放标记<button>取消</button>'; $('button', b).onclick = () => addMode(false); drawTools() }
function tapAt(x, y) { if (!st.add) { if (!$('#sheet').hidden) return closeSheet(), true; if (st.dr) return drawer(false), true; return } const p = S.pick(x, y); if (!p) return; addMode(false); editMark({ id: Date.now().toString(36), x: p[0], z: p[1], e: '📍', n: '', t: '', d: st.day }, true); return true }
let dn = null, bt; map.addEventListener('pointerdown', e => dn = [e.clientX, e.clientY]);
map.addEventListener('pointerup', e => { if (!dn || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 6) return; dn = null; if (!e.button) tapAt(...S.loc(e)) });
S.onTap = (x, y) => { if (tapAt(x, y) || !st.im) return; clearTimeout(bt); bt = setTimeout(() => { bare(!document.body.classList.contains('bare')) }, 330) }; S.onDouble = () => clearTimeout(bt);
function bare(v) { if (document.body.classList.contains('bare') === v) return; document.body.classList.toggle('bare', v); if (v) toast('按钮收起来了，再点一下地图就回来'); S_dirty = true }
S.onTilt = p => { const t = p < .3; if (t !== st.top) { st.top = t; drawTools() } };

// ───── 显示哪些信息
function options() {
  const chip = (k, n, on, i = '') => `<button class="chp" data-k="${k}" aria-pressed="${on}">${i}${n}</button>`, G = (t, h) => `<h4>${t}</h4><div class="chs">${h}</div>`;
  const draw = () => {
    const e = $('#sheet'), y = e.scrollTop; sheet(`<h3>显示哪些信息</h3><div class="chs two"><button class="btn s p" data-q="all">全部显示</button><button class="btn s" data-q="bare">只看路线</button></div>`
      + G('地点', ['hotel', 'spot', 'mark'].map(k => chip(k, SHOW[k], show(k))).join('') + (st.day ? ['stop', 'pass'].map(k => chip(k, SHOW[k], show(k))).join('') : chip('stops', '公交站时刻', st.stops)))
      + G('文字', ['time', 'cost', 'tag'].map(k => chip(k, SHOW[k], show(k))).join(''))
      + G('路线', modes().map(k => chip('m:' + k, MODE[k].n, !st.hidden.has(k), `<i class="${sty[k] || ''}" style="--c:${MODE[k].c}"></i>`)).join(''))
      + G('界面', ['hud', 'line', 'views', 'legend', 'zoom'].map(k => chip(k, SHOW[k], show(k))).join(''))
      + (coarse ? `<h4>手势</h4><dl class="ges"><dt>单指拖</dt><dd>移动地图</dd><dt>双指捏合</dt><dd>放大、缩小</dd><dt>双指拧</dt><dd>旋转方向</dd><dt>双指一起上下推</dt><dd>改变倾斜</dd><dt>双击</dt><dd>放大，按住别松再上下滑可单手缩放</dd><dt>双指轻点</dt><dd>缩小</dd>${st.im ? '<dt>点一下空地</dt><dd>收起、叫回按钮</dd>' : ''}</dl>` : ''));
    e.classList.add('opt'); e.scrollTop = y;
    e.querySelectorAll('.chp').forEach(b => b.onclick = () => { const k = b.dataset.k; if (k === 'stops') st.stops = !st.stops; else if (k.startsWith('m:')) { const m = k.slice(2); st.hidden.has(m) ? st.hidden.delete(m) : st.hidden.add(m) } else { db.show[k] = !show(k); save() } done() });
    e.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const all = b.dataset.q === 'all'; for (const k in SHOW) db.show[k] = all; if (all) st.stops = true; else { st.stops = false; db.show.line = db.show.zoom = false } st.hidden.clear(); save(); done() });
  }, done = () => { applyShow(); redo(); drawLine(); draw() };
  draw();
}
function drawActs() {
  const f = st.full || !!document.fullscreenElement, b = (a, i, n) => `<button class="btn s" data-a="${a}">${ic(i)}<span>${n}</span></button>`;
  $('#acts').innerHTML = (st.im ? b('side', 'list', '行程') + b('board', 'clock', '时刻表') : '') + b('show', 'eye', '显示') + (st.im ? (!f && !document.documentElement.requestFullscreen && !document.documentElement.webkitRequestFullscreen ? '' : b('full', f ? 'out' : 'full', f ? '退出' : '全屏')) : phone() ? b('full', 'wide', '横屏全屏') : b('full', f ? 'out' : 'full', f ? '退出全屏' : '全屏'));
  $('#acts').querySelectorAll('button').forEach(b => b.onclick = () => ({ side: () => drawer(!st.dr), board: () => $('#board').click(), show: () => $('#sheet').hidden || !$('#sheet').classList.contains('opt') ? options() : closeSheet(), full: () => full(!f) })[b.dataset.a]());
}
function drawer(v) { st.dr = v; document.body.classList.toggle('dr', v); S_dirty = true; if (!st.touched) home(500) }

// ───── 横屏、全屏
async function full(v) {
  const de = document.documentElement; st.busy = true; if (phone()) st.full = v;
  try { if (v) await (de.requestFullscreen ? de.requestFullscreen({ navigationUI: 'hide' }) : de.webkitRequestFullscreen?.()); else if (document.fullscreenElement) await document.exitFullscreen(); else document.webkitExitFullscreen?.() } catch { }
  if (phone()) try { if (v) await screen.orientation.lock('landscape'); else screen.orientation.unlock() } catch { }
  st.busy = false; layout(); if (v && phone()) toast(st.rot ? '把手机向左横过来看' : '点一下空地可以收起按钮');
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !st.busy) st.full = false; layout() });
function layout(first) {
  const W = innerWidth, H = innerHeight, ph = phone(), was = st.im + '' + st.rot + mobC; if (!ph) st.full = false;
  st.rot = !!(ph && st.full && W < H); st.im = !!(ph && (st.full || W > H)); S.rot = st.rot; mobC = !st.im && W <= 900;
  const c = document.body.classList; c.toggle('im', st.im); c.toggle('rot', st.rot); c.toggle('mb', mobC); if (!st.im) { c.remove('bare', 'dr'); st.dr = false } else scrollTo(0, 0);
  document.body.style.setProperty('--w', (st.rot ? H : W) + 'px'); document.body.style.setProperty('--h', (st.rot ? W : H) + 'px');
  drawActs(); if (first) return applyShow(); if (was !== st.im + '' + st.rot + mobC) { closeSheet(); applyShow(); st.touched = false; drawTools(); buildLabels(); requestAnimationFrame(() => { home(0); const q = $('#days'), k = q.children[st.day]; if (k) q.scrollLeft = k.offsetLeft - (q.clientWidth - k.offsetWidth) / 2 }) }
}
let mobC = false;
function editMark(k, isNew) {
  let e = k.e; open(`<form class="fm" method="dialog"><h2>${isNew ? '新标记' : '改标记'}</h2><div class="em">${EM.map(x => `<button type="button" aria-pressed="${x === e}">${x}</button>`).join('')}</div><label>名字<input name="n" maxlength="24" value="${esc(k.n)}" placeholder="比如：想吃的黑猪肉店"></label><label>备注<textarea name="t" rows="3" placeholder="营业时间、价格、谁推荐的">${esc(k.t)}</textarea></label><label>哪天去<select name="d"><option value="0">还没定</option>${DAYS.map((d, i) => `<option value="${i + 1}"${k.d === i + 1 ? ' selected' : ''}>1 月 ${d.d} 日，${d.short}</option>`).join('')}</select></label><div class="rowb"><button class="btn p" value="ok">保存</button><button class="btn" type="button" data-x>取消</button>${isNew ? '' : '<button class="btn" type="button" id="del">删除</button>'}</div></form>`);
  const f = $('form', dlg); dlg.querySelectorAll('.em button').forEach(b => b.onclick = () => { e = b.textContent; dlg.querySelectorAll('.em button').forEach(q => q.setAttribute('aria-pressed', q === b)) });
  f.onsubmit = () => { Object.assign(k, { e, n: f.n.value.trim(), t: f.t.value.trim(), d: +f.d.value }); if (isNew) db.marks.push(k); fin('标记已保存') }; const del = $('#del'); if (del) del.onclick = () => { db.marks = db.marks.filter(q => q !== k); dlg.close(); fin('标记已删除') }; f.n.focus();
  const fin = s => { save(); drawPins(); toast(s); st.tab === 'mark' ? mark() : 0 };
}
const ll = k => [33.38 - k.z / 110.917, 126.55 + k.x / 92.96];
const dl = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) };
function mark() {
  panel.innerHTML = `<h2>我们的标记</h2><p class="meta">想吃的店、想拍的角度，都可以钉到地图上。标记能拖动，保存在这台设备的浏览器里。</p><div class="rowb"><button class="btn p" id="mA">加标记</button></div>${db.marks.length ? db.marks.map((k, i) => `<div class="mk"><span>${esc(k.e)}</span><button data-i="${i}"><b>${esc(k.n || '没起名')}</b><small>${k.d ? `1 月 ${DAYS[k.d - 1].d} 日` : '还没定哪天'}${k.t ? '，' + esc(k.t) : ''}</small></button><button class="btn s" data-e="${i}">改</button></div>`).join('') : `<div class="emp">${img('harubang')}<p>还没有标记。点“加标记”，再点地图上的位置。</p></div>`}
  <h3 class="sec">分给同行的人</h3><p class="meta">导出备份发给对方，对方在这里导入，就能看到一样的标记、备注和打卡。GPX 给支持导入的地图 App 用。</p><div class="rowb"><button class="btn s" id="mO">导出备份</button><button class="btn s" id="mI">导入备份</button><button class="btn s" id="mG">导出 GPX</button></div><input type="file" accept=".json,application/json" hidden id="mF">`;
  $('#mA').onclick = () => { if (st.dr) drawer(false); addMode(true); if (mob()) map.scrollIntoView({ block: 'start', behavior: 'smooth' }) }; panel.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const k = db.marks[b.dataset.i]; st.touched = true; S.setFollow(null); S.flyTo(S.fit([S.vec([k.x, k.z])], { ...ang(), min: 9 })) }); panel.querySelectorAll('[data-e]').forEach(b => b.onclick = () => editMark(db.marks[b.dataset.e]));
  $('#mO').onclick = () => dl('济州岛标记备份.json', JSON.stringify(db, null, 1), 'application/json');
  $('#mG').onclick = () => { if (!db.marks.length) return toast('还没有标记可以导出'); dl('济州岛我们的标记.gpx', `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="jeju-map" xmlns="http://www.topografix.com/GPX/1/1">\n${db.marks.map(k => { const [a, b] = ll(k); return `<wpt lat="${a.toFixed(6)}" lon="${b.toFixed(6)}"><name>${esc(k.n || k.e)}</name><desc>${esc(k.t)}</desc></wpt>` }).join('\n')}\n</gpx>`, 'application/gpx+xml') };
  $('#mI').onclick = () => $('#mF').click(); $('#mF').onchange = async e => { try { const o = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(o.marks)) throw 0; const ok = k => k && isFinite(k.x) && isFinite(k.z), has = new Set(db.marks.map(k => k.id)); db.marks.push(...o.marks.filter(k => ok(k) && !has.has(k.id)).map(k => ({ id: String(k.id), x: +k.x, z: +k.z, e: String(k.e || '📍').slice(0, 4), n: String(k.n || ''), t: String(k.t || ''), d: clamp(k.d | 0, 0, 5) }))); for (const q of ['done', 'todo', 'notes']) db[q] = { ...(o[q] || {}), ...db[q] }; save(); drawPins(); mark(); toast('已导入') } catch { toast('这个文件不是标记备份，没有导入') } };
}

// ───── 底部时间轴
let seg = [];
function drawLine() {
  const e = $('#line'); if (!st.day) {
    e.innerHTML = `<div class="pl"><button class="go" aria-label="播放五天行程"></button><span class="sp2">看全程</span></div><div class="dd">${DAYS.map((d, i) => `<button data-i="${i + 1}"><b>${d.d} 日 ${d.short}</b><span class="ch">${[['plane', 'shilla'], ['bus', 'peak', 'cape', 'coop'], ['market', 'falls', 'kenny'], ['snow', 'camellia', 'beach', 'cafe'], ['plane', 'orange']][i].map(k => img(k)).join('')}</span></button>`).join('')}</div>`; $('.dd', e).querySelectorAll('button').forEach(b => b.onclick = () => setDay(+b.dataset.i)); drawPlay(); return
  }
  const G = D().legs, it = []; G.forEach((l, i) => { const n = l.t1 - l.t0, p = G[i - 1]; if (p && l.t0 - p.t1 > 0) it.push({ t0: p.t1, t1: l.t0, w: 14, gap: 1 }); it.push({ l, i, t0: l.t0, t1: l.t1, w: l.k === 'move' ? (l.mode === 'walk' ? 34 : 40 + 4.5 * Math.sqrt(n)) : l.small ? 44 : 52 + 5 * Math.sqrt(n) }) });
  e.innerHTML = `<div class="pl"><button class="go"></button><button class="sp2" title="播放速度">${st.speed} 倍速</button></div><div id="sc"><div id="tr"></div></div>`; const sc = $('#sc'), tr = $('#tr'), sum = it.reduce((a, b) => a + b.w, 0), k = Math.max(1, (sc.clientWidth - 14) / sum); let x = 6, h = '', lx = -99, tk = ''; seg = [];
  for (const q of it) { q.w *= k; q.x = x; seg.push(q); const l = q.l; h += q.gap ? `<div class="bl gp" style="width:${q.w}px"></div>` : l.k === 'move' ? `<button class="bl ${l.mode === 'walk' ? 'w' : 'm'}" data-i="${q.i}" style="width:${q.w}px;--c:${MODE[l.mode].c}" title="${l.t}" tabindex="-1">${ic(l.mode)}${q.w > 74 ? `<span>${l.no ? l.no + ' 路' : MODE[l.mode].n}</span>` : ''}</button>` : `<button class="bl s ${l.hotel ? 'h' : ''}" data-i="${q.i}" style="width:${q.w}px" title="${l.title}" tabindex="-1">${img(icOf(l.p))}${q.w > 48 + nm(l.p).length * 13 ? `<span>${nm(l.p)}</span>` : ''}</button>`; if (x - lx > 38) { tk += `<span class="tk num" style="left:${x}px${x < 20 ? ';transform:none' : ''}">${ft(q.t0, q.l ? q.l.tz : it[it.indexOf(q) - 1].l.tz)}</span>`; lx = x } x += q.w }
  const z = it.at(-1); if (x - lx > 38) tk += `<span class="tk num" style="left:${x}px;transform:translateX(-100%)">${ft(z.t1, z.l.tz1 || z.l.tz)}</span>`; tr.style.width = x + 6 + 'px'; tr.innerHTML = `<div style="width:6px;flex:none"></div>${h}${tk}<div id="cur"></div>`;
  const tx = v => { const r = tr.getBoundingClientRect(); return st.rot ? v.clientY - r.top : v.clientX - r.left }; let dr = false, mv = 0; const seek = v => { const X = tx(v), q = seg.find(q => X < q.x + q.w) || seg.at(-1); setClock(q.t0 + clamp((X - q.x) / q.w, 0, 1) * (q.t1 - q.t0)) };
  tr.onpointerdown = v => { if (v.pointerType === 'touch') return; dr = true; mv = 0; st.play = false; drawPlay(); tr.setPointerCapture(v.pointerId) }; tr.onpointermove = v => { if (dr && (mv += Math.abs(v.movementX) + .01) > 4) seek(v) }; tr.onpointerup = v => { if (!dr) return; dr = false; if (mv <= 4) { const X = tx(v), q = seg.find(q => X >= q.x && X < q.x + q.w && q.l); q ? goLeg(q.i) : seek(v) } }; tr.querySelectorAll('.bl[data-i]').forEach(b => b.onclick = v => { if (v.pointerType === 'touch' || v.detail === 0) goLeg(+b.dataset.i) });
  const cu = $('#cur'); cu.onpointerdown = v => { if (v.pointerType !== 'touch') return; v.stopPropagation(); st.play = false; drawPlay(); cu.setPointerCapture(v.pointerId); cu.onpointermove = seek }; cu.onpointerup = cu.onpointercancel = () => { cu.onpointermove = null };
  $('.sp2', e).onclick = () => { st.speed = { 1: 2, 2: .5, .5: 1 }[st.speed]; $('.sp2', e).textContent = st.speed + ' 倍速' }; drawPlay(); cursor();
}
function cursor() { const c = $('#cur'); if (!c || !st.day) return; const t = st.clock, q = seg.find(q => t < q.t1) || seg.at(-1), x = q.x + clamp((t - q.t0) / (q.t1 - q.t0), 0, 1) * q.w; c.style.left = x + 'px'; const s = $('#sc'); if (s.scrollWidth > s.clientWidth + 4 && (st.play || Math.abs(x - s.dataset.x) > 60 || !s.dataset.x)) { s.dataset.x = x; const v = x - s.scrollLeft; if (v < 60 || v > s.clientWidth - 90) s.scrollLeft = x - s.clientWidth * .35 } }
function drawPlay() { const b = $('.go'); if (!b) return; b.innerHTML = `<svg viewBox="0 0 24 24">${st.play ? '<path d="M6 4h4.500v16H6zM13.500 4H18v16h-4.500z"/>' : '<path d="M7 3.800v16.400a1 1 0 0 0 1.500.9l13-8.200a1 1 0 0 0 0-1.800l-13-8.200a1 1 0 0 0-1.500.9z"/>'}</svg>`; b.setAttribute('aria-label', st.play ? '暂停' : '播放'); b.onclick = () => play() }

// ───── 整张时刻表
$('#board').onclick = () => {
  open(`<div class="dh"><h2 tabindex="-1" autofocus style="outline:0">整张时刻表</h2><div style="display:flex;gap:8px"><button class="btn s" id="pr">打印</button><button class="btn s" data-x>关闭</button></div></div><div class="tt">${DAYS.map(d => `<section><h3>1 月 ${d.d} 日 ${d.wk}，${d.short}</h3><table>${d.legs.filter(l => !l.small && !(l.quiet && l.title === '休息')).map(l => l.k === 'move' ? `<tr><td class="num">${ft(l.t0, l.tz)}</td><td><span class="md" style="--c:${MODE[l.mode].c}">${l.no || MODE[l.mode].n}</span>${nm(l.a)}出发${l.cost ? '，' + costS(l.cost) : ''}</td></tr>${(l.stops || []).map(q => `<tr class="p"><td class="num">${ft(q.t)}</td><td>经过${ST[q.id][0]}</td></tr>`).join('')}<tr class="p"><td class="num">${ft(l.t1, l.tz1 || l.tz)}</td><td>到${sp(nm(l.b))}</td></tr>` : `<tr class="${l.hotel ? 'h' : ''}"><td class="num">${ft(l.t0, l.tz)}</td><td>${l.title}${l.hotel ? '，¥' + d.price : ''}${l.ticket ? '，' + won(l.ticket) + '/人' : ''}</td></tr>`).join('')}</table></section>`).join('')}</div><p class="src">12 日起飞前和 16 日落地后是中国时间，其余都是韩国时间，韩国快 1 小时。</p>`); $('#pr').onclick = () => print();
};
addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || dlg.open) return; if (e.key === 'Escape') { addMode(false); closeSheet() } if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); play() } if (st.day && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.target.closest('#days')) { e.preventDefault(); goLeg(clamp(st.leg + (e.key === 'ArrowRight' ? 1 : -1), 0, D().legs.length - 1)) } });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(drawLine, 200); layout() });

const boot = () => { layout(true); drawPins(); setDay(0); home(0); S.start(); requestAnimationFrame(() => requestAnimationFrame(() => $('#load').classList.add('off'))) };
Promise.race([document.fonts.ready.then(() => Promise.all([500, 800, 900].map(w => document.fonts.load(w + ' 14px "Jeju Round"', '济州 12:30')))), new Promise(r => setTimeout(r, 1500))]).then(boot, boot);
window.__app = { st, S, DAYS, setDay, goLeg, setClock, play, db, full, layout, get L() { return L } };
