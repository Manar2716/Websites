// Many kinds of things in one draw: every shape of a family (all street furniture, the whole crowd, all traffic) lies in one buffer,
// and where each copy stands is read from a small picture. The browser gets one order for the lot instead of one per shape.
import * as THREE from 'three/webgpu';
import { attribute, uniformArray, textureLoad, instanceIndex, ivec2, int, floor, renderGroup } from 'three/tsl';
import { LITE } from './lite.js';
const W = 512, ALL = []; // copies per row of the picture (two texels each)
const KIND = { f32: [Float32Array, 1, false], i8: [Int8Array, 127, true], u8: [Uint8Array, 255, true], u16: [Uint16Array, 65535, true], i16: [Int16Array, 32767, true] };
export const herds = () => !!(LITE.on && LITE.flow);
export class Herd {
  // layout: name -> [number kind, how many numbers]; the fourth number of `tag` carries which shape a corner belongs to
  constructor(scene, layout, tag, rows = 2, cap = 65536) {
    this.scene = scene; this.lay = layout; this.tag = tag; this.T = []; this.G = []; this.nv = this.ni = 0; this.cv = cap; this.ci = cap * 3; this.max = rows * W; this.data = new Float32Array(W * 2 * rows * 4);
    const x = this.tex = new THREE.DataTexture(this.data, W * 2, rows, THREE.RGBAFormat, THREE.FloatType); x.minFilter = x.magFilter = THREE.NearestFilter; x.generateMipmaps = false; x.needsUpdate = true;
    this.tab = Array.from({ length: 128 }, () => new THREE.Vector4()); this.table = uniformArray(this.tab, 'vec4').setGroup(renderGroup); this.make(); ALL.push(this);
  }
  make() { const old = this.geo, g = new THREE.BufferGeometry(); this.arr = {}; for (const k in this.lay) { const [t, n] = this.lay[k], [C, , z] = KIND[t], a = new C(this.cv * n), b = new THREE.BufferAttribute(a, n, z); if (old) a.set(old.attributes[k].array); g.setAttribute(k, b); this.arr[k] = a; } const ix = new Uint32Array(this.ci); if (old) ix.set(old.index.array); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1e6, -1e6, -1e6), new THREE.Vector3(1e6, 1e6, 1e6)); this.geo = g; for (const q of this.G) q.mesh.geometry = q.sh.geometry = g; if (old) setTimeout(() => old.dispose(), 500); }
  // what a shader needs: where this copy stands (A, B) and the numbers of its shape (T.yzw)
  nodes() { if (this.N) return this.N; const T = this.table.element(int(floor(attribute(this.tag, 'vec4').w.mul(127).add(.5)))), i = int(T.x).add(int(instanceIndex)), x = i.mod(W).mul(2), y = i.div(W); return this.N = { T, A: textureLoad(this.tex, ivec2(x, y)), B: textureLoad(this.tex, ivec2(x.add(1), y)) }; }
  group(mat) { const mk = s => { const m = new THREE.Mesh(this.geo, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = s; m.receiveShadow = !s; m.multi = { n: 0, starts: new Int32Array(128), counts: new Int32Array(128), inst: new Int32Array(128) }; if (s) m.layers.set(5); this.scene.add(m); return m; }, q = { herd: this, mat, mesh: mk(false), sh: mk(true), T: [] }; mat.userData.group = q; this.G.push(q); return q; }
  // a new shape. p: three numbers for the shader. only: seen by the shadow pass alone
  add(group, geo, { p = [0, 0, 0], cap = 32, only = false } = {}) {
    const P = geo.attributes, n = P[Object.keys(this.lay)[0]].count, I = geo.index, m = I ? I.count : n, id = this.T.length; if (id > 126) throw new Error('too many shapes'); if (this.nv + n > this.cv || this.ni + m > this.ci) { while (this.nv + n > this.cv) this.cv *= 2; while (this.ni + m > this.ci) this.ci *= 2; this.make(); }
    for (const k in this.lay) { const [t, w] = this.lay[k], s = KIND[t][1], a = this.arr[k], src = P[k], o = this.nv * w; if (!src) { if (k === this.tag) for (let i = 0; i < n; i++) a[o + i * w + 3] = id; continue; } const c = Math.min(w, src.itemSize); if (src.array.constructor === a.constructor && c === w && !src.isInterleavedBufferAttribute) a.set(src.array.subarray(0, n * w), o); else for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) { const v = src.getComponent(i, j); a[o + i * w + j] = s === 1 ? v : Math.round(Math.max(-1, Math.min(1, v)) * s); } if (k === this.tag) for (let i = 0; i < n; i++) a[o + i * w + 3] = id; const b = this.geo.attributes[k]; b.addUpdateRange(o, n * w); b.needsUpdate = true; }
    const ix = this.geo.index, J = ix.array; for (let i = 0; i < m; i++) J[this.ni + i] = (I ? I.getX(i) : i) + this.nv; ix.addUpdateRange(this.ni, m); ix.needsUpdate = true;
    const T = { id, group, start: this.ni * 4, count: m, n: 0, near: 0, only, p, A: { array: new Float32Array(cap * 4) }, B: { array: new Float32Array(cap * 4) }, cap }; this.tab[id].set(0, ...p); this.nv += n; this.ni += m; this.T.push(T); group.T.push(T); return T;
  }
  grow(T, n) { T.cap = n; for (const k of ['A', 'B']) { const a = new Float32Array(n * 4); a.set(T[k].array); T[k].array = a; } }
  flush() { if (!this.dirty) return; this.dirty = false; let c = 0; const D = this.data; for (const T of this.T) { if (!T.n) continue; if (c + T.n > this.max) T.n = Math.max(0, this.max - c); if (T.near > T.n) T.near = T.n; this.tab[T.id].x = c; const A = T.A.array, B = T.B.array; for (let i = 0, o = c * 8, k = 0; i < T.n; i++, k += 4) { D[o++] = A[k]; D[o++] = A[k + 1]; D[o++] = A[k + 2]; D[o++] = A[k + 3]; D[o++] = B[k]; D[o++] = B[k + 1]; D[o++] = B[k + 2]; D[o++] = B[k + 3]; } c += T.n; }
    if (c) this.tex.needsUpdate = true; for (const q of this.G) { const a = q.mesh.multi, b = q.sh.multi; a.n = b.n = 0; for (const T of q.T) { if (T.n && !T.only) { a.starts[a.n] = T.start; a.counts[a.n] = T.count; a.inst[a.n++] = T.n; } if (T.near) { b.starts[b.n] = T.start; b.counts[b.n] = T.count; b.inst[b.n++] = T.near; } } q.mesh.visible = a.n > 0; q.sh.visible = b.n > 0; } }
}
export const flushHerds = () => { for (const h of ALL) h.flush(); };
