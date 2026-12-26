// name, Japanese, district, lat, lon, look-at lat, lon, hour, optional height mode
export const PLACES = [
  ['Shibuya Crossing', '渋谷スクランブル交差点', 'Shibuya', 35.65934, 139.70068, 35.65975, 139.70042], ['Hachikō Square', 'ハチ公前広場', 'Shibuya', 35.65912, 139.70088, 35.65916, 139.70067], ['Center Gai', '渋谷センター街', 'Shibuya', 35.65985, 139.69990, 35.66035, 139.69880], ['Shibuya 109', 'SHIBUYA109', 'Shibuya', 35.65935, 139.69960, 35.65957, 139.69899], ['Shibuya Station', '渋谷駅', 'Shibuya', 35.65880, 139.70290, 35.65850, 139.70200], ['Shibuya Scramble Square', '渋谷スクランブルスクエア', 'Shibuya', 35.65905, 139.70300, 35.65836, 139.70200], ['Shibuya Sky', '渋谷スカイ', 'Shibuya', 35.65836, 139.70200, 35.6586, 139.7454, 'roof'], ['Harajuku', '原宿', 'Shibuya', 35.67010, 139.70285, 35.67110, 139.70240], ['Takeshita Street', '竹下通り', 'Shibuya', 35.67160, 139.70302, 35.67135, 139.70430], ['Meiji Shrine forest', '明治神宮', 'Shibuya', 35.67405, 139.70035, 35.67405, 139.69900], ['Omotesandō', '表参道', 'Shibuya', 35.66720, 139.70850, 35.66570, 139.71180],
  ['Tokyo Tower', '東京タワー', 'Minato', 35.65740, 139.74735, 35.65858, 139.74543, 'up'], ['Shiba Park', '芝公園', 'Minato', 35.65560, 139.74830, 35.65858, 139.74543, 'up'], ['Roppongi Hills', '六本木ヒルズ', 'Minato', 35.66185, 139.73060, 35.66040, 139.72925, 'up'], ['Tokyo Midtown', '東京ミッドタウン', 'Minato', 35.66450, 139.73080, 35.66600, 139.73120, 'up'], ['Azabudai Hills', '麻布台ヒルズ', 'Minato', 35.66150, 139.74180, 35.66070, 139.74020, 'up'], ['Akasaka', '赤坂', 'Minato', 35.67290, 139.73660, 35.67420, 139.73770], ['Shiodome', '汐留', 'Minato', 35.66440, 139.75960, 35.66500, 139.76250, 'up'], ['Rainbow Bridge', 'レインボーブリッジ', 'Minato', 35.64080, 139.76010, 35.63660, 139.76330, 'up'], ['Rainbow Bridge walkway', 'レインボーブリッジ遊歩道', 'Minato', 35.63660, 139.76330, 35.6405, 139.7605, 'deck'], ['Odaiba shore', 'お台場', 'Minato', 35.63090, 139.77560, 35.63660, 139.76330],
  ['Tokyo Station', '東京駅 丸の内', 'Chiyoda', 35.68140, 139.76480, 35.68128, 139.76620], ['Marunouchi', '丸の内仲通り', 'Chiyoda', 35.67960, 139.76330, 35.68110, 139.76410], ['Imperial Palace', '皇居 二重橋', 'Chiyoda', 35.67945, 139.75440, 35.68030, 139.75285], ['Ōtemachi', '大手町', 'Chiyoda', 35.68640, 139.76370, 35.68760, 139.76440, 'up'], ['Hibiya Park', '日比谷公園', 'Chiyoda', 35.67370, 139.75680, 35.67480, 139.75560], ['Akihabara', '秋葉原', 'Chiyoda', 35.69890, 139.77130, 35.70090, 139.77150], ['National Diet', '国会議事堂', 'Chiyoda', 35.67640, 139.74780, 35.67590, 139.74490],
  ['Ginza', '銀座四丁目', 'Chūō', 35.67140, 139.76550, 35.67175, 139.76500], ['Nihonbashi', '日本橋', 'Chūō', 35.68370, 139.77440, 35.68480, 139.77450], ['Tsukiji', '築地場外市場', 'Chūō', 35.66560, 139.77010, 35.66500, 139.77110], ['Harumi', '晴海', 'Chūō', 35.65560, 139.78320, 35.65440, 139.78040, 'up'], ['Tokyo waterfront', '東京港 晴海ふ頭', 'Chūō', 35.64890, 139.77330, 35.63700, 139.76330],
  ['Haneda Terminal', '羽田空港', 'Haneda', 35.58843, 139.77099, 35.5883, 139.77156], ['City 24 studios', '放送センター', 'Haneda', 35.59324, 139.76942, 35.59344, 139.76942], ['Haneda Aero Club', '羽田飛行クラブ', 'Haneda', 35.58361, 139.77300, 35.58334, 139.77333]
];

// ---------------------------------------------------------------- the map: everything worth going to, as a list and as signs
// key: title, colour, how far in you must zoom (pixels per metre) before its signs show, pictogram on a 24 x 24 grid
export const SORTS = {
  mine: ['Yours', '#7fe09c', 0, 'M12 2.5L22 11h-3v10h-5v-6h-4v6H5V11H2z'],
  pal: ['Friends', '#ff9ad5', 0, 'M12 2.5a4.2 4.2 0 1 1 0 8.4 4.2 4.2 0 0 1 0-8.4zM4 21.5c0-5 3.5-8.5 8-8.5s8 3.5 8 8.5z'],
  air: ['Airport', '#ffffff', 0, 'M12 2l1.6 1.8V9L21 13.6v2L13.6 13v5l2.4 1.8v1.6L12 20.2 8 21.4v-1.6L10.4 18v-5L3 15.6v-2L10.4 9V3.8z'],
  rail: ['Train stations', '#8fc1ff', 0, 'M6 2.5h12v13.5H6zM8 5h8v5H8zM8.2 12.4h2.2v2.2H8.2zM13.6 12.4h2.2v2.2h-2.2zM7.6 17.5h2.4L8.2 21.5H5.6zM14 17.5h2.4l2 4h-2.6z'],
  bank: ['Banks', '#7fd6c2', .16, 'M12 2.5L21 8v2H3V8zM5 11.5h2.6v6H5zM10.7 11.5h2.6v6h-2.6zM16.4 11.5H19v6h-2.6zM3 19h18v2.5H3z'],
  food: ['Restaurants', '#ff9d57', .42, 'M5 2.5h1.4V8h1.1V2.5h1.4V8H10V2.5h1.4V9c0 1.6-.9 2.5-2.2 2.9v9.6H7.2v-9.6C5.9 11.5 5 10.6 5 9zM14.2 2.5c2.9.6 4 3.6 4 7v4h-1.9v8h-2.1z'],
  cafe: ['Cafés', '#d9a878', .42, 'M4 8h12v1.6h2.2a2.9 2.9 0 0 1 0 5.9h-2.5c-.7 2.2-2.3 3.5-4.2 3.5h-3C5.9 19 4 17 4 14.3zM16 11.5v2.1h1.9a1 1 0 0 0 0-2.1zM3 20h15v1.6H3zM7 2.5h1.6v3.6H7zM11 2.5h1.6v3.6H11z'],
  bar: ['Bars', '#c9a2ff', .3, 'M3.5 3h17L13.2 12v7H17v2.2H7V19h3.8v-7zM7.8 5.2l1.6 2h5.2l1.6-2z'],
  store: ['Convenience stores', '#a8e06c', .42, 'M7.5 8V6.5a4.5 4.5 0 0 1 9 0V8H20l-1 13.5H5L4 8zM9.5 8h5V6.5a2.5 2.5 0 0 0-5 0z'],
  drug: ['Pharmacies', '#8ee6a4', .42, 'M4.9 12.1l7.2-7.2a5 5 0 0 1 7 7l-7.2 7.2a5 5 0 0 1-7-7zM8.9 10.9l4.2 4.2 4.6-4.6a2.9 2.9 0 0 0-4.2-4.2z'],
  tech: ['Electronics', '#7fc7ff', .42, 'M7 2h10v20H7zM8.8 4.5h6.4v12H8.8zM11 18.2h2v2h-2z'],
  wear: ['Clothes', '#ffb3c7', .42, 'M8.5 3c1 1.8 6 1.8 7 0l6 3.5-2.6 4.6-1.9-1V21H7V10.1l-1.9 1-2.6-4.6z'],
  fun: ['Arcades', '#ff7fb0', .2, 'M7 7h10a5 5 0 0 1 5 5v2.5a3 3 0 0 1-5.4 1.8L15.5 15h-7l-1.1 1.3A3 3 0 0 1 2 14.5V12a5 5 0 0 1 5-5zM6.7 9.2v1.7H5v1.6h1.7v1.7h1.6v-1.7H10v-1.6H8.3V9.2zM15 9.6h1.8v1.8H15zM17 12h1.8v1.8H17z'],
  hotel: ['Hotels', '#e6cf8f', .42, 'M2.5 5h2v8H11V8h7a3.5 3.5 0 0 1 3.5 3.5V19h-2v-3h-15v3h-2zM7.6 8.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'],
  care: ['Hospital', '#ff7b72', 0, 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
  law: ['Police', '#8ea6ff', 0, 'M12 2l8 3v6c0 5.2-3.4 9-8 11-4.6-2-8-5.8-8-11V5zM12 7l1.3 2.9 3.2.3-2.4 2.1.7 3.1-2.8-1.6-2.8 1.6.7-3.1-2.4-2.1 3.2-.3z'],
  bus: ['Bus stops', '#5f9bff', .14, 'M4 4h16v13H4zM6 6.5h12v5H6zM6 13.3h2.4v2H6zM15.6 13.3H18v2h-2.4zM5.5 18h3v3h-3zM15.5 18h3v3h-3z'],
  heli: ['Helipads', '#ffd23f', .1, 'M6 4h3.2v6.2h5.6V4H18v16h-3.2v-6.6H9.2V20H6z'],
  work: ['Workshops', '#ff8a3d', .08, 'M20.5 6.2l-3.6 3.6-2.7-.7-.7-2.7 3.6-3.6a5.5 5.5 0 0 0-7 7L3 16.9 7.1 21l7.1-7.1a5.5 5.5 0 0 0 6.3-7.7z'],
  home: ['Homes for sale', '#c9cccd', .16, 'M12 2.5L22 11h-3v10h-5v-6h-4v6H5V11H2z'],
  see: ['Sights', '#ffd23f', 0, 'M12 2l2.9 6.6 7.1.7-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.3l7.1-.7z'],
};
const CARP = 'M5.5 5h13l2.5 6v8h-3v-2H6v2H3v-8zM7 7l-1.3 3.5h12.6L17 7zM5 12.5h3v2H5zM16 12.5h3v2h-3z', SHOP = { bank: 7, food: 2, cafe: 3, bar: 8, store: 1, drug: 4, tech: 5, wear: 9, fun: 12, hotel: 6 }, FONT = '"Zen Kaku Gothic New",system-ui,sans-serif', path = {}, P2 = d => path[d] || (path[d] = new Path2D(d));
export const far = d => d > 950 ? (d / 1000).toFixed(1) + ' km' : Math.max(5, Math.round(d / 5) * 5) + ' m';
export const pict = (d, c) => { const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); p.setAttribute('fill-rule', 'evenodd'); s.style.background = c; s.append(p); return s; };

// every place: { k: sort, n: name, x, z, s: note }
export class Directory {
  constructor(T, o) { this.T = T; this.o = o; this.fix = null; }
  xy(p) { return p.xz || (p.xz = this.T.ll(p[3], p[4])); }
  // the ones that never change
  still() {
    if (this.fix) return this.fix; const G = this.T.game, o = this.o, W = this.T.w.meta, L = [], add = (k, n, x, z, s) => L.push({ k, n, x, z, s });
    if (!G.rail || !G.transit || !G.transit.at || !G.transit.at.length) return []; const H = G.rail.H, A = G.transit.at, AIR = { 'Haneda Terminal': ['Haneda Airport', 'Flights, car rental, food'], 'Haneda Aero Club': ['Haneda Aero Club', 'Planes and helicopters'] };
    for (const h of H) add('rail', /Haneda|Station/.test(h.name) ? h.name : h.name + ' Station', h.x + h.fx * 4, h.z + h.fz * 4);
    for (const k in SHOP) { const q = W.poi && W.poi[SHOP[k]] || []; for (let i = 0; i < q.length; i += 2) add(k, o.BRAND[SHOP[k]], q[i], q[i + 1]); }
    { const [x, z] = this.T.ll(o.HOSP[1], o.HOSP[0]); add('care', o.HOSP[2], x, z); } { const [x, z] = this.T.ll(o.STATION[1], o.STATION[0]); add('law', o.STATION[2], x, z); }
    for (const a of A) add('bus', a.n + ' bus stop', a.px, a.pz); for (const p of PLACES) if (!H.some(h => p[0] === h.name + ' Station')) { const [x, z] = this.xy(p), a = AIR[p[0]]; L.push({ k: a ? 'air' : 'see', n: a ? a[0] : p[0], x, z, s: a ? a[1] : p[2], j: p[1] }); }
    return this.fix = L;
  }
  all() {
    const G = this.T.game, o = this.o, S = G.S, L = []; for (const h of o.HOMES) L.push({ k: S.homes.includes(h.id) ? 'mine' : 'home', n: h.name, x: h.x, z: h.z, s: S.homes.includes(h.id) ? 'Your home' : `${h.kind}, $${h.price.toLocaleString('en-US')}` });
    for (const g of S.garage) { const v = G.veh.find(v => v.uid === g.uid); if (v ? v !== G.car : g.at) L.push({ k: 'mine', n: o.INFO[g.id].full, x: v ? v.pos.x : g.at[0], z: v ? v.pos.z : g.at[1], s: 'Your vehicle', d: CARP }); }
    for (const p of G.net.P.values()) L.push({ k: 'pal', n: p.nm, x: p.x, z: p.z, c: p.col, s: 'Playing now' }); for (const p of G.pads.L) if (!p.no) L.push({ k: 'heli', n: p.n, x: p.x ?? p.cx, z: p.z ?? p.cz }); for (const w of G.shops.work || []) L.push({ k: 'work', n: 'Takumi Works', x: w.x, z: w.z, s: 'Repair, paint, upgrades' });
    return L.concat(this.still());
  }
  at(e) { return e.at || (e.at = this.T.game.news.place(e.x, e.z)); }
  // sorted by distance; a search looks at names, sorts and districts
  find(q, c = this.T.game.pos) {
    q = (q || '').trim().toLowerCase(); let L = this.all(); if (q) L = L.filter(e => { const t = `${e.n} ${SORTS[e.k][0]} ${e.s || ''} ${e.j || ''} ${this.at(e)}`.toLowerCase(); return q.split(/\s+/).every(w => t.includes(w) || w.length > 3 && w.endsWith('s') && t.includes(w.slice(0, -1))); });
    for (const e of L) e.m = Math.hypot(e.x - c.x, e.z - c.z); return L.sort((a, b) => a.m - b.m);
  }
  note(e) { const a = e.k === 'see' ? e.s : e.s || this.at(e); return `${a}, ${far(e.m)}`; }
}

// ---------------------------------------------------------------- close up the map is drawn from the real outlines, so it stays sharp
export class Plan {
  constructor(T) { this.T = T; this.C = new Map(); this.B = new Map(); }
  houses(L, t) { const p = new Path2D(); for (const b of L) { const d = b[7][0][1][0][0]; let x = 0, z = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; z += d[i + 1]; i ? p.lineTo(x / 10, z / 10) : p.moveTo(x / 10, z / 10); } p.closePath(); } t.b = p; }
  roads(ix, iz, t) { const N = this.T.game.nav; if (!N || !N.ok) return; const S = new Set(), ox = ix * 250, oz = iz * 250, R = t.r = [new Map(), new Map()]; for (let i = Math.floor(ox / 60); i <= Math.floor((ox + 250) / 60); i++) for (let j = Math.floor(oz / 60); j <= Math.floor((oz + 250) / 60); j++) for (const e of N.cell.get(i * 4096 + j) || []) S.add(e); for (const e of S) { const k = N.cls(e); if (k.c === 6 || !k.w) continue; const w = Math.max(2, Math.round(k.w)), m = R[k.deck ? 1 : 0]; let p = m.get(w); if (!p) m.set(w, p = new Path2D()); N.line(e).forEach((q, i) => i ? p.lineTo(q[0] - ox, q[1] - oz) : p.moveTo(q[0] - ox, q[1] - oz)); } }
  // far: also fetch what is not loaded around the player
  tile(ix, iz, far) { const k = ix + ',' + iz; let t = this.C.get(k); if (!t) this.C.set(k, t = { b: null, r: null }); if (!t.r) this.roads(ix, iz, t); if (!t.b) { const o = this.T.w.tiles.get(k); if (o && o.o && o.o.b) this.houses(o.o.b, t); else if (far) { const a = Math.floor(ix / 4) + '_' + Math.floor(iz / 4); if (!this.B.has(a) && this.T.w.blocks.has(a)) { this.B.set(a, 1); fetch(`data/b_${a}.json`).then(r => r.json()).then(A => { const D = this.T.w.meta.rail && this.T.w.meta.rail.drop || {}; for (const q of A) { const n = q.i.join(); let u = this.C.get(n); if (!u) this.C.set(n, u = { b: null, r: null }); if (!u.b) this.houses(D[n] ? q.b.filter((_, i) => !D[n].includes(i)) : q.b, u); } far(); }).catch(() => this.B.delete(a)); } } } return t; }
  // x is set so that one unit is one metre and the origin is at (cx, cz); s: pixels per metre
  draw(x, cx, cz, x0, z0, x1, z1, s, far) {
    const L = []; for (let i = Math.floor(x0 / 250); i <= Math.floor(x1 / 250); i++) for (let j = Math.floor(z0 / 250); j <= Math.floor(z1 / 250); j++) L.push([i * 250 - cx, j * 250 - cz, this.tile(i, j, far)]); x.save(); x.lineCap = x.lineJoin = 'round';
    const each = f => { for (const [a, b, t] of L) { x.translate(a, b); f(t); x.translate(-a, -b); } }, way = (n, c, o) => { x.strokeStyle = c; each(t => { if (t.r) for (const [w, p] of t.r[n]) { x.lineWidth = Math.max(w, 1.6 / s) + o; x.stroke(p); } }); };
    way(0, '#6f7376', 3.4); way(0, '#34383b', 0); x.fillStyle = '#c3c4c0'; x.strokeStyle = '#8d8f8c'; x.lineWidth = 1 / s; each(t => { if (t.b) { x.fill(t.b); x.stroke(t.b); } }); way(1, '#5b4c37', 1.6); way(1, '#c79a5f', 0); x.restore();
  }
}

// ---------------------------------------------------------------- the big map panel
export class Atlas {
  constructor(T, ui) { this.T = T; this.ui = ui; this.x = this.y = 0; this.s = 1; this.M = []; this.hot = null; this.AT = null; this.want = {}; this.only = null; this.raf = 0; this.build(); }
  $(id) { return document.getElementById(id); }
  build() {
    const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; }; this.el = el; const L = this.$('places'), q = this.q = el('input'); q.type = 'search'; q.placeholder = 'Search the city'; q.id = 'mapq'; q.setAttribute('aria-label', 'Search the city'); this.box = el('div'); L.replaceChildren(q, this.box);
    q.oninput = () => this.list(); q.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { const b = this.box.querySelector('button.pl'); b && b.click(); } if (e.key === 'Escape') { if (q.value) { q.value = ''; this.list(); } else this.ui.close(); } };
    const mp = this.$('map'); let md = null; const at = e => { const r = mp.getBoundingClientRect(), d = devicePixelRatio; return [((e.clientX - r.left) * d - mp.width / 2) / this.s + this.x, ((e.clientY - r.top) * d - mp.height / 2) / this.s + this.y, (e.clientX - r.left) * d, (e.clientY - r.top) * d]; }, hit = p => { let b = null, m = 15 * devicePixelRatio; for (const k of this.M) { const d = Math.hypot(k.X - p[2], k.Y - p[3]); if (d < m) { m = d; b = k.e; } } return b; };
    mp.onpointerdown = e => { md = [e.clientX, e.clientY, 0]; mp.setPointerCapture(e.pointerId); };
    mp.onpointermove = e => { if (!md) { if (e.pointerType === 'touch') return; const p = at(e); this.AT = this.T.ask ? p : null; const h = hit(p); if (h !== this.hot || this.T.ask) { this.hot = h; mp.style.cursor = h ? 'pointer' : ''; this.soon(); } return; } const d = devicePixelRatio, dx = e.clientX - md[0], dy = e.clientY - md[1]; md[2] += Math.abs(dx) + Math.abs(dy); this.x -= dx * d / this.s; this.y -= dy * d / this.s; md[0] = e.clientX; md[1] = e.clientY; this.soon(); };
    mp.onpointerleave = () => { if (this.hot || this.AT) { this.hot = this.AT = null; this.soon(); } }; mp.oncontextmenu = e => e.preventDefault(); mp.onpointercancel = () => { md = null; };
    mp.onpointerup = e => { if (md && md[2] < 6) { const p = at(e), h = hit(p); if (this.T.ask) { if (e.button === 2 || e.pointerType === 'touch') h ? this.choose(h.x, h.z, h.n) : this.choose(p[0], p[1], null); else this.nudge(); } else this.go(h || { n: 'Marker', x: p[0], z: p[1] }); } md = null; };
    mp.onwheel = e => { e.preventDefault(); const p = at(e), k = this.zoom(this.s * Math.exp(-e.deltaY * .0014)); this.x = p[0] - (p[2] - mp.width / 2) / k; this.y = p[1] - (p[3] - mp.height / 2) / k; this.soon(); }; this.$('zin').onclick = () => { this.zoom(this.s * 1.5); this.draw(); }; this.$('zout').onclick = () => { this.zoom(this.s / 1.5); this.draw(); };
    this.$('gpsgo').onclick = () => { this.ui.close(); this.ui.lock(); }; this.$('gpsno').onclick = () => { this.T.game.mark = null; this.T.game.clearRoute(); this.bar(); this.list(); this.draw(); };
  }
  zoom(s) { return this.s = Math.max(.05 * devicePixelRatio, Math.min(2.6 * devicePixelRatio, s)); }
  soon() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; if (this.T.menu === 'p-map') this.draw(); }); }
  open() { this.q.value = ''; this.want = {}; this.only = null; this.hot = null; this.AT = null; this.dir = this.T.dir; this.box.parentNode.scrollTop = 0; const c = this.$('map'), r = c.getBoundingClientRect(), p = this.T.game.pos; this.zoom(r.width * devicePixelRatio / 5200); this.x = p.x; this.y = p.z; this.list(); this.bar(); this.draw(); }
  // ------------------------------------------------ the list
  row(e) { const { el } = this, b = el('button', 'pl'), t = el('span', 'tx'), S = SORTS[e.k]; t.append(el('b', '', e.n), el('small', '', this.dir.note(e))); b.append(pict(e.d || S[3], e.c || S[1]), t); const D = this.T.game.dest; if (D && D.label === e.n && Math.hypot(D.x - e.x, D.z - e.z) < 3) b.setAttribute('aria-current', 'true'); b.onclick = () => this.T.ask ? this.choose(e.x, e.z, e.n) : this.go(e); b.onpointerenter = b.onfocus = () => { this.hot = e; this.soon(); }; b.onpointerleave = b.onblur = () => { if (this.hot === e) { this.hot = null; this.soon(); } }; return b; }
  list() {
    const { el, box } = this, q = this.q.value, L = this.L = this.dir.find(q); box.replaceChildren(); if (q.trim()) { const n = this.want.q || 40; for (const e of L.slice(0, n)) box.append(this.row(e)); if (!L.length) box.append(el('p', '', 'Nothing with that name. Try a kind of place, such as bank or café.')); return; }
    for (const k in SORTS) { const A = L.filter(e => e.k === k), n = this.want[k] || (k === 'see' || k === 'rail' ? 5 : 3); if (!A.length) continue; const s = el('section'), h = el('h3', '', SORTS[k][0]); s.append(h); for (const e of A.slice(0, n)) s.append(this.row(e)); if (A.length > n || this.want[k]) { const b = el('button', 'more', A.length > n ? `Show more (${A.length - n})` : 'Show fewer'); b.onclick = () => { if (A.length > n) { this.want[k] = n < 10 ? 20 : n + 40; this.only = k; } else { delete this.want[k]; this.only = null; } const y = s.offsetTop, w = box.parentNode, o = y - w.scrollTop; this.list(); const t = [...box.children].find(c => c.firstChild.textContent === SORTS[k][0]); if (t) w.scrollTop = t.offsetTop - o; this.draw(); }; s.append(b); } box.append(s); }
  }
  // ------------------------------------------------ the GPS: set it, show the whole way
  async go(e) {
    const G = this.T.game; this.busy = e; this.bar(); G.mark = [e.x, e.z]; const R = await G.goTo(e.x, e.z, e.n, e.k === 'air' || e.k === 'heli' ? { r: 18 } : undefined); this.busy = null; G.snd.ui('ok'); if (this.T.menu !== 'p-map') return;
    let a = [Math.min(e.x, G.pos.x), Math.max(e.x, G.pos.x), Math.min(e.z, G.pos.z), Math.max(e.z, G.pos.z)]; if (R) for (const [x, z] of R.p) a = [Math.min(a[0], x), Math.max(a[1], x), Math.min(a[2], z), Math.max(a[3], z)]; const c = this.$('map'), d = devicePixelRatio; this.zoom(Math.min((c.width - 120 * d) / Math.max(60, a[1] - a[0]), (c.height - 230 * d) / Math.max(60, a[3] - a[2]), 1.2 * d)); this.x = (a[0] + a[1]) / 2; this.y = (a[2] + a[3]) / 2 + 40 * d / this.s; this.bar(); for (const b of this.box.querySelectorAll('button.pl')) b.removeAttribute('aria-current'); this.list(); this.draw();
  }
  bar() { const G = this.T.game, D = this.busy || G.dest, R = G.route, b = this.$('gps'); b.classList.toggle('on', !!D && !this.T.ask); const n = this.$('gpsn'), s = this.$('gpss'); if (this.T.ask) { b.hidden = true; return; } b.hidden = false; if (!D) { n.textContent = 'Where to?'; s.textContent = 'Press a place in the list, or click the map. Drag to move, scroll to zoom.'; return; } n.textContent = this.busy ? this.busy.n : D.label || 'Marker'; s.textContent = this.busy ? 'Finding the way…' : R ? `${far(R.len)}, about ${Math.max(1, Math.round(R.time / 60))} min ${R.alt ? 'by car. You need a car, taxi, bus or train to get there.' : (R.car ? 'by car' : 'on foot') + '. Follow the blue line.'}` : 'No road goes there. Follow the marker on the small map.'; }
  // ------------------------------------------------ "Where to?": T.ask = { t: question, s: small print, info(x, z), no(x, z): why not, f(x, z, name) }
  ask() { const o = this.T.ask, p = this.$('p-map'), b = this.$('askb'); p.classList.toggle('ask', !!o); b.hidden = !o; if (o) { b.replaceChildren(this.el('b', '', o.t), this.el('span', '', o.s || '')); b.classList.remove('no'); } this.AT = null; this.bar(); }
  nudge(w) { const b = this.$('askb'); if (w) b.lastChild.textContent = w; b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }
  choose(x, z, n) { const o = this.T.ask, G = this.T.game; if (!o) return; const w = o.no && o.no(x, z); if (w) { this.nudge(w); G.snd.ui('no'); return; } this.ui.close(); G.snd.ui('ok'); o.f(x, z, n); this.ui.lock(); }
  // ------------------------------------------------ the picture
  draw() {
    const T = this.T, G = T.game, c = this.$('map'), W = T.w.W, r = c.getBoundingClientRect(), d = devicePixelRatio, w = Math.round(r.width * d), h = Math.round(r.height * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const x = c.getContext('2d'), I = this.ui.img(); x.fillStyle = '#23272a'; x.fillRect(0, 0, w, h); if (!I.complete) { setTimeout(() => T.menu === 'p-map' && this.draw(), 200); return; }
    const sx = v => (v - this.x) * this.s + w / 2, sy = v => (v - this.y) * this.s + h / 2, m = this.s / d, box = [], free = (a, b, e, f) => !box.some(q => a < q[0] + q[2] && a + e > q[0] && b < q[1] + q[3] && b + f > q[1]); x.imageSmoothingQuality = 'high'; x.drawImage(I, sx(W.xmin), sy(W.zmin), W.nx * 250 * this.s, W.nz * 250 * this.s); if (m > .36) { x.save(); x.translate(w / 2, h / 2); x.scale(this.s, this.s); T.plan.draw(x, this.x, this.y, this.x - w / 2 / this.s, this.y - h / 2 / this.s, this.x + w / 2 / this.s, this.y + h / 2 / this.s, this.s, () => this.soon()); x.restore(); } T.play.big(x, sx, sy, d); this.M = [];
    const D = G.dest, near = (e, o) => o && Math.hypot(e.x - o.x, e.z - o.z) < 3 && e.n === (o.n || o.label), hot = this.hot, P = [], q = this.q.value.trim(), L = q ? this.L : this.L || []; const O = Object.keys(SORTS), rank = e => near(e, hot) ? -2 : near(e, D) ? -1 : e.k === 'mine' ? 0 : e.k === 'pal' ? .5 : e.k === 'air' ? 1 : e.k === 'rail' ? 2 : e.k === 'care' || e.k === 'law' ? 3 : e.k === 'see' ? 4 : 5 + O.indexOf(e.k) * .01; let n = 0;
    for (const e of L) { const X = sx(e.x), Y = sy(e.z), z = SORTS[e.k][2]; if (X < -20 || Y < -20 || X > w + 20 || Y > h + 20) continue; const g = rank(e); if (g < 0 || (q ? n < 250 : this.only ? e.k === this.only || m >= z && z < .1 : m >= z)) { n++; P.push([g, X, Y, e]); } } P.sort((a, b) => a[0] - b[0] || a[3].m - b[3].m);
    const R = 11 * d, X0 = sx(G.pos.x), Y0 = sy(G.pos.z); box.push([X0 - 9 * d, Y0 - 9 * d, 18 * d, 18 * d]); const lab = []; for (const [g, X, Y, e] of P) { const k = g < 0 ? 1.25 : 1, a = R * k; if (g >= 0 && !free(X - a, Y - a, 2 * a, 2 * a)) continue; box.push([X - a, Y - a, 2 * a, 2 * a]); this.M.push({ X, Y, e }); lab.push([g, X, Y, e, a]); }
    for (const [g, X, Y, e, a] of lab.slice().reverse()) { const S = SORTS[e.k]; x.fillStyle = e.c || S[1]; x.strokeStyle = g < 0 ? '#fff' : '#111'; x.lineWidth = (g < 0 ? 3 : 2) * d; x.beginPath(); x.rect(X - a, Y - a, 2 * a, 2 * a); x.stroke(); x.fill(); x.save(); x.translate(X - a * .8, Y - a * .8); x.scale(a * 1.6 / 24, a * 1.6 / 24); x.fillStyle = '#141617'; x.fill(P2(e.d || S[3]), 'evenodd'); x.restore(); }
    x.textBaseline = 'middle'; x.textAlign = 'start'; x.lineJoin = 'round'; for (const [g, X, Y, e, a] of lab) { const big = g < 0; if (!big && g >= 5 && m < (e.k === 'heli' || e.k === 'work' || e.k === 'bus' ? .3 : 1)) continue; const fs = (big ? 15 : 13) * d; x.font = `${big ? 800 : 600} ${fs}px ${FONT}`; const t = e.n, tw = x.measureText(t).width; for (const [bx, by] of [[X + a + 5 * d, Y], [X - a - 5 * d - tw, Y], [X - tw / 2, Y + a + 11 * d], [X - tw / 2, Y - a - 11 * d]]) { if (!big && !free(bx, by - 8 * d, tw, 16 * d)) continue; if (big && (bx < 4 || bx + tw > w - 4)) continue; box.push([bx, by - 8 * d, tw, 16 * d]); x.lineWidth = 4 * d; x.strokeStyle = 'rgba(12,14,16,.9)'; x.strokeText(t, bx, by); x.fillStyle = big ? '#ffd23f' : '#fff'; x.fillText(t, bx, by); break; } }
    if (D && !lab.some(l => near(l[3], D))) { const X = sx(D.x), Y = sy(D.z); x.fillStyle = '#ffd23f'; x.strokeStyle = '#111'; x.lineWidth = 2 * d; x.beginPath(); x.moveTo(X, Y); x.bezierCurveTo(X - 4 * d, Y - 9 * d, X - 11 * d, Y - 13 * d, X - 11 * d, Y - 21 * d); x.arc(X, Y - 21 * d, 11 * d, Math.PI, 0); x.bezierCurveTo(X + 11 * d, Y - 13 * d, X + 4 * d, Y - 9 * d, X, Y); x.stroke(); x.fill(); x.fillStyle = '#141617'; x.beginPath(); x.arc(X, Y - 21 * d, 4.5 * d, 0, 7); x.fill(); }
    x.save(); x.translate(X0, Y0); x.rotate(T.pl.yaw + Math.PI / 2); x.scale(d, d); x.fillStyle = '#e2352b'; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -13); x.lineTo(9, 10); x.lineTo(0, 5); x.lineTo(-9, 10); x.closePath(); x.stroke(); x.fill(); x.restore();
    if (T.ask && this.AT) { const a = sx(this.AT[0]), b = sy(this.AT[1]), t = T.ask.info ? T.ask.info(this.AT[0], this.AT[1]) : ''; for (const [l, k] of [[6, '#141617'], [3, '#ffd23f']]) { x.lineWidth = l * d; x.strokeStyle = k; x.beginPath(); x.arc(a, b, 9 * d, 0, 7); x.moveTo(a, b - 16 * d); x.lineTo(a, b - 5 * d); x.moveTo(a, b + 5 * d); x.lineTo(a, b + 16 * d); x.moveTo(a - 16 * d, b); x.lineTo(a - 5 * d, b); x.moveTo(a + 5 * d, b); x.lineTo(a + 16 * d, b); x.stroke(); } if (t) { x.font = `700 ${15 * d}px ${FONT}`; const e = x.measureText(t).width + 18 * d, l = Math.min(a + 20 * d, w - e - 6 * d); x.fillStyle = '#141617ee'; x.fillRect(l, b - 40 * d, e, 27 * d); x.fillStyle = '#fff'; x.fillText(t, l + 9 * d, b - 26 * d); } }
  }
}
