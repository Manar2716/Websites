// Turns one 250 m map record into render + collision geometry. Runs in a worker.
import earcut from './earcut.js';
import { Mesh, hash, rng } from './mesh.js';
export const W = {};             // world constants, filled by init
export function init(m) { Object.assign(W, m); }
const G = k => 32 + k;           // generic (ground) material layers follow the 22 facade layers
export const KERB = .12;
// height on the triangulated 15.6 m terrain grid
// places beyond the survey answer for their own ground
export const ZONE = { z: 1e9, f: null };
export function height(x, z) {
  if (z > ZONE.z) { const r = ZONE.f(x, z); if (r !== null) return r; }
  const u = Math.min(Math.max((x - W.xmin) / W.cell, 0), W.gw - 1.001), v = Math.min(Math.max((z - W.zmin) / W.cell, 0), W.gh - 1.001);
  const i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * W.gw + i, g = W.grid, h0 = g[o], h1 = g[o + 1], h2 = g[o + W.gw], h3 = g[o + W.gw + 1];
  return a + b < 1 ? h0 + (h1 - h0) * a + (h2 - h0) * b : h3 + (h2 - h3) * (1 - a) + (h1 - h3) * (1 - b);
}
export function tnormal(x, z, o = [0, 0, 0]) { const e = 12, a = height(x - e, z) - height(x + e, z), b = height(x, z - e) - height(x, z + e), l = 1 / Math.hypot(a, 2 * e, b); o[0] = a * l; o[1] = 2 * e * l; o[2] = b * l; return o; }
export function ring(d, ox = 0, oz = 0) { const n = d.length / 2, r = new Float64Array(d.length); let x = 0, z = 0; for (let i = 0; i < n; i++) { x += d[i * 2]; z += d[i * 2 + 1]; r[i * 2] = x / 10 + ox; r[i * 2 + 1] = z / 10 + oz; } return r; }
function flatRings(rs) { if (rs.length === 1) return [rs[0], null]; let n = 0; const h = []; rs.forEach((r, i) => { if (i) h.push(n / 2); n += r.length; }); const a = new Float64Array(n); n = 0; for (const r of rs) { a.set(r, n); n += r.length; } return [a, h]; }
export const area = r => { let s = 0; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1]; return s / 2; };
export function inside(r, x, z) { let c = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; }

// ---------------------------------------------------------------- facades
// layer: [width, height] in metres of the baked texture (2 bays x 2 floors)
export const FM = [[6.4, 6], [6.4, 6], [6.4, 6.2], [6.4, 6.2], [6.4, 7], [6.4, 7], [6.4, 7], [6.4, 7.4], [6.4, 7.6], [6, 8], [7.2, 8.4], [6.4, 8], [7.2, 8.4], [6.8, 6.4], [6.4, 8], [6.4, 7], [6.4, 4], [6.4, 4], [8, 5], [6.4, 3], [6.4, 4], [6.4, 6]];
const one = l => l === 16 || l === 17 || l === 18 || l === 19 || l === 20;
export function styleOf(b) {
  const [use, shop, , , , , sd] = b, u = sd / 256, H = b[7][b[7].length - 1][0] / 10, nm = b[8] || '';
  let up = 4, side = 15, gl = 16, gs = 15, gh = 3.9, lc = 3, tint = 64 + (sd % 64);
  if (/丸の内駅舎/.test(nm)) return { up: 14, side: 14, gl: 14, gs: 14, gh: 0, lc: 2, tint: 255, gtint: 255 };
  switch (use) {
    case 0: up = u < .5 ? 0 : 1; side = up; gl = shop ? 16 : 19; gs = up; gh = shop ? 3.3 : 2.9; lc = 1; tint = sd % 64; break;
    case 1: up = u < .55 ? 2 : 3; side = u < .55 ? 1 : 15; gl = 18; gs = 15; gh = 3.4; lc = 1; tint = sd % 64; break;
    case 2: up = [4, 5, 6, 4, 9, 6, 5, 13][sd & 7]; side = 15; gl = u > .86 && !shop ? 17 : 16; gh = 4; break;
    case 3: up = [7, 8, 4, 13, 9, 8, 7, 11][sd & 7]; side = up; gl = shop === 10 || !shop ? 18 : 16; gh = 4.6; lc = 2; tint = 128 + (sd % 32); break;
    case 4: up = [10, 9, 11, 10, 8, 11, 9, 10][sd & 7]; side = up; gl = 18; gs = 18; gh = 6; lc = 4; tint = 128 + (sd % 32); break;
    case 5: up = [12, 9, 12, 11][sd & 3]; side = up === 12 ? 12 : 15; gl = 16; gh = 5; lc = 3; tint = 128 + (sd % 32); break;
    case 6: up = 13; side = 13; gl = 18; gh = 4.6; lc = 1; tint = 64 + (sd % 32); break;
    case 7: up = 20; side = 20; gl = 20; gs = 20; gh = 0; lc = 0; tint = 255; break;
    case 8: up = 8; side = 15; gl = 18; gh = 5; lc = 2; tint = 128 + (sd % 32); break;
    case 9: up = 21; side = 21; gl = 17; gs = 21; gh = 4; lc = 0; tint = 160 + (sd % 16); break;
  }
  if (H < gh + 2.4) gh = H < 4.4 ? 0 : gh;
  return { up, side, gl, gs, gh, lc, tint, gtint: 255 };
}
// one wall strip between heights, bays snapped to the wall length
function wall(m, ax, az, bx, bz, y0a, y0b, y1, nx, nz, layer, yref, fh, F) {
  const L = Math.hypot(bx - ax, bz - az), M = FM[layer]; let u, l = layer;
  if (layer === 15 || layer === 21) u = L / M[0]; else { const bay = M[0] / 2; if (L < bay * .55) { l = 15; u = L / 6.4; } else u = Math.max(1, Math.round(L / bay)) / 2; }
  const k = l === 15 || l === 21 ? 1 / FM[l][1] : (one(l) ? 1 / fh : .5 / fh), v = y => (y - yref) * k; F[0] = l;
  m._g(4, 6); const s = m.v, n = [nx, 0, nz];
  m.vert(ax, y0a, az, nx, 0, nz, 0, v(y0a), F[0], F[1], F[2], F[3]); m.vert(bx, y0b, bz, nx, 0, nz, u, v(y0b), F[0], F[1], F[2], F[3]);
  m.vert(bx, y1, bz, nx, 0, nz, u, v(y1), F[0], F[1], F[2], F[3]); m.vert(ax, y1, az, nx, 0, nz, 0, v(y1), F[0], F[1], F[2], F[3]);
  // outward normal is (dz,-dx): fixed winding
  const I = m.i; let q = m.k; I[q++] = s; I[q++] = s + 2; I[q++] = s + 1; I[q++] = s; I[q++] = s + 3; I[q++] = s + 2; m.k = q;
}
export function capPoly(m, rings, y, up, F, scale = .25, hfn) {
  const [a, h] = flatRings(rings), t = earcut(a, h), n = a.length / 2; m._g(n, t.length); const s = m.v, ny = up ? 1 : -1;
  for (let i = 0; i < n; i++) m.vert(a[i * 2], hfn ? hfn(a[i * 2], a[i * 2 + 1]) : y, a[i * 2 + 1], 0, ny, 0, a[i * 2] * scale, a[i * 2 + 1] * scale, F[0], F[1], F[2], F[3]);
  for (let i = 0; i < t.length; i += 3) {
    const A = t[i], B = t[i + 1], C = t[i + 2], cr = (a[B * 2] - a[A * 2]) * (a[C * 2 + 1] - a[A * 2 + 1]) - (a[B * 2 + 1] - a[A * 2 + 1]) * (a[C * 2] - a[A * 2]);
    const f = (cr > 0) === up; m.i[m.k++] = s + A; m.i[m.k++] = s + (f ? C : B); m.i[m.k++] = s + (f ? B : C);
  }
}
// miter inset (positive = inward) for a ring with outward normals (dz,-dx)
export function inset(r, d) {
  const n = r.length / 2, o = new Float64Array(r.length);
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n, q = (i + 1) % n; let ax = r[i * 2] - r[p * 2], az = r[i * 2 + 1] - r[p * 2 + 1], bx = r[q * 2] - r[i * 2], bz = r[q * 2 + 1] - r[i * 2 + 1]; const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb;
    let nx = -(az + bz), nz = ax + bx; const l = Math.hypot(nx, nz); if (l < .05) { nx = -az; nz = ax; } else { nx /= l; nz /= l; } const c = Math.max(.35, nx * -az + nz * ax); o[i * 2] = r[i * 2] + nx * d / c; o[i * 2 + 1] = r[i * 2 + 1] + nz * d / c;
  } return o;
}
// oriented bounding rectangle along the longest edge
export function obb(r) {
  let best = 0, c = 1, s = 0; const n = r.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, dx = r[j] - r[i], dz = r[j + 1] - r[i + 1], l = dx * dx + dz * dz; if (l > best) { best = l; const q = Math.sqrt(l); c = dx / q; s = dz / q; } }
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let i = 0; i < n; i += 2) { const a = r[i] * c + r[i + 1] * s, b = -r[i] * s + r[i + 1] * c; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
  const u = (a0 + a1) / 2, v = (b0 + b1) / 2; return { x: u * c - v * s, z: u * s + v * c, hx: (a1 - a0) / 2, hz: (b1 - b0) / 2, c, s };
}
function hipRoof(m, o, y, over, rise, F, curved) {
  let { x, z, hx, hz, c, s } = o; if (hz > hx) { [hx, hz] = [hz, hx];[c, s] = [-s, c]; } hx += over; hz += over; const r = Math.max(hx - hz, hx * .22);
  const P = (a, b, q) => [x + a * c - b * s, q, z + a * s + b * c], e0 = y - .1, lift = curved ? over * .22 : 0;
  const A = P(-hx, -hz, e0 + lift), B = P(hx, -hz, e0 + lift), C = P(hx, hz, e0 + lift), D = P(-hx, hz, e0 + lift), R0 = P(-r, 0, y + rise), R1 = P(r, 0, y + rise), sl = Math.hypot(hz, rise), ny = hz / sl, nh = rise / sl;
  const sx = Math.hypot(hx - r, rise), ey = (hx - r) / sx, eh = rise / sx, k = .25;
  const face = (a, b, d, e, n, w) => { m.quad(a, b, d, e, n, [0, 0, w * k, sl * k], F); };
  face(A, B, R1, R0, [s * nh, ny, -c * nh], hx * 2); face(C, D, R0, R1, [-s * nh, ny, c * nh], hx * 2);
  m.tri(B, C, R1, [c * eh, ey, s * eh], [0, 0, hz * 2 * k, 0, hz * k, sx * k], F); m.tri(D, A, R0, [-c * eh, ey, -s * eh], [0, 0, hz * 2 * k, 0, hz * k, sx * k], F);
  const U = [G(12), F[1], 254, 0]; m.quad(A, B, C, D, [0, -1, 0], [0, 0, hx * .5, hz * .5], U);
}
export function building(m, b, ox, oz, L0, ctx) {
  const st = styleOf(b), lv = b[7], y0 = b[2] / 10, gmin = b[5] / 10 - .35, sd = b[6], fr = b[4], H = lv[lv.length - 1][0] / 10, H0 = lv[0][0] / 10, use = b[0];
  const F = [0, sd, st.tint, st.lc], gF = [0, (sd & 248) + (b[1] === 9 && sd % 3 === 0 ? 4 : b[1] ? { 1: 0, 4: 0, 9: 1, 2: 2, 3: 2, 8: 2, 5: 3 }[b[1]] ?? 4 : use === 2 ? sd & 3 : 4), st.gtint, st.lc ? (b[1] === 10 || b[1] === 11 ? 2 : 3) : 0];
  const f0 = FM[st.up][1] / 2, body = Math.max(H - st.gh, 1), nf = Math.max(1, Math.round((H0 - st.gh > f0 * .8 ? H0 - st.gh : body) / f0)), fh = (H0 - st.gh > f0 * .8 ? H0 - st.gh : body) / nf;
  const base = ring(lv[0][1][0][0], ox, oz), A = Math.abs(area(base)); let zPrev = 0;
  const bo = use === 0 && A < 210 && base.length <= 20 && H < 11 && (sd % 9) > 3 || use === 7 ? obb(base) : null, roofed = bo && bo.hx * bo.hz * 4 < A * (use === 7 ? 2.2 : 1.32);
  const par = L0 && !roofed && A > 26 && use !== 0 ? (/スクランブルスクエア/.test(b[8] || '') ? .4 : H > 60 ? 1.25 : .95) : 0;
  for (let k = 0; k < lv.length; k++) {
    const z1 = lv[k][0] / 10, small = k > 0 && (z1 - zPrev) < 7;
    for (const poly of lv[k][1]) {
      const rs = k === 0 && poly === lv[0][1][0] ? [base, ...poly.slice(1).map(q => ring(q, ox, oz))] : poly.map(q => ring(q, ox, oz));
      const big = k === 0 || Math.abs(area(rs[0])) > A * .24, top = y0 + z1 - (roofed ? .5 : 0);
      rs.forEach((r, ri) => {
        const n = r.length / 2; for (let i = 0; i < n; i++) {
          const j = (i + 1) % n, ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); if (l < .04) continue;
          const nx = dz / l, nz = -dx / l, front = k === 0 ? ri === 0 && (fr >> i & 1) : (ctx.front ? ctx.front(nx, nz) : 1);
          let upL = small && !big ? 15 : (front || st.up === st.side ? st.up : (use === 1 && l > 7 && k === 0 && nz > .3 ? st.up : st.side)), yS = -1e9, bare = 15; // yS: up to here a neighbour stands in front of the wall
          if (upL === 15 && !(small && !big) && l > 3.4 && ctx.cover && use !== 9 && H > 6) { const h = ctx.cover(b, ax, az, dx, dz, nx, nz), q = hash(ax * 7.1 + sd, bz * 3.3); if (h < top - 5 && q > .14) { yS = h; upL = st.up; } }
          const pt = par && z1 - zPrev > 1.5 ? par : 0;
          if (k === 0 && st.gh > 0) {
            const g0 = Math.min(height(ax, az), height(bx, bz), y0) - .4, gy = Math.min(y0 + st.gh, top);
            const gl = front ? (l < 2.2 && st.gl !== 19 ? 15 : st.gl) : st.gs === 15 && upL !== 15 && yS < y0 + 1 && l > 5 && hash(ax * 3.3 + sd, bz) > .34 ? (hash(bx, az * 2.7) > .5 ? st.gl : 18) : st.gs;
            if (ctx.entry && ctx.entry.b === b) { /* near version cut separately */ }
            wall(m, ax, az, bx, bz, y0, y0, gy, nx, nz, gl, y0, one(gl) ? st.gh : st.gh, gF); if (g0 < y0 - .02) wall(m, ax, az, bx, bz, g0, g0, y0, nx, nz, 15, y0, 3, gF);
            if (yS > gy + 3) { const n = Math.ceil((yS - y0 - st.gh) / fh), yc = Math.min(top - 1, y0 + st.gh + n * fh); wall(m, ax, az, bx, bz, gy, gy, yc, nx, nz, 15, y0 + st.gh, fh, F); wall(m, ax, az, bx, bz, yc, yc, top + pt, nx, nz, upL, y0 + st.gh, one(upL) ? 4 : fh, F); } else wall(m, ax, az, bx, bz, gy, gy, top + pt, nx, nz, upL, y0 + st.gh, one(upL) ? 4 : fh, F);
          } else {
            const g0 = k === 0 ? Math.min(height(ax, az), height(bx, bz), y0) - .4 : y0 + zPrev;
            if (yS > g0 + 3) { const n = Math.ceil((yS - y0 - st.gh) / fh), yc = Math.max(g0 + .5, Math.min(top - 1, y0 + st.gh + n * fh)); wall(m, ax, az, bx, bz, g0, g0, yc, nx, nz, 15, y0 + st.gh, fh, F); wall(m, ax, az, bx, bz, yc, yc, top + pt, nx, nz, upL, y0 + st.gh, one(upL) ? 4 : fh, F); } else wall(m, ax, az, bx, bz, g0, g0, top + pt, nx, nz, upL, y0 + st.gh, one(upL) ? Math.max(3.2, Math.min(4.6, H)) : fh, F);
          }
        }
        if (par && z1 - zPrev > 1.5) { // parapet: coping and inner face
          const q = inset(r, .22), n = r.length / 2, y = top + par, C = [G(20), sd, 200 + (sd & 7), 0], D = [15, sd, st.tint, 0];
          for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = r[j * 2] - r[i * 2], dz = r[j * 2 + 1] - r[i * 2 + 1], l = Math.hypot(dx, dz); if (l < .3) continue; m.quad([r[i * 2], y, r[i * 2 + 1]], [r[j * 2], y, r[j * 2 + 1]], [q[j * 2], y, q[j * 2 + 1]], [q[i * 2], y, q[i * 2 + 1]], [0, 1, 0], [0, 0, l * .25, .05], C); m.quad([q[i * 2], top, q[i * 2 + 1]], [q[j * 2], top, q[j * 2 + 1]], [q[j * 2], y, q[j * 2 + 1]], [q[i * 2], y, q[i * 2 + 1]], [-dz / l, 0, dx / l], [0, 0, l / 6.4, .13], D); }
        }
      });
      if (!roofed) capPoly(m, rs, top, true, [use === 0 && !par ? G(13) : G(13), sd, use === 9 ? 162 : 200 + (sd & 15), 0]);
      if (L0 && !roofed && use !== 7 && (k === lv.length - 1 || z1 - zPrev > 3)) roofKit(rs[0], top, H, b, ctx, k === lv.length - 1);
    }
    zPrev = z1;
  }
  if (roofed) { const top = y0 + H - .5, sh = use === 7; hipRoof(m, bo, top, sh ? 1.5 : .5, sh ? Math.min(4.5, bo.hz * .9 + .8) : Math.min(2.4, Math.min(bo.hx, bo.hz) * .55), [G(14), sd, sh ? 255 : 208 + (sd % 24), 0], sh); }
  if (L0) street(m, b, base, st, y0, H, ctx);
}
// rooftop machinery, tanks and antennas
function roofKit(r, y, H, b, ctx, last) {
  const A = Math.abs(area(r)); if (A < 34) return; const R = rng(b[6] * 131 + (r[0] * 10 | 0)), q = inset(r, 1.3), o = obb(q), a = Math.atan2(o.s, o.c), n = Math.min(12, 1 + (A / 85 | 0)); let put = 0;
  for (let t = 0; t < n * 4 && put < n; t++) { const u = (R() * 2 - 1) * o.hx * .85, v = (R() * 2 - 1) * o.hz * .85, x = o.x + u * o.c - v * o.s, z = o.z + u * o.s + v * o.c; if (!inside(q, x, z)) continue; put++; ctx.prop('hvac', x, y, z, a + (R() < .5 ? 0 : Math.PI / 2), .8 + R() * .7, R()); }
  if (last && b[0] !== 0 && H > 12 && H < 60 && R() < .55 && inside(q, o.x, o.z)) ctx.prop(R() < .6 ? 'tank' : 'antenna', o.x, y, o.z, a, 1, R());
  if (last && H > 62) { ctx.prop('beacon', o.x, y + 1, o.z, 0, 1, R()); }
}
// where Tokyo is loudest: Shibuya, Center Gai, Takeshita Street, Akihabara, Ginza, Shimbashi, Roppongi
const HOT = [[0, 0, 1.25, 900], [-90, -60, 1.25, 700], [224, -1300, 1, 700], [6406, -4372, 1.5, 700], [5881, -1320, 1.1, 800], [5150, -800, 1, 600], [2650, -300, 1, 700]];
// shopfront fascia, blade signs, awnings, vending machines, clutter
function street(m, b, r, st, y0, H, ctx) {
  const n = r.length / 2, use = b[0], shop = b[1], R = rng(b[6] * 977 + (r[0] | 0)), fr = b[4]; let blade = 0, stack = 0;
  for (let i = 0; i < n && i < 30; i++) {
    if (!(fr >> i & 1)) continue; const j = (i + 1) % n, ax = r[i * 2], az = r[i * 2 + 1], dx = r[j * 2] - ax, dz = r[j * 2 + 1] - az, l = Math.hypot(dx, dz); if (l < 1.9) continue; const tx = dx / l, tz = dz / l, nx = tz, nz = -tx, ent = i === b[3];
    if (shop && shop < 10 && st.gh > 3 && (ent || R() < .75)) { // fascia
      const w = Math.min(l - .3, 3 + R() * 7), u = (l - w) / 2 + w / 2, h = .85, y = y0 + 3.02, cx = ax + tx * u + nx * .14, cz = az + tz * u + nz * .14, id = shopSign(shop, R, b[6]);
      m.box(cx, y, cz, w / 2, h, .1, tx, tz, [G(20), 0, 249, 0]); ctx.sign([cx + nx * .115, y + .03, cz + nz * .115], tx, tz, nx, nz, w - .08, h - .06, id, 1);
      if (R() < .3 && use === 2) { const d = 1.1, y2 = y - .05, C = [G(22), 0, 232 + (R() * 8 | 0), 0], a0 = ax + tx * (u - w / 2), b0 = az + tz * (u - w / 2), a1 = a0 + tx * w, b1 = b0 + tz * w; m.quad([a0, y2, b0], [a1, y2, b1], [a1 + nx * d, y2 - .45, b1 + nz * d], [a0 + nx * d, y2 - .45, b0 + nz * d], [nx * .38, .92, nz * .38], [0, 0, w * .25, .3], C); m.quad([a0, y2 - .01, b0], [a1, y2 - .01, b1], [a1 + nx * d, y2 - .46, b1 + nz * d], [a0 + nx * d, y2 - .46, b0 + nz * d], [-nx * .38, -.92, -nz * .38], [0, 0, w * .25, .3], C); }
    }
    if ((use === 2 || use === 5 && R() < .4) && H > 10 && blade < 3 && l > 3 && ctx.com > .25 && R() < .55 + ctx.com * .5) { // vertical blade sign
      blade++; const h = Math.min(H - 5.2, 4 + R() * 9), e = R() < .5 ? .5 : l - .5, w = .95, x = ax + tx * e + nx * (.12 + w / 2), z = az + tz * e + nz * (.12 + w / 2), y = y0 + 4.6; if (h > 2.5) { m.box(x, y, z, w / 2, h, .14, nx, nz, [G(20), 0, 249, 0]); const id = 100 + (R() * 32 | 0); for (const q of [1, -1]) ctx.sign([x + tx * .15 * q, y + .05, z + tz * .15 * q], nx * q, nz * q, tx * q, tz * q, w - .08, h - .1, id, 1); }
    }
    if ((use === 2 || use === 5) && H > 11 && ctx.com > .4 && l > 5 && stack < 2 && R() < .2 + ctx.com * .4) { // one board per floor, one tenant above the other
      stack++; const w = Math.min(2.6, l * .4), e = R() < .5 ? w / 2 + .35 : l - w / 2 - .35, x = ax + tx * e + nx * .09, z = az + tz * e + nz * .09, k = Math.min(7, Math.floor((H - 5.4) / 3.3)); for (let q = 0; q < k; q++) { if (R() < .14) continue; const y = y0 + 4.5 + q * 3.3; m.box(x, y, z, w / 2, 1.0, .07, tx, tz, [G(20), 0, 249, 0]); ctx.sign([x + nx * .085, y + .04, z + nz * .085], tx, tz, nx, nz, w - .08, .92, (q => q < 32 ? q : q + 8)(R() * 52 | 0), 1); }
    }
    if (use === 2 && H > 18 && ctx.com > .55 && l > 6 && R() < .32) { const w = Math.min(l - .8, 9), h = w * .5, y = y0 + H * (.45 + R() * .2), u = l / 2, x = ax + tx * u + nx * .2, z = az + tz * u + nz * .2; m.box(x, y, z, w / 2, h, .16, tx, tz, [G(20), 0, 249, 0]); ctx.sign([x + nx * .17, y + .06, z + nz * .17], tx, tz, nx, nz, w - .1, h - .12, 200 + (R() * 12 | 0), 2); }
    if (!ent && l > 2.6 && use < 3 && R() < (ctx.com > .3 ? .10 : .07)) { const u = .9 + R() * (l - 1.8), x = ax + tx * u + nx * .5, z = az + tz * u + nz * .5; ctx.prop('vending', x, height(x, z) + KERB, z, Math.atan2(nz, nx), 1, R()); if (l > 4 && u < l - 2 && R() < .6) ctx.prop('vending', x + tx * 1.06, height(x + tx, z + tz) + KERB, z + tz * 1.06, Math.atan2(nz, nx), 1, R()); }
    if (l > 3 && R() < .2 && use < 6 && use !== 4) { const u = R() * (l - 1.2) + .6, x = ax + tx * u + nx * .28, z = az + tz * u + nz * .28; ctx.prop('acunit', x, height(x, z) + KERB, z, Math.atan2(nz, nx), 1, R()); }
    if (ent && [1, 2, 3, 8, 9].includes(shop) && l > 3 && R() < .5) for (let q = 0, c = 1 + (R() * 3 | 0), sd = R() < .5 ? 1 : -1; q < c; q++) { const u = l * .5 + sd * (1.9 + q * .95); if (u < .4 || u > l - .4) break; const x = ax + tx * u + nx * .62, z = az + tz * u + nz * .62; ctx.prop('nobori', x, height(x, z) + KERB, z, Math.atan2(nz, nx) + (R() - .5) * .3, 1, R()); }
    if (ent && (shop === 6 || shop === 7 || use === 9 || use === 8) && l > 7 && R() < .7) for (const u of [l * .5 - 3.4, l * .5 + 3.4]) { const x = ax + tx * u + nx * .7, z = az + tz * u + nz * .7; ctx.prop('flag', x, height(x, z) + KERB, z, Math.atan2(nz, nx), 1, R()); }
    if (ent && shop && shop < 10 && R() < .7) { const x = ax + tx * l * .5 + tx * 1.5 + nx * 1.0, z = az + tz * l * .5 + tz * 1.5 + nz * 1.0; ctx.dyn(R() < .6 ? 'aboard' : 'crate', x, z, Math.atan2(nz, nx), R()); }
    if (l > 5 && R() < .16) { const u = l * .25, x = ax + tx * u + nx * .9, z = az + tz * u + nz * .9; for (let q = 0; q < 2 + R() * 3; q++) ctx.dyn('bicycle', x + tx * q * .62, z + tz * q * .62, Math.atan2(nz, nx), R()); }
    if (use === 0 && R() < .22) { const u = R() * l, x = ax + tx * u + nx * .3, z = az + tz * u + nz * .3; ctx.prop('planter', x, height(x, z) + KERB, z, R() * 6, .7 + R() * .5, R()); }
  }
}
const SH = { 1: [0, 3], 2: [4, 12], 3: [12, 16], 4: [16, 19], 5: [19, 21], 6: [21, 23], 7: [23, 25], 8: [25, 29], 9: [29, 32] };
function shopSign(s, R, b6) { if (s === 9 && b6 % 3 === 0) return 40 + (R() * 3 | 0); if (s === 9 && R() < .5) return 43 + (R() * 5 | 0); if (s === 2 && R() < .4) return 48 + (R() * 5 | 0); if (s === 3 && R() < .3) return 53 + (R() * 3 | 0); const a = SH[s] || [29, 32]; return a[0] + (R() * (a[1] - a[0]) | 0); }

// ---------------------------------------------------------------- ground
const CB = new Float64Array(64), CA = new Float64Array(64);
function clip(src, n, dst, ax, v, keepLess) { // clip convex poly against axis plane
  let o = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = src[i * 2 + ax] - v, b = src[j * 2 + ax] - v, ia = keepLess ? a <= 0 : a >= 0, ib = keepLess ? b <= 0 : b >= 0; if (ia) { dst[o * 2] = src[i * 2]; dst[o * 2 + 1] = src[i * 2 + 1]; o++; } if (ia !== ib) { const t = a / (a - b); dst[o * 2] = src[i * 2] + (src[j * 2] - src[i * 2]) * t; dst[o * 2 + 1] = src[i * 2 + 1] + (src[j * 2 + 1] - src[i * 2 + 1]) * t; dst[o * 2 + ax] = v; o++; } } return o;
}
function drape(rings, step, emit) { // earcut, then cut along terrain cells and their diagonals
  const [a, h] = flatRings(rings), t = earcut(a, h), P = new Float64Array(64), Q = new Float64Array(64), S = new Float64Array(64), U = new Float64Array(64), D = new Float64Array(64);
  for (let i = 0; i < t.length; i += 3) {
    const p = [t[i], t[i + 1], t[i + 2]]; let cr = (a[p[1] * 2] - a[p[0] * 2]) * (a[p[2] * 2 + 1] - a[p[0] * 2 + 1]) - (a[p[1] * 2 + 1] - a[p[0] * 2 + 1]) * (a[p[2] * 2] - a[p[0] * 2]); if (Math.abs(cr) < 1e-4) continue;
    for (let q = 0; q < 3; q++) { P[q * 2] = a[p[q] * 2]; P[q * 2 + 1] = a[p[q] * 2 + 1]; }
    const x0 = Math.min(P[0], P[2], P[4]), x1 = Math.max(P[0], P[2], P[4]), i0 = Math.floor((x0 - W.xmin) / step), i1 = Math.floor((x1 - W.xmin) / step - 1e-9);
    for (let ii = i0; ii <= i1; ii++) {
      const X0 = W.xmin + ii * step; let n = i0 === i1 ? 3 : clip(P, 3, Q, 0, X0, false), s1 = i0 === i1 ? P : Q; if (n < 3) continue; if (i0 !== i1) { n = clip(Q, n, S, 0, X0 + step, true); s1 = S; if (n < 3) continue; }
      let z0 = 1e9, z1 = -1e9; for (let q = 0; q < n; q++) { z0 = Math.min(z0, s1[q * 2 + 1]); z1 = Math.max(z1, s1[q * 2 + 1]); }
      const j0 = Math.floor((z0 - W.zmin) / step), j1 = Math.floor((z1 - W.zmin) / step - 1e-9);
      for (let jj = j0; jj <= j1; jj++) {
        const Z0 = W.zmin + jj * step; let k = n, s2 = s1; if (j0 !== j1) { k = clip(s1, n, U, 1, Z0, false); if (k < 3) continue; k = clip(U, k, D, 1, Z0 + step, true); if (k < 3) continue; s2 = D; }
        // diagonal split fu+fv=1
        for (const side of [0, 1]) { let o = 0; for (let q = 0; q < k; q++) { const r = (q + 1) % k, da = (s2[q * 2] - X0 + s2[q * 2 + 1] - Z0) / step - 1, db = (s2[r * 2] - X0 + s2[r * 2 + 1] - Z0) / step - 1, ia = side ? da >= 0 : da <= 0, ib = side ? db >= 0 : db <= 0; if (ia) { CB[o * 2] = s2[q * 2]; CB[o * 2 + 1] = s2[q * 2 + 1]; o++; } if (ia !== ib && Math.abs(da - db) > 1e-12) { const f = da / (da - db); CB[o * 2] = s2[q * 2] + (s2[r * 2] - s2[q * 2]) * f; CB[o * 2 + 1] = s2[q * 2 + 1] + (s2[r * 2 + 1] - s2[q * 2 + 1]) * f; o++; } } if (o > 2) emit(CB, o, cr > 0); }
      }
    }
  }
}
function ground(m, wm, sm, rec, ox, oz, L0, ctx) {
  const N = [0, 0, 0], T = W.tile, onB = (x, z) => Math.abs(x - ox) < .16 || Math.abs(x - ox - T) < .16 || Math.abs(z - oz) < .16 || Math.abs(z - oz - T) < .16;
  for (const [cls, rr] of rec.g) {
    const rs = rr.map(q => ring(q, ox, oz)), water = cls >= 20 || cls < 0, y = water ? (cls < 0 ? .3 : W.water[(cls - 20) / 100]) : 0;
    if (water) { // surface plus stone revetment
      capPoly(wm, rs, y, true, [0, 0, 0, 0]); 
      for (const r of rs) { const n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1], l = Math.hypot(bx - ax, bz - az); if (l < .05 || onB(ax, az) && onB(bx, bz) && (Math.abs(ax - bx) < .16 || Math.abs(az - bz) < .16)) continue; const nx = -(bz - az) / l, nz = (bx - ax) / l, k = Math.max(1, Math.ceil(l / 12)); for (let q = 0; q < k; q++) { const u0 = q / k, u1 = (q + 1) / k, x0 = ax + (bx - ax) * u0, z0 = az + (bz - az) * u0, x1 = ax + (bx - ax) * u1, z1 = az + (bz - az) * u1, h0 = height(x0, z0) + KERB, h1 = height(x1, z1) + KERB, lay = h0 - y > 2.6 && y > .5 ? G(10) : G(11); wallQ(sm, [x0, z0, y - 1.5, h0], [x1, z1, y - 1.5, h1], [nx, nz], [lay, 0, 255, 0], .25, u0 * l); } if (L0 && height(ax, az) - y > .8) ctx.rail && ctx.rail(ax, az, bx, bz, -nx, -nz, l); } }
      continue;
    }
    const up = cls === 0 ? 0 : KERB, F = [cls, 0, 0, 0];
    drape(rs, W.cell, (P, n, pos) => {
      m._g(n, (n - 2) * 3); const s = m.v; for (let q = 0; q < n; q++) { const x = P[q * 2], z = P[q * 2 + 1]; tnormal(x, z, N); m.vert(x, height(x, z) + up, z, N[0], N[1], N[2], 0, 0, F[0], F[1], F[2], F[3]); }
      for (let q = 1; q < n - 1; q++) { m.i[m.k++] = s; if (pos) { m.i[m.k++] = s + q + 1; m.i[m.k++] = s + q; } else { m.i[m.k++] = s + q; m.i[m.k++] = s + q + 1; } }
    });
    if (cls === 0) for (const r of rs) { const n = r.length / 2; for (let i = 0; i < n; i++) { // kerb stones
      const j = (i + 1) % n, ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1]; if (onB(ax, az) && onB(bx, bz) && (Math.abs(ax - bx) < .16 || Math.abs(az - bz) < .16)) continue; const l = Math.hypot(bx - ax, bz - az); if (l < .02) continue;
      const nx = -(bz - az) / l, nz = (bx - ax) / l, k = Math.max(1, Math.ceil(l / 14)), w = L0 ? .17 : 0;
      for (let q = 0; q < k; q++) { const u0 = q / k, u1 = (q + 1) / k, x0 = ax + (bx - ax) * u0, z0 = az + (bz - az) * u0, x1 = ax + (bx - ax) * u1, z1 = az + (bz - az) * u1, h0 = height(x0, z0), h1 = height(x1, z1), C = [11, 1, 0, 0]; m.quad([x0, h0 - .03, z0], [x1, h1 - .03, z1], [x1, h1 + KERB + .004, z1], [x0, h0 + KERB + .004, z0], [nx, 0, nz], [0, 0, 1, 1], C); if (w) m.quad([x0, h0 + KERB + .004, z0], [x1, h1 + KERB + .004, z1], [x1 - nx * w, h1 + KERB + .004, z1 - nz * w], [x0 - nx * w, h0 + KERB + .004, z0 - nz * w], [0, 1, 0], [0, 0, 1, 1], C); }
    } }
  }
}
// ---------------------------------------------------------------- polylines
export function line(d, ox, oz, dim = 2) { const n = d.length / dim, o = []; let x = 0, y = 0, z = 0; for (let i = 0; i < n; i++) { x += d[i * dim]; z += d[i * dim + 1]; if (dim === 3) y += d[i * dim + 2]; o.push([x / 10 + ox, z / 10 + oz, y / 10]); } return o; }
export function lens(p) { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return s; }
export function at(p, s, d, o = {}) { if (p.length < 2) { const q = p[0] || [0, 0, 0]; o.x = q[0]; o.z = q[1]; o.y = q[2] || 0; o.c = 1; o.s = 0; return o; } let i = 1; while (i < p.length - 1 && s[i] < d) i++; const l = s[i] - s[i - 1] || 1e-6, t = Math.min(1, Math.max(0, (d - s[i - 1]) / l)), a = p[i - 1], b = p[i]; o.x = a[0] + (b[0] - a[0]) * t; o.z = a[1] + (b[1] - a[1]) * t; o.y = a[2] + (b[2] - a[2]) * t; o.c = (b[0] - a[0]) / l; o.s = (b[1] - a[1]) / l; return o; }
function sides(p, w) { const n = p.length, o = []; for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(n - 1, i + 1)]; let x1 = b[0] - a[0], z1 = b[1] - a[1], x2 = c[0] - b[0], z2 = c[1] - b[1]; if (i === 0) { x1 = x2; z1 = z2; } if (i === n - 1) { x2 = x1; z2 = z1; } const l1 = Math.hypot(x1, z1) || 1, l2 = Math.hypot(x2, z2) || 1; let nx = -(z1 / l1 + z2 / l2), nz = x1 / l1 + x2 / l2; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const k = Math.min(1.6, 1 / Math.max(.4, nx * -z1 / l1 + nz * x1 / l1)); o.push([nx * w * k, nz * w * k]); } return o; }
// sweep a strip between two lateral offsets/heights along a polyline
function strip(m, p, S, a, ya, b, yb, F, k = .25, two) { let d = 0; for (let i = 0; i < p.length - 1; i++) { const q = p[i], r = p[i + 1], s = S[i], t = S[i + 1], l = Math.hypot(r[0] - q[0], r[1] - q[1]), A = [q[0] + s[0] * a, q[2] + ya, q[1] + s[1] * a], B = [r[0] + t[0] * a, r[2] + ya, r[1] + t[1] * a], C = [r[0] + t[0] * b, r[2] + yb, r[1] + t[1] * b], D = [q[0] + s[0] * b, q[2] + yb, q[1] + s[1] * b]; const cx = (r[0] - q[0]) / l, cz = (r[1] - q[1]) / l, nx = -cz, nz = cx, dl = b - a, dy = yb - ya, L = Math.hypot(dl, dy) || 1, n = [-nx * dy / L, dl / L, -nz * dy / L]; m.quad(A, B, C, D, n, [d * k, 0, (d + l) * k, L * Math.hypot(S[0][0], S[0][1]) * k], F); d += l; } }
function decks(m, rec, ox, oz, L0, ctx) {
  for (const [kind, wd, d] of rec.d) {
    const p = line(d, ox, oz, 3), w = wd / 10, s = lens(p), Lg = s[s.length - 1]; if (Lg < .8) continue; const S = sides(p, 1), h = w / 2 + (kind === 0 ? .55 : .2), T = kind === 0 ? 1.5 : kind === 1 ? .7 : .35, C = [G(11), 0, 255, 0], over = p.map(q => q[2] - height(q[0], q[1]));
    if (kind === 3) { stairs(m, p, s, w, ctx); continue; }
    const mo = Math.max(...over); strip(m, p, S, -w / 2, .02, w / 2, .02, [kind === 2 ? G(1) : G(0), 0, 255, 0]);
    if (kind === 0) { for (const q of [1, -1]) { strip(m, p, S, q * w / 2, .9, q * w / 2, 0, C); if (q < 0) strip(m, p, S, -w / 2, 0, -w / 2, .9, C); strip(m, p, S, q > 0 ? w / 2 : -h, .9, q > 0 ? h : -w / 2, .9, C); } strip(m, p, S, h, .9, h, -T * .5, C); strip(m, p, S, h, -T * .5, h, .9, C); strip(m, p, S, -h, .9, -h, -T * .5, C); strip(m, p, S, -h, -T * .5, -h, .9, C); strip(m, p, S, h * .5, -T, h, -T * .5, C); strip(m, p, S, -h, -T * .5, -h * .5, -T, C); strip(m, p, S, h * .5, -T, -h * .5, -T, C); }
    else if (mo > .6 || kind === 1) {
      strip(m, p, S, h, -T, h, .12, C); strip(m, p, S, h, .12, h, -T, C); strip(m, p, S, -h, .12, -h, -T, C); strip(m, p, S, -h, -T, -h, .12, C); strip(m, p, S, h, -T, -h, -T, C); strip(m, p, S, w / 2, .12, h, .12, C); strip(m, p, S, -h, .12, -w / 2, .12, C);
      const M = [G(20), 0, kind === 2 ? 253 : 200, 0]; for (const q of [1, -1]) { const e = q * (h - .08); strip(m, p, S, e - .04, 1.15, e + .04, 1.15, M); strip(m, p, S, e, 1.05, e, 1.15, M); strip(m, p, S, e, 1.15, e, 1.05, M); strip(m, p, S, e, .55, e, .62, M); strip(m, p, S, e, .62, e, .55, M); if (L0) for (let a = .5; a < Lg; a += kind === 2 ? 1.2 : 1.8) { const o = at(p, s, a); m.box(o.x - o.s * e, o.y + .1, o.z + o.c * e, .035, 1, .035, o.c, o.s, M, 1, 3); } }
    }
    if (kind < 3 && mo > 3.4 && !rec.e) { const st = kind === 0 ? 31 : 24, n = Math.max(1, Math.round(Lg / st)); for (let i = 0; i < n; i++) { const o = at(p, s, (i + .5) * Lg / n), g = height(o.x, o.z); if (o.y - g < 3.2 || ctx.noPier(o.x, o.z)) continue; const r = kind === 0 ? 1.05 : .4; m.box(o.x, g - .5, o.z, r, o.y - T - g + .5, r, o.c, o.s, C); if (kind === 0) m.box(o.x, o.y - T - 1.5, o.z, .95, 1.5, h * .82, o.c, o.s, C); ctx.solid.push([o.x, g, o.z, r, o.y - g, r, o.c, o.s]); } }
  }
}
function wallQ(m, a, b, n, F, k = .25, u0 = 0) { m._g(4, 6); const l = Math.hypot(b[0] - a[0], b[1] - a[1]), s = m.v; for (const [p, y, u] of [[a, a[2], u0], [b, b[2], u0 + l], [b, b[3], u0 + l], [a, a[3], u0]]) m.vert(p[0], y, p[1], n[0], 0, n[1], u * k, y * k, F[0], F[1], F[2], F[3]); const c = (b[1] - a[1]) * n[0] - (b[0] - a[0]) * n[1] < 0; for (const q of c ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) m.i[m.k++] = s + q; }
export function stairs(m, p, s, w, ctx, F = [G(11), 0, 255, 0], open) { // walkable steps + side walls
  const L = s[s.length - 1], y0 = p[0][2], y1 = p[p.length - 1][2], n = Math.max(2, Math.round(Math.abs(y1 - y0) / .165)), S = sides(p, 1), h = w / 2, D = [G(9), 0, 255, 0], a = {}, b = {}, up = y1 > y0;
  for (let i = 0; i < n; i++) { at(p, s, L * i / n, a); at(p, s, L * (i + 1) / n, b); const y = up ? b.y : a.y, yp = up ? a.y : b.y, q = up ? a : b; m.quad([a.x - a.s * h, y, a.z + a.c * h], [b.x - b.s * h, y, b.z + b.c * h], [b.x + b.s * h, y, b.z - b.c * h], [a.x + a.s * h, y, a.z - a.c * h], [0, 1, 0], [0, 0, .1, w * .25], D); m.quad([q.x - q.s * h, yp, q.z + q.c * h], [q.x + q.s * h, yp, q.z - q.c * h], [q.x + q.s * h, y, q.z - q.c * h], [q.x - q.s * h, y, q.z + q.c * h], up ? [-q.c, 0, -q.s] : [q.c, 0, q.s], [0, 0, w * .25, .04], F); }
  if (open) { const T = .34, k = .2; strip(m, p, S, h, -T, -h, -T, F); for (const q of [1, -1]) { strip(m, p, S, q * h, -T, q * h, k, F); strip(m, p, S, q * h, k, q * h, -T, F); strip(m, p, S, q * (h - .1), k, q * (h - .1), -.1, F); strip(m, p, S, q * (h - .1), -.1, q * (h - .1), k, F); strip(m, p, S, q > 0 ? h - .1 : -h, k, q > 0 ? h : -h + .1, k, F); } }
  if (ctx.ramp) ctx.ramp(p, h); return S;
}
// Support columns keep out of the lanes below: moved along the bridge, set to one side, or split into a frame with a leg on each side of the road.
function legs(rec, ox, oz, nb) {
  const T = W.tile, R = [], Dk = [];
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const r = i || j ? nb && nb(rec.i[0] + i, rec.i[1] + j) : rec; if (!r) continue; const X = ox + i * T, Z = oz + j * T, put = (L, p, h) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); c = Math.max(c, q[0]); b = Math.min(b, q[1]); d = Math.max(d, q[1]); } if (c < ox - 30 || a > ox + T + 30 || d < oz - 30 || b > oz + T + 30) return; L.push({ p, h, a: a - h - 2, b: b - h - 2, c: c + h + 2, d: d + h + 2 }); }; for (const q of r.r || []) if (q[0] >= 1 && q[0] !== 6 && !(q[2] & 2) && q[1] > 34) put(R, line(q[4], X, Z), q[1] / 20); for (const q of r.e || []) if (q[0] === 1) put(Dk, line3(q[5], X, Z), q[1] / 20 + q[2] / 10); for (const q of r.d || []) if (q[0] === 0) put(Dk, line(q[2], X, Z, 3), q[1] / 20 + .55); }
  const deck = (x, z, y) => { let b = null, bd = 4; for (const k of Dk) { if (x < k.a || x > k.c || z < k.b || z > k.d) continue; for (let i = 1; i < k.p.length; i++) { const a = k.p[i - 1], e = k.p[i], dx = e[0] - a[0], dz = e[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), Y = a[2] + (e[2] - a[2]) * u; if (Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z) < k.h && Math.abs(Y - y) < bd) { bd = Math.abs(Y - y); b = Y; } } } return b; };
  const lane = (x, z, r, top) => { for (const k of R) if (x > k.a && x < k.c && z > k.b && z < k.d) for (let i = 1; i < k.p.length; i++) if (segd(x, z, k.p[i - 1], k.p[i]) < k.h + r) return true; const g = height(x, z); for (const k of Dk) { if (x < k.a || x > k.c || z < k.b || z > k.d) continue; for (let i = 1; i < k.p.length; i++) { const a = k.p[i - 1], e = k.p[i], dx = e[0] - a[0], dz = e[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), Y = a[2] + (e[2] - a[2]) * u; if (Y < top - 3 && Y > g - 1 && Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z) < k.h + r) return true; } } return false; };
  return { lane, deck, near: R.length + Dk.length > 0 };
}
// ---------------------------------------------------------------- bridges: road decks, footbridges, stairs, railings, piers (heights in cm)
export function line3(d, ox, oz) { const n = d.length / 3, o = []; let x = 0, y = 0, z = 0; for (let i = 0; i < n; i++) { x += d[i * 3]; z += d[i * 3 + 1]; y += d[i * 3 + 2]; o.push([x / 10 + ox, z / 10 + oz, y / 100]); } return o; }
function column(m, ctx, x, y, z, R, c, s, cap, C, rail) {
  { const u = (x - 5418) * .9381 + (z - 2455) * .3465, v = -(x - 5418) * .3465 + (z - 2455) * .9381; if (u > -30 && u < 829 && Math.abs(v) < 17) return; } // the suspension bridge carries itself between its anchor blocks
  const L = ctx.legs, post = (X, Z, Y, rr) => { const g = height(X, Z); m.box(X, g - .6, Z, rr, Y - g + .6, rr, c, s, C, .25, 2); ctx.solid.push([X, g, Z, rr, Y - g, rr, c, s]); }; let hc = cap ? (R > .6 ? 1.4 : .5) : 0;
  const plain = (X, Z, Y) => { post(X, Z, Y - hc, R); if (cap) m.box(X, Y - hc, Z, R * 1.15, hc, cap, c, s, C); }, bad = (X, Z, r) => L.lane(X, Z, r + .3, y) || ctx.house(X, Z);
  if (!L || y - height(x, z) < 3.4 || !L.lane(x, z, R * .8, y)) return plain(x, z, y);
  // a little further along the bridge
  const y0 = L.deck(x, z, y + 1); if (!rail) for (let q = .5; q <= 9; q += .5) for (const e of [1, -1]) { const X = x + c * q * e, Z = z + s * q * e; if (bad(X, Z, R)) continue; const y1 = y0 === null ? null : L.deck(X, Z, y + 1); if (y0 !== null && y1 === null) continue; return plain(X, Z, y + Math.min(0, y1 === null ? 0 : y1 - y0) - .02); }
  // a frame over the road
  const side = e => { for (let q = .5; q <= (rail ? 9 : 17); q += .25) if (!bad(x - s * q * e, z + c * q * e, R)) return q * e; return null; }, A = side(1), B = side(-1); if (A === null && B === null) return rail ? 0 : plain(x, z, y);
  const w = cap || 1.2; hc = Math.max(hc, 1.1); let lo = Math.min(-w, B === null ? 0 : B - R), hi = Math.max(w, A === null ? 0 : A + R); const one = A !== null && A < w * .7 ? A : B !== null && -B < w * .7 ? B : null, P = one !== null ? [one] : [A, B].filter(q => q !== null); if (one !== null) { lo = Math.min(-w, one - R); hi = Math.max(w, one + R); }
  for (const q of P) post(x - s * q, z + c * q, y - hc, P.length === 1 ? R * 1.15 : R); const k = (lo + hi) / 2; m.box(x - s * k, y - hc, z + c * k, R * 1.12, hc, (hi - lo) / 2, c, s, C); return 1;
}
function bridges(m, mk, rec, ox, oz, L0, ctx) {
  const C = [G(11), 0, 255, 0], M = [G(20), 0, 253, 0], MC = [G(20), 0, 200, 0];
  for (const r of rec.e || []) {
    if (r[0] === 1 || r[0] === 2) {
      const car = r[0] === 1, w = r[1] / 20, sw = car ? r[2] / 10 : 0, h = w + sw, p = line3(r[car ? 5 : 2], ox, oz), fl = r[car ? 6 : 3], S = sides(p, 1), T = car ? .7 : .35, e = .02, top = sw ? .17 : e;
      strip(m, p, S, -w, e, w, e, [car ? G(0) : G(1), 0, 255, 0]);
      if (sw) for (const q of [1, -1]) { strip(m, p, S, q > 0 ? w : -h, top, q > 0 ? h : -w, top, [G(1), 0, 255, 0]); q > 0 ? strip(m, p, S, w, top, w, e, C) : strip(m, p, S, -w, e, -w, top, C); }
      for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], A = S[i - 1], B = S[i], solid = fl[i - 1] === '1', l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (const q of [1, -1]) { const x0 = a[0] + A[0] * h * q, z0 = a[1] + A[1] * h * q, x1 = b[0] + B[0] * h * q, z1 = b[1] + B[1] * h * q; wallQ(m, [x0, z0, solid ? Math.min(height(x0, z0) - .5, a[2] - .1) : a[2] - T, a[2] + top], [x1, z1, solid ? Math.min(height(x1, z1) - .5, b[2] - .1) : b[2] - T, b[2] + top], [nx * q, nz * q], C); }
        if (!solid) m.quad([a[0] + A[0] * h, a[2] - T, a[1] + A[1] * h], [b[0] + B[0] * h, b[2] - T, b[1] + B[1] * h], [b[0] - B[0] * h, b[2] - T, b[1] - B[1] * h], [a[0] - A[0] * h, a[2] - T, a[1] - A[1] * h], [0, -1, 0], [0, 0, l * .25, h * .5], C); }
      if (car && L0 !== undefined) deckPaint(mk, p, w * 2, r[3], r[4]);
    } else if (r[0] === 3) { const p = line3(r[2], ox, oz); stairs(m, p, lens(p), r[1] / 10, ctx, C, true); }
    else if (r[0] === 4) { const p = line3(r[2], ox, oz), S = sides(p, 1), K = r[1] ? MC : M, bar = (y0, y1, t) => { strip(m, p, S, t, y0, t, y1, K); strip(m, p, S, -t, y1, -t, y0, K); strip(m, p, S, -t, y1, t, y1, K); }; bar(1.04, 1.14, .045); bar(.56, .62, .025); if (r[1]) bar(-.02, .3, .09); else bar(.14, .19, .02); if (L0) { const s = lens(p), L = s[s.length - 1], n = Math.max(1, Math.round(L / (r[1] ? 1.8 : 1.3))), o = {}; for (let i = 0; i <= n; i++) { at(p, s, Math.min(L - .02, Math.max(.02, L * i / n)), o); m.box(o.x, o.y, o.z, .03, 1.06, .03, o.c, o.s, K, 1, 3); } } }
    else if (r[0] === 5) { const R = r[1] / 100, x = r[2] / 10 + ox, z = r[3] / 10 + oz, y = r[4] / 100, a = r[5] * Math.PI / 180; column(m, ctx, x, y, z, R, Math.cos(a), Math.sin(a), r[6] / 10, C); }
    else if (r[0] === 8) { const x = r[2] / 10 + ox, z = r[3] / 10 + oz, y = r[4] / 100, a = r[5] * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), w = r[1] / 20; m.box(x, y - .1, z, .22, 1.35, w, c, s, C); m.box(x - c * .24, y + .55, z - s * .24, .03, .5, w * .92, c, s, [G(20), 0, 200, 0]); } // the end of a road that goes no further
    else if (r[0] === 7) { const R = r[1] / 10, x = r[2] / 10 + ox, z = r[3] / 10 + oz, y = r[4] / 100, n = 20, P = (i, Y) => { const a = i / n * 6.28319; return [x + Math.cos(a) * R, Y, z + Math.sin(a) * R]; }; for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.28319; m.tri(P(i, y + .012), P(i + 1, y + .012), [x, y + .012, z], [0, 1, 0], [0, 0, .3, 0, .15, .5], [G(1), 0, 255, 0]); m.quad(P(i, y - .34), P(i + 1, y - .34), P(i + 1, y + .012), P(i, y + .012), [Math.cos(a), 0, Math.sin(a)], [0, 0, .2, .09], C); m.tri(P(i, y - .34), P(i + 1, y - .34), [x, y - .34, z], [0, -1, 0], [0, 0, .3, 0, .15, .5], C); } }
  }
}
function deckPaint(m, p, w, cls, one) { // lane lines that ride on the deck
  const s = lens(p), L = s[s.length - 1], A = {}, B = {}, y = .042; const ln = (a, b, d, hw, col) => { for (let u = a; u < b - .05; u += 3) { at(p, s, u, A); at(p, s, Math.min(b, u + 3), B); m.quad([A.x - A.s * (d - hw), A.y + y, A.z + A.c * (d - hw)], [B.x - B.s * (d - hw), B.y + y, B.z + B.c * (d - hw)], [B.x - B.s * (d + hw), B.y + y, B.z + B.c * (d + hw)], [A.x - A.s * (d + hw), A.y + y, A.z + A.c * (d + hw)], [0, 1, 0], [.02, .02, .03, .03], col); } };
  if (w < 4.2) return; ln(0, L, w / 2 - .35, .075, WH); ln(0, L, -w / 2 + .35, .075, WH); const lanes = Math.max(1, Math.round((w - .8) / 3.15)), dash = d => { for (let a = 2; a < L - 2; a += 10) ln(a, Math.min(L, a + 5), d, .075, WH); };
  if (one) for (let k = 1; k < lanes; k++) dash(-w / 2 + .5 + (w - 1) * k / lanes); else if (cls >= 3) { ln(0, L, 0, .08, cls >= 4 ? YE : WH); if (lanes >= 4) for (const g of [1, -1]) for (let k = 1; k < lanes / 2; k++) dash(g * (w - 1) / 2 * k / (lanes / 2)); }
}
// a line cut where it enters and leaves a station: [points, inside]
function pieces(p, f0, e) { const q = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let k = 1; k <= n; k++) q.push(a.map((v, j) => v + (b[j] - v) * k / n)); } const sd = sides(q, 1), f = i => f0(q[i][0] + sd[i][0] * e, q[i][1] + sd[i][1] * e) || f0(q[i][0] + sd[i][0] * e * .55, q[i][1] + sd[i][1] * e * .55) && f0(q[i][0] + sd[i][0] * e * 1.4, q[i][1] + sd[i][1] * e * 1.4); const o = []; let c = [q[0]], w = f(0); for (let i = 1; i < q.length; i++) { const v = f(i); c.push(q[i]); if (v !== w) { o.push([c, w]); c = [q[i]]; w = v; } } if (c.length > 1) o.push([c, w]); return o.some(r => r[1]) ? o : [[p, false]]; }
function railways(m, rec, ox, oz, L0, ctx) {
  const all = rec.k.map(([t, d]) => ({ t, p: line(d, ox, oz, 3) }));
  for (const k of all) {
    const { t, p } = k, s = lens(p), L = s[s.length - 1]; if (L < 2) continue; const S = sides(p, 1), C = [G(11), 0, 255, 0], M = [G(20), 0, 246, 0];
    if (t === 2) { strip(m, p, S, -.42, 0, .42, 0, C); strip(m, p, S, .42, -1.5, .42, 0, C); strip(m, p, S, .42, 0, .42, -1.5, C); strip(m, p, S, -.42, -1.5, -.42, 0, C); strip(m, p, S, -.42, 0, -.42, -1.5, C); strip(m, p, S, .42, -1.5, -.42, -1.5, C); const n = Math.max(1, Math.round(L / 22)); for (let i = 0; i < n; i++) { const o = at(p, s, (i + .5) * L / n), g = height(o.x, o.z); if (o.y - g > 3) column(m, ctx, o.x, o.y - 1.5, o.z, .7, o.c, o.s, 2.4, C); } continue; }
    strip(m, p, S, -1.2, .06, 1.2, .06, [G(24), 0, 255, 0], 1);
    for (const e of [-.535, .535]) { strip(m, p, S, e - .035, .21, e + .035, .21, M); strip(m, p, S, e + .035, .07, e + .035, .21, M); strip(m, p, S, e + .035, .21, e + .035, .07, M); strip(m, p, S, e - .035, .21, e - .035, .07, M); strip(m, p, S, e - .035, .07, e - .035, .21, M); }
    const nb = q => { const c = p[p.length >> 1], sd = S[p.length >> 1], x = c[0] + sd[0] * q * 4, z = c[1] + sd[1] * q * 4; return all.some(o => o !== k && o.t === t && o.p.some((a, i) => i && segd(x, z, o.p[i - 1], a) < 2.4)); }, lf = !nb(1), rt = !nb(-1);
    if (t === 1) { const T = 1.1; strip(m, p, S, -2, 0, 2, 0, [G(8), 0, 255, 0]); strip(m, p, S, 2, -T, -2, -T, C); for (const [q, on0] of [[1, lf], [-1, rt]]) for (const [p1, open] of on0 && ctx.inZ ? pieces(p, ctx.inZ, 2.05 * q) : [[p, false]]) { const S1 = p1 === p ? S : sides(p1, 1), on = on0 && !open, e = 2.05 * q, y = on ? 1.1 : 0; strip(m, p1, S1, e, -T, e, y, C); strip(m, p1, S1, e, y, e, -T, C); if (on) { strip(m, p1, S1, e - .1, y, e + .1, y, C); strip(m, p1, S1, e - .1 * q, 0, e - .1 * q, y, C); strip(m, p1, S1, e - .1 * q, y, e - .1 * q, 0, C); } } const n = Math.max(1, Math.round(L / 11)); for (let i = 0; i < n; i++) { const o = at(p, s, (i + .5) * L / n), g = height(o.x, o.z); if (o.y - g < 2.6 || ctx.noPier(o.x, o.z)) continue; if (ctx.legs.near && (ctx.legs.lane(o.x, o.z, .5, o.y - T) || [1.6, -1.6].some(q => ctx.legs.lane(o.x - o.s * q, o.z + o.c * q, .3, o.y - T)))) { column(m, ctx, o.x, o.y - T, o.z, .6, o.c, o.s, 2, C, 1); continue; } m.box(o.x, g - .5, o.z, .6, o.y - T - g + .5, 1.6, o.c, o.s, C); ctx.solid.push([o.x, g, o.z, .6, o.y - g, 1.6, o.c, o.s]); } }
    if (L0 && (lf || rt)) { const q = lf ? 1 : -1; for (let a = 15; a < L; a += 42) { const o = at(p, s, a); ctx.prop('mast', o.x - o.s * 2.5 * q, o.y - .4, o.z + o.c * 2.5 * q, Math.atan2(-o.c * q, o.s * q), 1, 0); } }
  }
}
export function segd(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); }

// ---------------------------------------------------------------- road paint. fa = colour, uv = decal atlas
const WH = [238, 238, 232, 255], YE = [226, 160, 40, 255], ZB = [238, 238, 232, 200];
// the Shibuya scramble: hand-surveyed asphalt outline, kept free of lane paint and kerb rails
export const SCR = new Float64Array([-47, -9, -31, -13, -18, -20.5, -2, -27, 14, -24, 14.5, -12, 17, -4, 48, -3, 48, 9, 26, 9.5, 12, 13, 5, 23, -1, 24, -28, 24, -29, 12, -47, 8.5]);
const scr = (x, z) => x * x + z * z < 4900 && inside(SCR, x, z);
export function paint(rec, ox, oz, roads, L0) {
  const m = new Mesh(2048), N = [0, 0, 0], lift = .017;
  const q = (x, z, c, s, hl, hw, col, uv = [.02, .02, .03, .03]) => { // decal centred at x,z; local +x along (c,s)
    const n = L0 && hl > .9 ? Math.ceil(hl / .8) : hl > 4 ? Math.ceil(hl / 3) : 1; for (let i = 0; i < n; i++) { const a = -hl + 2 * hl * i / n, b = -hl + 2 * hl * (i + 1) / n, P = (u, v) => { const X = x + u * c - v * s, Z = z + u * s + v * c; return [X, height(X, Z) + lift, Z]; }, u0 = uv[0] + (uv[2] - uv[0]) * i / n, u1 = uv[0] + (uv[2] - uv[0]) * (i + 1) / n; tnormal(x, z, N); m.quad(P(a, -hw), P(b, -hw), P(b, hw), P(a, hw), N, [u0, uv[1], u1, uv[3]], col); } };
  const R = roads.map(r => ({ c: r[0], w: r[1] / 10, one: r[2] & 1, br: r[2] & 2, p: r.p })).filter(r => !r.br), blocked = (x, z, me, c, s) => { for (const o of R) { if (o === me || o.c < 1 && me.c > 1) continue; if (o.c === 6 && me.c > 2) continue; for (let i = 1; i < o.p.length; i++) { const a = o.p[i - 1], b = o.p[i]; if (Math.min(a[0], b[0]) - 14 > x || Math.max(a[0], b[0]) + 14 < x || Math.min(a[1], b[1]) - 14 > z || Math.max(a[1], b[1]) + 14 < z) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, cs = Math.abs(((b[0] - a[0]) * c + (b[1] - a[1]) * s) / l); if (cs > .82) continue; if (segd(x, z, a, b) < o.w / 2 + 1.2) return true; } } return false; };
  const cw = rec.w.map(w => ({ x: w[0] / 10 + ox, z: w[1] / 10 + oz, c: Math.cos(w[2] * Math.PI / 180), s: Math.sin(w[2] * Math.PI / 180), l: w[3] / 10, w: w[4] / 10 })), onCw = (x, z) => cw.some(k => { const dx = x - k.x, dz = z - k.z; return Math.abs(dx * k.c + dz * k.s) < k.l / 2 + .5 && Math.abs(-dx * k.s + dz * k.c) < k.w / 2 + 1.1; });
  for (const k of cw) { const n = Math.floor((k.l - .5) / .9), o0 = -(n * .9 - .45) / 2; for (let i = 0; i < n; i++) { const a = o0 + i * .9 + .225; q(k.x + k.c * a, k.z + k.s * a, -k.s, k.c, k.w / 2, .225, ZB); } }
  for (const r of R) {
    if (r.c < 1 || r.c === 6 || r.c === 7 || r.br && 0) continue; const p = r.p, s = lens(p), L = s[s.length - 1]; if (L < 6) continue; const big = r.c >= 3 && r.w >= 5.4, o = {}, lanes = Math.max(1, Math.round((r.w - .8) / 3.15));
    for (let a = .8; a < L - .8; a += 2) { at(p, s, Math.min(a + 1, L), o); if (scr(o.x, o.z) || blocked(o.x, o.z, r, o.c, o.s) || onCw(o.x, o.z)) continue; const nx = -o.s, nz = o.c, ln = (d, hw, col) => q(o.x + nx * d, o.z + nz * d, o.c, o.s, 1.02, hw, col);
      if (big) { ln(r.w / 2 - .42, .075, WH); ln(-r.w / 2 + .42, .075, WH); const dash = (Math.floor(a / 5) & 1) === 0; if (r.one) { for (let k = 1; k < lanes; k++) if (dash) ln(-r.w / 2 + .5 + (r.w - 1) * k / lanes, .075, WH); } else { if (r.c >= 4 || r.w > 8.6) ln(0, .08, r.c >= 4 ? YE : WH); else if (dash) ln(0, .075, WH); if (lanes >= 4) for (const sg of [1, -1]) for (let k = 1; k < lanes / 2; k++) if (dash) ln(sg * (r.w - 1) / 2 * k / (lanes / 2), .075, WH); } }
      else if (r.w > 4.1 && L0) { ln(r.w / 2 - .75, .07, WH); ln(-r.w / 2 + .75, .07, WH); } }
    if (!L0) continue;
    for (let a = 11 + hash(L * 10 | 0) * 9; a < L - 4; a += 27) { at(p, s, a, o); if (!onCw(o.x, o.z)) { const d = (hash(a * 7 | 0, L | 0) - .5) * r.w * .4; q(o.x - o.s * d, o.z + o.c * d, o.c, o.s, .33, .33, [255, 255, 255, 1], cell(a % 3 | 0, 0)); } }
    for (let a = 7; a < L - 3; a += 19) { at(p, s, a, o); for (const e of [1, -1]) { const d = e * (r.w / 2 - .22), x = o.x - o.s * d, z = o.z + o.c * d; if (!scr(x, z) && !onCw(x, z) && !blocked(x, z, r, o.c, o.s)) q(x, z, o.c, o.s, .28, .19, [255, 255, 255, 1], cell(3, 0)); } }
    if (big && L > 46) { const go = (a, dir) => { at(p, s, a, o); const c = o.c * dir, z_ = o.s * dir, lc = r.one ? lanes : Math.max(1, lanes >> 1); for (let k = 0; k < lc; k++) { const d = r.one ? -r.w / 2 + .5 + (r.w - 1) * (k + .5) / lc : -(r.w / 2 - .5) * (k + .5) / lc * dir * -1 * -1; const x = o.x - o.s * d, z = o.z + o.c * d; if (!scr(x, z) && !onCw(x, z) && !blocked(x, z, r, o.c, o.s)) q(x, z, c, z_, 2.5, .85, WH, cell(k % 3, 1)); } }; go(L - 24, 1); if (!r.one) go(24, -1); if (L > 90) { at(p, s, L * .5, o); q(o.x - (r.one ? 0 : -o.s * -r.w / 4), o.z + (r.one ? 0 : -o.c * r.w / 4), o.c, o.s, 2.3, .8, r.c > 3 ? YE : WH, cell(3, 1)); } }
    if (r.c <= 2 && r.c > 0 && L > 16) for (const e of [0, 1]) { const E = p[e ? p.length - 1 : 0], J = R.find(k => k.c >= 3 && k !== r && k.p.some((a, i) => i && segd(E[0], E[1], k.p[i - 1], a) < 1)); if (!J) continue; const d0 = J.w / 2 + 2.4; at(p, s, e ? L - d0 : d0, o); const c = e ? o.c : -o.c, z_ = e ? o.s : -o.s, d = r.one ? 0 : r.w / 4; if (onCw(o.x, o.z)) continue; q(o.x + z_ * d, o.z - c * d, z_, -c, (r.one ? r.w : r.w / 2) / 2 - .3, .2, WH); at(p, s, e ? L - d0 - 3.2 : d0 + 3.2, o); q(o.x + z_ * d * .9, o.z - c * d * .9, c, z_, 1.9, .75, WH, cell(0, 2)); }
  }
  for (const g of rec.s) { const x = g[0] / 10 + ox, z = g[1] / 10 + oz, a = g[2] * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), rw = g[5] / 10, one = roads.some(r => (r[2] & 1) && r.p.some((e, i) => i && segd(x - s * (rw / 2 + .9), z + c * (rw / 2 + .9), r.p[i - 1], e) < 1)), w = one ? rw : rw / 2, off = .9 + w / 2; q(x - s * off, z + c * off, -s, c, w / 2 - .3, .225, WH); }
  return m;
}
const cell = (i, j) => [i / 4 + .004, j / 4 + .004, (i + 1) / 4 - .004, (j + 1) / 4 - .004];

// ---------------------------------------------------------------- underground passages
export const UD = 6.2, UH = 3.05;
function under(m, rec, ox, oz, ctx) {
  const st = [];
  for (const u of rec.u) {
    if (u[0] === 0) {
      const FL = [G(9), 0, 255, 0], CE = [G(17), 0, 255, 5], WA = [G(19), 0, 255, 0];
      for (const p of u[1]) { const rs = p.map(q => ring(q, ox, oz)); for (const [dy, up, F] of [[-UD, 1, FL], [-UD + UH, 0, CE]]) drape(rs, W.cell, (P, n, pos) => { m._g(n, n * 3); const s = m.v; for (let q = 0; q < n; q++) m.vert(P[q * 2], height(P[q * 2], P[q * 2 + 1]) + dy, P[q * 2 + 1], 0, up ? 1 : -1, 0, P[q * 2] * .25, P[q * 2 + 1] * .25, F[0], F[1], F[2], F[3]); for (let q = 1; q < n - 1; q++) { m.i[m.k++] = s; if (pos === !!up) { m.i[m.k++] = s + q + 1; m.i[m.k++] = s + q; } else { m.i[m.k++] = s + q; m.i[m.k++] = s + q + 1; } } });
        const R = rng((ox + oz * 3) | 0), r = rs[0]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
        for (let x = Math.ceil(x0 / 9) * 9; x < x1; x += 9) for (let z = Math.ceil(z0 / 9) * 9; z < z1; z += 9) { if (![[0, 0], [3.4, 0], [-3.4, 0], [0, 3.4], [0, -3.4]].every(([a, b]) => rs.every((q, i) => inside(q, x + a, z + b) === (i === 0)))) continue; const y = height(x, z) - UD; m.box(x, y, z, .42, UH, .42, 1, 0, [G(19), 0, 255, 0], .25, 3); ctx.solid.push([x, y, z, .42, UH, .42, 1, 0]); } }
      for (const w of u[2]) { const p = line(w, ox, oz); for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) continue; const k = Math.max(1, Math.ceil(l / 7)); for (let q = 0; q < k; q++) { const A = [a[0] + (b[0] - a[0]) * q / k, a[1] + (b[1] - a[1]) * q / k], B = [a[0] + (b[0] - a[0]) * (q + 1) / k, a[1] + (b[1] - a[1]) * (q + 1) / k], ya = height(A[0], A[1]) - UD, yb = height(B[0], B[1]) - UD, n = [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l]; for (const g of [1, -1]) wallQ(m, [A[0], A[1], ya, ya + UH], [B[0], B[1], yb, yb + UH], [n[0] * g, n[2] * g], WA, .25, l * q / k); if (l / k > 4 && hash(A[0] * 10 | 0, A[1] * 10 | 0) < .5) { const x = (A[0] + B[0]) / 2, z = (A[1] + B[1]) / 2, y = (ya + yb) / 2 + .75; for (const g of [1, -1]) ctx.usign([x + n[0] * g * .04, y, z + n[2] * g * .04], -n[2] * g * -1, n[0] * g * -1, n[0] * g, n[2] * g, 2.6, 1.45, 200 + (hash(x * 9 | 0, z * 9 | 0) * 12 | 0), 1); } } } }
    } else {
      const p = line(u[1], ox, oz), s = lens(p), L = s[s.length - 1]; const a = p[0], b = p[p.length - 1]; const ya = height(a[0], a[1]) + KERB, yb = height(b[0], b[1]) - UD; for (let i = 0; i < p.length; i++) p[i][2] = ya + (yb - ya) * s[i] / L;
      const S = stairs(m, p, s, 3, ctx), T = [G(19), 0, 255, 0];
      for (const e of [1.5, -1.5]) for (let i = 1; i < p.length; i++) { const A = p[i - 1], B = p[i], l = s[i] - s[i - 1], x0 = A[0] + S[i - 1][0] * e, z0 = A[1] + S[i - 1][1] * e, x1 = B[0] + S[i][0] * e, z1 = B[1] + S[i][1] * e, t = [height(x0, z0) + KERB + 1.05, height(x1, z1) + KERB + 1.05], n = [(z1 - z0) / l, 0, -(x1 - x0) / l]; for (const g of [1, -1]) wallQ(m, [x0 + n[0] * g * .06, z0 + n[2] * g * .06, A[2] - .4, t[0]], [x1 + n[0] * g * .06, z1 + n[2] * g * .06, B[2] - .4, t[1]], [n[0] * g, n[2] * g], T, .25, s[i - 1]); m.quad([x0 - n[0] * .06, t[0], z0 - n[2] * .06], [x1 - n[0] * .06, t[1], z1 - n[2] * .06], [x1 + n[0] * .06, t[1], z1 + n[2] * .06], [x0 + n[0] * .06, t[0], z0 + n[2] * .06], [0, 1, 0], [0, 0, 1, .1], [G(20), 0, 200, 0]); }
      { const o = at(p, s, L - .05), y = height(o.x, o.z); m.quad([o.x - o.s * 1.5, o.y + UH, o.z + o.c * 1.5], [o.x + o.s * 1.5, o.y + UH, o.z - o.c * 1.5], [o.x + o.s * 1.5, y + 1.15, o.z - o.c * 1.5], [o.x - o.s * 1.5, y + 1.15, o.z + o.c * 1.5], [-o.c, 0, -o.s], [0, 0, .75, .75], T); m.quad([o.x - o.s * 1.5 + o.c * .1, y - .1, o.z + o.c * 1.5 + o.s * .1], [o.x + o.s * 1.5 + o.c * .1, y - .1, o.z - o.c * 1.5 + o.s * .1], [o.x + o.s * 1.5 + o.c * .1, y + 1.15, o.z - o.c * 1.5 + o.s * .1], [o.x - o.s * 1.5 + o.c * .1, y + 1.15, o.z + o.c * 1.5 + o.s * .1], [o.c, 0, o.s], [0, 0, .75, .3], T); }
      // glass-roofed shelter
      const M = [G(20), 0, 249, 0], g0 = height(a[0], a[1]) + KERB, cv = Math.min(L * .75, 9), o = {}; for (const d of [.2, cv]) { at(p, s, d, o); for (const e of [1.5, -1.5]) m.box(o.x - o.s * e, g0, o.z + o.c * e, .06, 2.7 + (d > 1 ? .2 : 0), .06, o.c, o.s, M, 1, 3); } at(p, s, cv / 2, o); m.box(o.x, g0 + 2.75, o.z, cv / 2 + .5, .14, 1.85, o.c, o.s, [G(20), 0, 244, 0]); m.box(o.x, g0 + 2.72, o.z, cv / 2 - .4, .03, .12, o.c, o.s, [G(18), 0, 255, 8]); at(p, s, -.0, o); ctx.sign([o.x - o.c * .36, g0 + 2.32, o.z - o.s * .36], o.s, -o.c, -o.c, -o.s, 2.6, .42, 34, 1); m.box(o.x - o.c * .3, g0 + 2.3, o.z - o.s * .3, .05, .46, 1.34, o.c, o.s, M);
      const hole = []; for (let i = 0; i < p.length; i++) hole.push(p[i][0] + S[i][0] * 1.46, p[i][1] + S[i][1] * 1.46); for (let i = p.length - 1; i >= 0; i--) hole.push(p[i][0] - S[i][0] * 1.46, p[i][1] - S[i][1] * 1.46); st.push({ hole, top: [a[0], a[1]], bot: [b[0], b[1]] });
    }
  } return st;
}
// group instances by 62.5 m cell: starts, then lowest and highest base of each cell
function binProps(a, ox, oz) { const n = a.length / 8, id = new Uint8Array(n), s = new Uint32Array(17), y = new Float32Array(32); for (let c = 0; c < 16; c++) { y[c * 2] = 1e9; y[c * 2 + 1] = -1e9; } for (let i = 0; i < n; i++) { const u = Math.max(0, Math.min(3, (a[i * 8] - ox) / 62.5 | 0)), v = Math.max(0, Math.min(3, (a[i * 8 + 2] - oz) / 62.5 | 0)), c = v * 4 + u; id[i] = c; s[c + 1]++; y[c * 2] = Math.min(y[c * 2], a[i * 8 + 1]); y[c * 2 + 1] = Math.max(y[c * 2 + 1], a[i * 8 + 1]); } for (let c = 0; c < 16; c++) s[c + 1] += s[c]; const at = s.slice(0, 16), o = new Float32Array(a.length); for (let i = 0; i < n; i++) { const q = at[id[i]]++ * 8; for (let k = 0; k < 8; k++) o[q + k] = a[i * 8 + k]; } return [o, { s, y }]; }
// ---------------------------------------------------------------- whole tile
// Is a spot on the carriageway? If so, move it to the nearest kerb (within max metres) or drop it.
function kerbs(rec, ox, oz, nb) {
  const own = new Map(), T = W.tile, get = (ix, iz) => { const k = ix + ',' + iz; if (own.has(k)) return own.get(k); const r = ix === rec.i[0] && iz === rec.i[1] ? rec : nb && nb(ix, iz); const X = ix * T, Z = iz * T, L = r ? r.g.filter(g => g[0] === 0).map(g => { const rs = g[1].map(q => ring(q, X, Z)); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < rs[0].length; i += 2) { a = Math.min(a, rs[0][i]); c = Math.max(c, rs[0][i]); b = Math.min(b, rs[0][i + 1]); d = Math.max(d, rs[0][i + 1]); } return { rs, a, b, c, d }; }) : null; const B = r ? r.b.map(b => ring(b[7][0][1][0][0], X, Z)) : []; const o = r ? { L, B, X, Z } : null; own.set(k, o); return o; };
  const tl = (x, z) => get(Math.floor(x / T), Math.floor(z / T)), road = (x, z) => { const t = tl(x, z); if (!t) return null; for (const g of t.L) if (x >= g.a && x <= g.c && z >= g.b && z <= g.d && g.rs.every((q, i) => inside(q, x, z) === (i === 0))) return [t, g]; return undefined; }, house = (x, z) => { const t = tl(x, z); return t && t.B.some(r => inside(r, x, z)); };
  const near = (x, z, max) => { let bd = max * max, bx = 0, bz = 0, ok = false; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const ix = Math.floor(x / T) + i, iz = Math.floor(z / T) + j; if (Math.max(ix * T - x, x - ix * T - T, iz * T - z, z - iz * T - T) > max) continue; const t = get(ix, iz); if (!t) continue; for (const g of t.L) { if (x < g.a - max || x > g.c + max || z < g.b - max || z > g.d + max) continue; for (const r of g.rs) for (let k = 0, n = r.length, q = n - 2; k < n; q = k, k += 2) { const ax = r[q], az = r[q + 1], ex = r[k] - ax, ez = r[k + 1] - az; if (Math.min(Math.abs(ax - t.X), Math.abs(ax - t.X - T)) < .16 && Math.abs(ex) < .16 || Math.min(Math.abs(az - t.Z), Math.abs(az - t.Z - T)) < .16 && Math.abs(ez) < .16) continue; const u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), px = ax + ex * u, pz = az + ez * u, d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; bx = px; bz = pz; ok = true; } } } } return ok ? [bx, bz, Math.sqrt(bd)] : null; };
  return { house, on: (x, z) => !!road(x, z), depth: (x, z) => { if (!road(x, z)) return 0; const n = near(x, z, 9); return n ? n[2] : 9; }, fix: (x, z, max, gap = .35) => { const r = road(x, z); if (r === null) return null; if (!r) return [x, z]; const n = near(x, z, max); if (!n) return null; const l = n[2] || 1e-6; let ux = (n[0] - x) / l, uz = (n[1] - z) / l; if (l < .02) { ux = 1; uz = 0; } const X = n[0] + ux * gap, Z = n[1] + uz * gap; if (!road(X, Z) && !house(X, Z)) return [X, Z]; return l < .5 ? [x, z] : [n[0] - ux * .22, n[1] - uz * .22]; } };
}
export function buildTile(rec, L0, nb) {
  const [ix, iz] = rec.i, ox = ix * W.tile, oz = iz * W.tile, city = new Mesh(L0 ? 24000 : 9000), gr = new Mesh(20000), wa = new Mesh(256), st = new Mesh(3000), sg = new Mesh(600), ud = new Mesh(400), us = new Mesh(64), solid = [], ramps = [], dyn = [], P = {};
  // stations are built on top of the map: nothing else stands where their platforms and entrances are
  const Zn = W.rail && W.rail.zone, inZ = Zn && [-1, 0, 1].some(a => [-1, 0, 1].some(b => Zn[(ix + a) + ',' + (iz + b)])) ? (x, z) => { const l = Zn[Math.floor(x / 250) + ',' + Math.floor(z / 250)]; return !!l && l.some(q => (x * 10 - q[0]) ** 2 + (z * 10 - q[1]) ** 2 < q[2] * q[2]); } : null;
  const prop = (t, x, y, z, r, s = 1, sd = 0) => { if (inZ && inZ(x, z)) return; (P[t] || (P[t] = [])).push(x, y, z, r, s, sd, 0, 0); };
  const roads = rec.r.map(r => { r.p = line(r[4], ox, oz); return r; }), car = roads.filter(r => r[0] !== 6 && r[0] !== 7);
  const noPier = (x, z) => rec.w.some(w => Math.hypot(w[0] / 10 + ox - x, w[1] / 10 + oz - z) < 6);
  const shops = rec.b.filter(b => b[1] && b[1] < 10).length / Math.max(1, rec.b.length);
  const signTo = M => (c, tx, tz, nx, nz, w, h, id, lit) => { const a = [c[0] - tx * w / 2, c[1], c[2] - tz * w / 2], b = [c[0] + tx * w / 2, c[1], c[2] + tz * w / 2], uv = signUV(id, w / h); /* seen from +n, +t runs right-to-left */ const sw = nx * tz - nz * tx > 0; M.quad(a, b, [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], [nx, 0, nz], sw ? [uv[2], uv[1], uv[0], uv[3]] : uv, [id % 256, lit, 0, 0]); };
  const kerb = kerbs(rec, ox, oz, nb), ctx = { inZ, legs: legs(rec, ox, oz, nb), house: (x, z) => kerb.house(x, z), prop, solid, noPier, com: Math.max(Math.min(1, shops * 1.6), ...HOT.map(h => h[2] - Math.hypot(ox + W.tile / 2 - h[0], oz + W.tile / 2 - h[1]) / h[3])), sign: signTo(sg), usign: signTo(us), dyn: (t, x, z, r, s) => dyn.push([t, x, height(x, z) + KERB, z, r, s]), ramp: (p, h) => ramps.push([p, h]) };
  // what stands in front of a wall: the roof height of the next building within an alley's width, or nothing
  const near = [], add = (r, i, j) => { const X = i * W.tile, Z = j * W.tile; for (const b of r.b) { if (b[0] === 7) continue; const q = ring(b[7][0][1][0][0], X, Z); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < q.length; k += 2) { x0 = Math.min(x0, q[k]); x1 = Math.max(x1, q[k]); z0 = Math.min(z0, q[k + 1]); z1 = Math.max(z1, q[k + 1]); } if (x1 < ox - 6 || x0 > ox + W.tile + 6 || z1 < oz - 6 || z0 > oz + W.tile + 6) continue; near.push([q, x0, x1, z0, z1, b[2] / 10 + b[7][b[7].length - 1][0] / 10, b]); } }; add(rec, ix, iz); if (nb) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (i || j) { const r = nb(ix + i, iz + j); if (r && r.b) add(r, ix + i, iz + j); }
  ctx.cover = (b, ax, az, dx, dz, nx, nz) => { let h = -1e9; for (const u of [.18, .5, .82]) for (const d of [1.5, 3.9]) { const x = ax + dx * u + nx * d, z = az + dz * u + nz * d; for (const n of near) if (n[6] !== b && n[5] > h && x > n[1] && x < n[2] && z > n[3] && z < n[4] && inside(n[0], x, z)) h = n[5]; } return h; };
  for (const b of rec.b) building(city, b, ox, oz, L0, ctx);
  ground(gr, wa, st, rec, ox, oz, L0, ctx); decks(st, rec, ox, oz, L0, ctx); railways(st, rec, ox, oz, L0, ctx);
  const holes = under(ud, rec, ox, oz, ctx), mk = paint(rec, ox, oz, car, L0); bridges(st, mk, rec, ox, oz, L0, ctx);
  const D = Math.PI / 180, h1 = (x, z) => height(x, z) + KERB;
  for (let i = 0; i < rec.l.length; i += 3) { const x = rec.l[i] / 10 + ox, z = rec.l[i + 1] / 10 + oz; prop('lamp', x, h1(x, z), z, rec.l[i + 2] * D, 1, hash(rec.l[i], rec.l[i + 1])); }
  for (let i = 0; i < rec.t.length; i += 4) { const x = rec.t[i] / 10 + ox, z = rec.t[i + 1] / 10 + oz, t = rec.t[i + 2], sd = hash(rec.t[i], rec.t[i + 1]); prop('tree' + t, x, h1(x, z), z, sd * 6.28, rec.t[i + 3] / 10, sd); if (t === 0) prop('grate', x, h1(x, z) + .005, z, 0, 1, sd); }
  const cable = L0 ? new Mesh(4000) : null, K = [0, 0, 0, 0];
  const wire = (a, b, sag, w) => { const n = 8, L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / L * w, nz = (b[0] - a[0]) / L * w; let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; cable.quad([p[0], p[1] - w, p[2]], [q[0], q[1] - w, q[2]], [q[0], q[1] + w, q[2]], [p[0], p[1] + w, p[2]], [nx / w, 0, nz / w], [0, 0, 1, 1], K); cable.quad([p[0] - nx, p[1], p[2] - nz], [q[0] - nx, q[1], q[2] - nz], [q[0] + nx, q[1], q[2] + nz], [p[0] + nx, p[1], p[2] + nz], [0, 1, 0], [0, 0, 1, 1], K); p = q; } };
  for (const c of rec.p) { let pv = null; for (let i = 0; i < c.length; i += 3) { const f = kerb.fix(c[i] / 10 + ox, c[i + 1] / 10 + oz, 2.6, .3); if (!f) { pv = null; continue; } const [x, z] = f, a = c[i + 2] * D, y = height(x, z) + (kerb.on(x, z) ? 0 : KERB), sd = hash(c[i], c[i + 1]); prop('pole', x, y, z, a, 1, sd); const cs = Math.cos(a), sn = Math.sin(a), top = [[x - cs * .55, y + 9.35, z - sn * .55], [x + cs * .05, y + 9.35, z + sn * .05], [x + cs * .6, y + 9.35, z + sn * .6], [x + .12, y + 7.6, z], [x - .12, y + 6.7, z], [x + .1, y + 6.35, z]]; if (cable && pv && Math.hypot(pv[0][0] - x, pv[0][2] - z) < 46) { top.forEach((q, k) => wire(pv[k], q, k < 3 ? .35 : .55 + k * .05, k < 3 ? .012 : (k === 5 ? .032 : .02))); } if (cable) { let bd = 15, bb = null; for (const b of rec.b) { if (b[3] < 0) continue; const r = b._r || (b._r = ring(b[7][0][1][0][0], ox, oz)), e = b[3] * 2, f = (e + 2) % r.length, X = (r[e] + r[f]) / 2, Z = (r[e + 1] + r[f + 1]) / 2, d = Math.hypot(X - x, Z - z); if (d < bd && d > 2) { bd = d; bb = [X, Math.min(y + 7, b[2] / 10 + b[7][0][0] / 10 - .4), Z]; } } if (bb) wire([x, y + 7.4, z], bb, .3, .012); } pv = top; } }
  for (const b of rec.b) delete b._r;
  const sig = rec.s.map(g => ({ x: g[0] / 10 + ox, z: g[1] / 10 + oz, a: g[2] * D, ph: g[3], j: g[4], w: g[5] / 10 })); for (const g of sig) { const f = kerb.fix(g.x, g.z, 7, .45); if (f) prop('signal', f[0], h1(f[0], f[1]), f[1], g.a, 1, (g.ph + (g.j % 16) * 2 + .5) / 32); }
  for (const w of rec.w) { if (!w[5]) continue; const x = w[0] / 10 + ox, z = w[1] / 10 + oz, a = w[2] * D, c = Math.cos(a), s = Math.sin(a), l = w[3] / 20 + .55, k = w[4] / 20 + .35; if (hash(w[0], w[1]) < .75) for (const e of [1, -1]) { const f = kerb.fix(x + c * l * e - s * k * e, z + s * l * e + c * k * e, 5, .4); if (f) prop('pedsig', f[0], h1(f[0], f[1]), f[1], a + (e > 0 ? Math.PI : 0), 1, ((Math.abs(c) > .7 ? 0 : 1) + .5) / 32); } for (const e of [1, -1]) { let q = l + .1; for (let i = 0; i < 9 && kerb.on(x + c * (q - .32) * e, z + s * (q - .32) * e); i++) q += .35; const X = x + c * q * e, Z = z + s * q * e; if (!kerb.on(X, Z)) prop('tactile', X, h1(X, Z) + .008, Z, a, w[4] / 10, 0); } }
  for (let i = 0; i < rec.m.length; i += 4) { const x = rec.m[i + 1] / 10 + ox, z = rec.m[i + 2] / 10 + oz; prop('bench', x, h1(x, z), z, rec.m[i + 3] * D, 1, hash(rec.m[i + 1])); }
  if (L0) for (const r of roads) { const c = r[0]; if (c < 1 || c > 5 || r[2] & 2) continue; const s = lens(r.p), L = s[s.length - 1], w = r[1] / 20, o = {}; // kerbside furniture
    for (let a = 6; a < L - 5; a += c > 2 ? 2 : 17) { at(r.p, s, a, o); const u = hash(o.x * 3 | 0, o.z * 3 | 0); for (const e of [1, -1]) { const d = e * (w + (c > 2 ? .32 : .22)), x = o.x - o.s * d, z = o.z + o.c * d, near = rec.w.some(k => Math.hypot(k[0] / 10 + ox - x, k[1] / 10 + oz - z) < k[3] / 20 + 4) || roads.some(q => q !== r && q[0] !== 6 && q.p.some((v, i) => i && segd(x, z, q.p[i - 1], v) < q[1] / 20 + (q[0] ? 1.2 : .5))) || c > 2 && roads.some(q => q !== r && q[0] >= 3 && q[0] !== 6 && q.p.some((v, i) => i && segd(x - o.s * e * 4.2, z + o.c * e * 4.2, q.p[i - 1], v) < q[1] / 20 + .5)); if (near || x * x + z * z < 2600 || kerb.depth(x, z) > .3) continue; if (c > 2) { if (Math.floor(a / 34 + e * .3) % 3 !== 0) prop('guard', x, h1(x, z), z, Math.atan2(o.s, o.c), 1, 0); else if (u < .05) prop('hydrant', x, h1(x, z), z, 0, 1, u); } else if (u < .06) { const f = kerb.fix(x, z, 1.2, .25); if (f) prop('mirror', f[0], height(...f), f[1], Math.atan2(o.s, o.c) + (e > 0 ? Math.PI : 0), 1, u * 10); } } }
    // stop signs: only where a side street meets a bigger road, on the left kerb, facing the driver
    if (c <= 2 && L > 16) for (const e of [0, 1]) { if (r[2] & 1 && !e) continue; const E = r.p[e ? r.p.length - 1 : 0], J = roads.find(k => k !== r && k[0] >= 3 && k[0] < 6 && !(k[2] & 2) && k.p.some((v, i) => i && segd(E[0], E[1], k.p[i - 1], v) < 1)); if (!J || hash(E[0] * 7 | 0, E[1] * 7 | 0) > .62 || rec.s.some(k => Math.hypot(k[0] / 10 + ox - E[0], k[1] / 10 + oz - E[1]) < 20)) continue; const d0 = J[1] / 20 + 2.6; if (d0 > L * .6) continue; at(r.p, s, e ? L - d0 : d0, o); const hc = e ? o.c : -o.c, hs = e ? o.s : -o.s, f = kerb.fix(o.x + hs * (w + .3), o.z - hc * (w + .3), 2, .28); if (!f || f[0] ** 2 + f[1] ** 2 < 2600 || kerb.depth(...f) > .4 || roads.some(k => k !== r && !(k[2] & 2) && k[0] !== 6 && k.p.some((v, i) => i && segd(f[0], f[1], k.p[i - 1], v) < k[1] / 20))) continue; prop('tsign', f[0], height(...f) + (kerb.on(...f) ? 0 : KERB), f[1], Math.atan2(hs, hc), 1, .5); }
  }
  const hf = { x: ox, z: oz };
  // distance from the centre line to the pavement on one side, 0 where there is none
  const pavement = (r, sd) => { if (r.p.length < 2) return 0; const s = lens(r.p), L = s[s.length - 1], n = Math.min(7, Math.max(1, Math.round(L / 9))), o = {}, P = []; for (let i = 0; i < n; i++) { at(r.p, s, L * (i + .5) / n, o); P.push([o.x, o.z, -o.s * sd, o.c * sd]); } for (const e of [1.2, 2.2, 3.4, 4.8, 6.6, 8.6]) { const f = r[1] / 20 + e; let k = 0; for (const [x, z, a, b] of P) if (!kerb.on(x + a * f, z + b * f) && !kerb.on(x + a * (f + .5), z + b * (f + .5)) && !kerb.house(x + a * f, z + b * f)) k++; if (k >= n * .7) return f; } return 0; };
  const tr = [], o = { i: rec.i, L0, city: city.out(tr, ox, oz), ground: gr.out(tr, ox, oz), water: wa.out(tr), struct: st.out(tr, ox, oz), sign: sg.out(tr, ox, oz), under: ud.out(tr), usign: us.out(tr), mark: mk.out(tr, ox, oz), cable: cable && cable.out(tr, ox, oz), solid, ramps, dyn, holes, sig, props: {}, b: rec.b, roads: roads.map(r => [r[0], r[1] / 10, r[2], r[3], r.p.map(q => [q[0], q[1]]), ...(L0 && r[0] >= 3 && r[0] < 6 && !(r[2] & 2) ? [1, -1].map(sd => pavement(r, sd)) : [])]), decks: rec.d.filter(d => d[0] === 0).map(d => [0, d[1] / 10, 1, 0, line(d[2], ox, oz, 3)]).concat((rec.e || []).filter(d => d[0] === 1).map(d => [d[3], d[1] / 10, d[4], 0, line3(d[5], ox, oz), d[2] / 10])), walks: (rec.e || []).filter(d => d[0] === 2 || d[0] === 3).map(d => { const p = line3(d[2], ox, oz); if (d[0] === 3 && d.length > 3) p.unshift([d[3] / 10 + ox, d[4] / 10 + oz, p[0][2]]); return [6, Math.max(.6, d[1] / 10 - 1), 0, 0, p, d[0]]; }), rails: rec.k.map(k => [k[0], line(k[1], ox, oz, 3)]), cross: rec.w };
  o.pc = {}; for (const k in P) { [o.props[k], o.pc[k]] = binProps(P[k], ox, oz); tr.push(o.props[k].buffer); } return [o, tr];
}
// sign atlas: 4096 x 4096. ids 0-39 wide fascia, 100-131 vertical, 200-211 billboard
export function signUV(id, asp) { if (id >= 200) { const k = id - 200; return [(k % 4) / 4 + .002, .5 + .125 * (k >> 2) + .001, (k % 4 + 1) / 4 - .002, .5 + .125 * ((k >> 2) + 1) - .001]; } if (id >= 100) { const k = id - 100; return [k / 32 + .001, .251, (k + 1) / 32 - .001, .499]; } if (id >= 40) { const k = id - 40; return [(k % 4) / 4 + .001, .875 + (k >> 2) / 40 + .0006, (k % 4 + 1) / 4 - .001, .875 + ((k >> 2) + 1) / 40 - .0006]; } return [(id % 4) / 4 + .001, (id >> 2) / 40 + .0006, (id % 4 + 1) / 4 - .001, ((id >> 2) + 1) / 40 - .0006]; }
export function buildFar(list) { // simplified skyline
  const out = []; const g = new Map(); for (const r of list) { const k = (r[0] >> 3) + ',' + (r[1] >> 3); (g.get(k) || g.set(k, []).get(k)).push(r); }
  const tr = []; for (const [, rs] of g) { const m = new Mesh(20000); for (const [tx, tz, ins, use, base, L] of rs) { const ox = tx * W.tile, oz = tz * W.tile, sd = (hash(tx * 91 + L[0][1][0], tz * 7 + L[0][1][1]) * 256) | 0, st = styleOf([use, 0, 0, 0, 0, 0, sd, L.map(l => [l[0]])]), tl = ins ? (tx - W.ix0) + (tz - W.iz0) * W.nx + 1 : 0; const y0 = base / 10; for (const [t, d] of L) { const r = ring(d, ox, oz), n = r.length / 2, H = t / 10, l = st.up, fh = H / Math.max(1, Math.round(H / (FM[l][1] / 2))); for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = r[j * 2] - r[i * 2], dz = r[j * 2 + 1] - r[i * 2 + 1], q = Math.hypot(dx, dz); if (q < .2) continue; wall(m, r[i * 2], r[i * 2 + 1], r[j * 2], r[j * 2 + 1], y0 - 3, y0 - 3, y0 + H, dz / q, -dx / q, l, y0, fh, [0, sd, st.tint, st.lc]); } capPoly(m, [r], y0 + H, true, [G(13), sd, 200, 0]); for (let v = m._m || 0; v < m.v; v++) (m.tl || (m.tl = [])).push(tl); m._m = m.v; } } const o = m.out(tr); o.tl = new Float32Array(m.tl); tr.push(o.tl.buffer); out.push(o); } return [out, tr];
}
