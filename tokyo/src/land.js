// The streets in a few big buffers: a loaded tile is a set of pieces inside them, and each kind of surface is drawn with one order that lists the visible pieces.
import * as THREE from 'three/webgpu';
class Room { constructor(n) { this.f = [[0, n]]; } take(n) { for (let i = 0; i < this.f.length; i++) { const s = this.f[i]; if (s[1] < n) continue; const o = s[0]; s[0] += n; s[1] -= n; if (!s[1]) this.f.splice(i, 1); return o; } return -1; } fits(n) { return this.f.some(s => s[1] >= n); } give(o, n) { const f = this.f; let i = 0; while (i < f.length && f[i][0] < o) i++; f.splice(i, 0, [o, n]); if (i + 1 < f.length && f[i][0] + f[i][1] === f[i + 1][0]) { f[i][1] += f[i + 1][1]; f.splice(i + 1, 1); } if (i > 0 && f[i - 1][0] + f[i - 1][1] === f[i][0]) { f[i - 1][1] += f[i][1]; f.splice(i, 1); } } }
const LAY = [['position', 'p', Float32Array, 3, false], ['normal', 'n', Int16Array, 4, true], ['uv', 't', Float32Array, 2, false], ['fa', 'f', Uint8Array, 4, true]];
class Page {
  constructor(land, nv, ni, tl) { this.land = land; this.V = new Room(nv); this.I = new Room(ni); this.used = 0; const g = this.geo = new THREE.BufferGeometry(); this.lay = tl ? [...LAY, ['tl', 'tl', Float32Array, 1, false]] : LAY; for (const [k, , C, n, z] of this.lay) g.setAttribute(k, new THREE.BufferAttribute(new C(nv * n), n, z)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ni), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1e6, -1e6, -1e6), new THREE.Vector3(1e6, 1e6, 1e6)); this.M = new Map(); }
  mesh(mat, sh) { const k = mat.id * 2 + (sh ? 1 : 0); let m = this.M.get(k); if (m) return m; m = new THREE.Mesh(this.geo, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.castShadow = sh; if (sh) m.layers.set(5); m.receiveShadow = !sh; m.userData.land = 1; m.multi = { n: 0, starts: new Int32Array(256), counts: new Int32Array(256) }; this.land.scene.add(m); this.M.set(k, m); return m; }
}
export class Land {
  constructor(scene, nv = 460000, ni = 820000) { this.scene = scene; this.nv = nv; this.ni = ni; this.P = []; this.free = []; }
  // puts one part of a tile into a buffer
  put(q, tl) {
    const nv = q.p.length / 3, ni = q.i.length; let P = this.P.find(P => !!P.tl === !!tl && P.V.fits(nv) && P.I.fits(ni)); if (!P) { P = new Page(this, tl ? nv : Math.max(this.nv, nv), tl ? ni : Math.max(this.ni, ni), tl); P.tl = tl; this.P.push(P); }
    const v = P.V.take(nv), i = P.I.take(ni), g = P.geo; for (const [k, s, , n] of P.lay) { const a = g.attributes[k]; a.array.set(q[s], v * n); a.addUpdateRange(v * n, nv * n); a.needsUpdate = true; } const I = g.index, J = I.array, S = q.i; for (let k = 0; k < ni; k++) J[i + k] = S[k] + v; I.addUpdateRange(i, ni); I.needsUpdate = true; P.used += nv; return { P, v, i, nv, ni };
  }
  drop(a) { a.P.V.give(a.v, a.nv); a.P.I.give(a.i, a.ni); a.P.used -= a.nv; }
  // the orders for this frame
  flush(tiles, extra) {
    for (const P of this.P) for (const m of P.M.values()) m.multi.n = 0;
    const add = h => { if (!h.visible) return; const a = h.at, m = a.P.mesh(Array.isArray(h.material) ? h.material[0] : h.material, !!h.userData.sh), M = m.multi, g = h.userData.c ? h.geometry.groups : null, n = g ? g.length : 1; if (M.n + n > M.starts.length) { const l = Math.max(M.starts.length * 2, M.n + n), s = new Int32Array(l), c = new Int32Array(l); s.set(M.starts); c.set(M.counts); M.starts = s; M.counts = c; } if (g) for (let i = 0; i < n; i++) { M.starts[M.n] = (a.i + g[i].start) * 4; M.counts[M.n++] = g[i].count; } else { M.starts[M.n] = a.i * 4; M.counts[M.n++] = a.ni; } };
    for (const t of tiles) for (const h of t.meshes) if (h.at) add(h); if (extra) for (const h of extra) if (h.at) add(h);
    for (const P of this.P) for (const m of P.M.values()) m.visible = m.multi.n > 0;
  }
}
