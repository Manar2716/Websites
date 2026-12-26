// Growable typed-array mesh builder shared by the worker and the main thread.
// Vertex: position f32x3 · normal i16x4n · uv f32x2 · fa u8x4n (layer, seed, tint, light class)
export class Mesh {
  constructor(n = 4096) { this.p = new Float32Array(n * 3); this.n = new Int16Array(n * 4); this.t = new Float32Array(n * 2); this.f = new Uint8Array(n * 4); this.i = new Uint32Array(n * 2); this.v = 0; this.k = 0; }
  _g(v, k) {
    if ((this.v + v) * 3 > this.p.length) { const m = Math.max(this.p.length / 3 * 2, this.v + v) | 0; const g = (a, s, T) => { const b = new T(m * s); b.set(a); return b; }; this.p = g(this.p, 3, Float32Array); this.n = g(this.n, 4, Int16Array); this.t = g(this.t, 2, Float32Array); this.f = g(this.f, 4, Uint8Array); }
    if (this.k + k > this.i.length) { const b = new Uint32Array(Math.max(this.i.length * 2, this.k + k)); b.set(this.i); this.i = b; }
  }
  vert(x, y, z, nx, ny, nz, u, v, a, b, c, d) {
    const q = this.v++; let o = q * 3; this.p[o] = x; this.p[o + 1] = y; this.p[o + 2] = z;
    o = q * 4; this.n[o] = nx * 32767; this.n[o + 1] = ny * 32767; this.n[o + 2] = nz * 32767; this.f[o] = a; this.f[o + 1] = b; this.f[o + 2] = c; this.f[o + 3] = d;
    this.t[q * 2] = u; this.t[q * 2 + 1] = v; return q;
  }
  // quad a,b,c,d (perimeter order), wound to face n
  quad(a, b, c, d, n, uv, f) {
    this._g(4, 6); const s = this.v, F = f;
    this.vert(a[0], a[1], a[2], n[0], n[1], n[2], uv[0], uv[1], F[0], F[1], F[2], F[3]);
    this.vert(b[0], b[1], b[2], n[0], n[1], n[2], uv[2], uv[1], F[0], F[1], F[2], F[3]);
    this.vert(c[0], c[1], c[2], n[0], n[1], n[2], uv[2], uv[3], F[0], F[1], F[2], F[3]);
    this.vert(d[0], d[1], d[2], n[0], n[1], n[2], uv[0], uv[3], F[0], F[1], F[2], F[3]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    const k = (uy * wz - uz * wy) * n[0] + (uz * wx - ux * wz) * n[1] + (ux * wy - uy * wx) * n[2], I = this.i; let q = this.k;
    if (k > 0) { I[q++] = s; I[q++] = s + 1; I[q++] = s + 2; I[q++] = s; I[q++] = s + 2; I[q++] = s + 3; }
    else { I[q++] = s; I[q++] = s + 2; I[q++] = s + 1; I[q++] = s; I[q++] = s + 3; I[q++] = s + 2; }
    this.k = q;
  }
  tri(a, b, c, n, uvs, F) {
    this._g(3, 3); const s = this.v; let j = 0;
    for (const p of [a, b, c]) { this.vert(p[0], p[1], p[2], n[0], n[1], n[2], uvs[j], uvs[j + 1], F[0], F[1], F[2], F[3]); j += 2; }
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const k = (uy * wz - uz * wy) * n[0] + (uz * wx - ux * wz) * n[1] + (ux * wy - uy * wx) * n[2];
    this.i[this.k++] = s; if (k > 0) { this.i[this.k++] = s + 1; this.i[this.k++] = s + 2; } else { this.i[this.k++] = s + 2; this.i[this.k++] = s + 1; }
  }
  // oriented box: centre x,z, base y; half sizes; heading c,s (local +x axis)
  box(x, y, z, hx, h, hz, c, s, F, k = .25, skip = 0) {
    const P = (a, b, q) => [x + a * hx * c - b * hz * s, y + q * h, z + a * hx * s + b * hz * c];
    const a0 = P(-1, -1, 0), b0 = P(1, -1, 0), c0 = P(1, 1, 0), d0 = P(-1, 1, 0), a1 = P(-1, -1, 1), b1 = P(1, -1, 1), c1 = P(1, 1, 1), d1 = P(-1, 1, 1);
    const U = hx * 2 * k, V = h * k, W = hz * 2 * k;
    this.quad(a0, b0, b1, a1, [s, 0, -c], [0, 0, U, V], F); this.quad(c0, d0, d1, c1, [-s, 0, c], [0, 0, U, V], F);
    this.quad(b0, c0, c1, b1, [c, 0, s], [0, 0, W, V], F); this.quad(d0, a0, a1, d1, [-c, 0, -s], [0, 0, W, V], F);
    if (!(skip & 1)) this.quad(a1, b1, c1, d1, [0, 1, 0], [0, 0, U, W], F); if (!(skip & 2)) this.quad(a0, b0, c0, d0, [0, -1, 0], [0, 0, U, W], F);
  }
  append(m) { this._g(m.v, m.k); this.p.set(m.p.subarray(0, m.v * 3), this.v * 3); this.n.set(m.n.subarray(0, m.v * 4), this.v * 4); this.t.set(m.t.subarray(0, m.v * 2), this.v * 2); this.f.set(m.f.subarray(0, m.v * 4), this.v * 4); for (let q = 0; q < m.k; q++) this.i[this.k + q] = m.i[q] + this.v; this.v += m.v; this.k += m.k; }
  cells(ox, oz, T = 250) { // sort triangles into 4 x 4 cells (Z-order) so that parts of a tile can be skipped
    const n = this.k / 3, id = new Uint8Array(n), s = new Uint32Array(17), b = new Float32Array(96), p = this.p, I = this.i; for (let c = 0; c < 16; c++) b.set([1e9, 1e9, 1e9, -1e9, -1e9, -1e9], c * 6);
    for (let t = 0; t < n; t++) { const a = I[t * 3] * 3, e = I[t * 3 + 1] * 3, f = I[t * 3 + 2] * 3, i = Math.max(0, Math.min(3, ((p[a] + p[e] + p[f]) / 3 - ox) / T * 4 | 0)), j = Math.max(0, Math.min(3, ((p[a + 2] + p[e + 2] + p[f + 2]) / 3 - oz) / T * 4 | 0)), c = i & 1 | (j & 1) << 1 | (i & 2) << 1 | (j & 2) << 2, o = c * 6; id[t] = c; s[c + 1] += 3; for (const q of [a, e, f]) for (let k = 0; k < 3; k++) { const v = p[q + k]; if (v < b[o + k]) b[o + k] = v; if (v > b[o + k + 3]) b[o + k + 3] = v; } }
    for (let c = 0; c < 16; c++) s[c + 1] += s[c]; const at = s.slice(0, 16), J = new Uint32Array(this.k); for (let t = 0; t < n; t++) { const o = at[id[t]]; J[o] = I[t * 3]; J[o + 1] = I[t * 3 + 1]; J[o + 2] = I[t * 3 + 2]; at[id[t]] = o + 3; } this.i = J; return { s, b };
  }
  out(tr, ox, oz) {
    if (!this.k) return null; const c = ox === undefined ? undefined : this.cells(ox, oz); let y0 = 1e9, y1 = -1e9; for (let q = 1; q < this.v * 3; q += 3) { const y = this.p[q]; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const o = { p: this.p.slice(0, this.v * 3), n: this.n.slice(0, this.v * 4), t: this.t.slice(0, this.v * 2), f: this.f.slice(0, this.v * 4), i: this.v < 65536 ? new Uint16Array(this.i.subarray(0, this.k)) : this.i.slice(0, this.k), y0, y1, c };
    if (tr) tr.push(o.p.buffer, o.n.buffer, o.t.buffer, o.f.buffer, o.i.buffer); return o;
  }
}
export const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
