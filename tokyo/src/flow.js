// Sends a picture to the graphics card in one go.
// The browser spends far more time on many small orders than on a few big ones, above all on laptops. So nothing is sent while the scene is walked through:
// every draw is written on a list; at the end of the pass all numbers travel in one block, draws that share a shader are put together, and only then the card is told to draw.
import * as THREE from 'three/webgpu';
const { DynamicDrawUsage } = THREE;
export function flow(r) {
  const B = r.backend, gl = B.gl, st = B.state; if (!gl || !B.isWebGLBackend && r.backend.isWebGPUBackend) return null;
  const AL = Math.max(4, gl.getParameter(gl.UNIFORM_BUFFER_OFFSET_ALIGNMENT) / 4), CH = 16384, UB = gl.UNIFORM_BUFFER, VB = gl.ARRAY_BUFFER, MD = B.extensions.get('WEBGL_multi_draw'), F = { on: true, passes: 0, draws: 0, calls: 0, uni: 0 };
  const small = b => (b.isUniformsGroup || b.isUniformBuffer) && b.buffer && b.buffer.byteLength <= 65536 && b.buffer.BYTES_PER_ELEMENT === 4, mine = a => a.isInstancedBufferAttribute === true && a.usage === DynamicDrawUsage && a.array.constructor === Float32Array;
  const stack = []; let P = null, epoch = 0;
  const Pass = () => ({ L: [], n: 0, u: new Float32Array(CH), un: 0, ub: [], last: [], iv: new Float32Array(8192), in: 0, ib: gl.createBuffer(), ver: 0, rank: new Map(), order: [] });
  const grow = (a, n) => { let l = a.length; while (l < n) l *= 2; const b = new Float32Array(l); b.set(a); return b; };
  // where the numbers of one uniform block lie in this pass; the same numbers are sent once
  const put = (b, pos) => {
    if (b._fp === P && b._fe === P.ver && b._fc === b._fv) return b._fo; const a = b.buffer, n = a.length, L = P.last[pos], u = P.u; b._fp = P; b._fe = P.ver; b._fc = b._fv;
    if (L !== undefined && L[1] === n) { const o = L[0]; let i = 0; while (i < n && (u[o + i] === a[i])) i++; if (i === n) return b._fo = o; }
    const need = Math.ceil(n / AL) * AL; let o = P.un; if ((o / CH | 0) !== ((o + need - 1) / CH | 0)) o = Math.ceil(o / CH) * CH; if (o + need > u.length) P.u = grow(u, o + need); P.u.set(a.constructor === Float32Array ? a : new Float32Array(a.buffer, a.byteOffset, n), o); P.un = o + need; if (L !== undefined) { L[0] = o; L[1] = n; } else P.last[pos] = [o, n]; return b._fo = o;
  };
  const inst = (a, n) => { if (a._fp === P && a._fe === P.ver && a._fn >= n) return a._fo; const k = n * a.itemSize, o = P.in; if (o + k > P.iv.length) P.iv = grow(P.iv, o + k); const src = a.array; if (k === src.length) P.iv.set(src, o); else P.iv.set(src.subarray(0, k), o); P.in = o + k; a._fp = P; a._fe = P.ver; a._fn = n; return a._fo = o; };
  const b0 = B.beginRender.bind(B), f0 = B.finishRender.bind(B), ua0 = B.updateAttribute.bind(B), ub0 = B.updateBinding.bind(B), cu0 = B.createUniformBuffer.bind(B), du0 = B.destroyUniformBuffer.bind(B);
  B.updateAttribute = a => { const b = B.getBufferAttribute(a); if (mine(b)) { b.clearUpdateRanges(); B.get(b).version = b.version; return; } ua0(a); };
  B.updateBinding = b => { if (small(b)) b._fv = (b._fv | 0) + 1; else ub0(b); };
  B.createUniformBuffer = b => { if (small(b)) { b._fv = (b._fv | 0) + 1; B.get(b).bufferGPU = null; } else cu0(b); };
  B.destroyUniformBuffer = b => { if (B.get(b).bufferGPU) du0(b); else B.delete(b); };
  B.updateBindings = group => { for (const b of group.bindings) { if (b.isUniformsGroup || b.isUniformBuffer) { if (small(b)) b._fv = (b._fv | 0) + 1; else { gl.bindBuffer(UB, B.get(b).bufferGPU); gl.bufferData(UB, b.buffer, gl.DYNAMIC_DRAW); } } else if (b.isSampledTexture) { const { textureGPU, glTextureType } = B.get(b.texture), m = B.get(b); m.textureGPU = textureGPU; m.glTextureType = glTextureType; } } };
  B.beginRender = c => { stack.push(P); const d = B.get(c); P = d.flow || (d.flow = Pass()); P.n = P.un = P.in = 0; P.last.length = 0; P.ver = ++epoch; P.rank.clear(); };
  B.finishRender = c => { b0(c); try { play(); } finally { f0(c); P = stack.pop() || null; } };
  B.draw = ro => {
    const { object, material, pipeline } = ro, dp = ro.getDrawParameters(); if (dp === null) return; const M = object.multi; if (M && !M.n) return;
    const q = P.L[P.n] || (P.L[P.n] = { u: [], t: [], d: [] }); q.i = P.n++; q.prog = B.get(pipeline).programGPU; const ix = ro.getIndex(), at = ro.getAttributes(); q.vao = B.vertexArrayUtils.getVAO(ro, at, ix);
    let nu = 0, nt = 0, nd = 0; for (const g of ro.getBindings()) for (const b of g.bindings) { if (b.isUniformsGroup || b.isUniformBuffer) { if (small(b)) { q.u[nu * 3] = null; q.u[nu * 3 + 1] = put(b, nu); q.u[nu * 3 + 2] = b.buffer.byteLength; } else { q.u[nu * 3] = B.get(b).bufferGPU; q.u[nu * 3 + 1] = 0; q.u[nu * 3 + 2] = 0; } nu++; } else if (b.isSampledTexture) { const m = B.get(b); q.t[nt * 2] = m.glTextureType; q.t[nt * 2 + 1] = m.textureGPU; nt++; } }
    q.nu = nu; q.nt = nt; q.count = dp.vertexCount; q.inst = dp.instanceCount; q.first = dp.firstVertex; if (ix !== null) { q.first *= ix.array.BYTES_PER_ELEMENT; q.type = B.get(ix).type; } else q.type = 0;
    for (let i = 0; i < at.length; i++) { const a = at[i]; if (a.isInstancedBufferAttribute && !a.isInterleavedBufferAttribute && mine(a)) { q.d[nd * 3] = i; q.d[nd * 3 + 1] = a.itemSize; q.d[nd * 3 + 2] = inst(a, dp.instanceCount); nd++; } } q.nd = nd;
    q.m = material; q.side = material.side; q.tp = material.transparent; q.late = material.transparent || object.renderOrder !== 0; q.cw = object.isMesh && object.matrixWorld.determinantAffine() < 0; q.clip = ro.hardwareClippingPlanes; q.mode = object.isPoints ? gl.POINTS : object.isLineSegments ? gl.LINES : object.isLine ? gl.LINE_STRIP : material.wireframe ? gl.LINES : gl.TRIANGLES; q.obj = object; q.mrt = ro.context.mrt; q.tx = ro.context.textures;
    if (M) { q.multi = M.n; q.ms = M.starts; q.mc = M.counts; q.mi = M.inst || null; } else q.multi = 0;
  };
  const S = new Int32Array(4096), C = new Int32Array(4096), uo = [], ul = []; let ubufs = [];
  const same = (a, b) => { if (a.prog !== b.prog || a.vao !== b.vao || a.m !== b.m || a.side !== b.side || a.cw !== b.cw || a.type !== b.type || a.nd || b.nd || a.inst > 1 || b.inst > 1 || a.nu !== b.nu || a.nt !== b.nt) return false; for (let i = a.nu * 3 - 1; i >= 0; i--) if (a.u[i] !== b.u[i]) return false; for (let i = a.nt * 2 - 1; i >= 0; i--) if (a.t[i] !== b.t[i]) return false; return true; };
  function play() {
    const n = P.n, L = P.L, O = P.order; F.passes++; F.draws += n; O.length = n; if (!n) return;
    // solid things: everything with the same shader together, in the order in which the shaders first appear (nearest things first)
    for (let i = 0; i < n;) { let j = i; if (!L[i].late) { P.rank.clear(); while (j < n && !L[j].late) { const q = L[j]; let k = P.rank.get(q.prog); if (k === undefined) P.rank.set(q.prog, k = P.rank.size); q.key = k * 65536 + j; O[j++] = q; } if (j - i > 2) { const part = O.slice(i, j).sort((a, b) => a.key - b.key); for (let k = 0; k < part.length; k++) O[i + k] = part[k]; } } else O[j] = L[j++]; i = j; }
    // all numbers in one go
    for (let o = 0, k = 0; o < P.un; o += CH, k++) { const b = P.ub[k] || (P.ub[k] = gl.createBuffer()); gl.bindBuffer(UB, b); gl.bufferData(UB, P.u, gl.DYNAMIC_DRAW, o, Math.min(CH, P.un - o)); } F.uni += P.un * 4;
    if (P.in) { gl.bindBuffer(VB, P.ib); gl.bufferData(VB, P.iv, gl.DYNAMIC_DRAW, 0, P.in); } uo.length = 0; ubufs = P.ub;
    for (let i = 0; i < n; i++) {
      const q = O[i], m = q.m, s0 = m.side, t0 = m.transparent;
      for (let k = 0; k < q.nu; k++) { const own = q.u[k * 3], o = q.u[k * 3 + 1], l = q.u[k * 3 + 2]; if (own !== null) { gl.bindBufferBase(UB, k, own); uo[k] = -1; } else if (uo[k] !== o || ul[k] !== l) { gl.bindBufferRange(UB, k, ubufs[o / CH | 0], (o % CH) * 4, l); uo[k] = o; ul[k] = l; } }
      for (let k = 0; k < q.nt; k++) st.bindTexture(q.t[k * 2], q.t[k * 2 + 1], gl.TEXTURE0 + k);
      if (s0 !== q.side) m.side = q.side; if (t0 !== q.tp) m.transparent = q.tp; st.setMaterial(m, q.cw, q.clip); if (m.side !== s0) m.side = s0; if (m.transparent !== t0) m.transparent = t0; if (q.mrt !== null && q.tx !== null) st.setMRTBlending(q.tx, q.mrt, m); st.useProgram(q.prog); st.setVertexState(q.vao);
      if (q.nd) { gl.bindBuffer(VB, P.ib); for (let k = 0; k < q.nd; k++) gl.vertexAttribPointer(q.d[k * 3], q.d[k * 3 + 1], gl.FLOAT, false, 0, q.d[k * 3 + 2] * 4); }
      F.calls++; const type = q.type; if (q.multi) { if (q.mi !== null) { if (MD) MD.multiDrawElementsInstancedWEBGL(q.mode, q.mc, 0, type, q.ms, 0, q.mi, 0, q.multi); else for (let k = 0; k < q.multi; k++) gl.drawElementsInstanced(q.mode, q.mc[k], type, q.ms[k], q.mi[k]); let c = 0; for (let k = 0; k < q.multi; k++) c += q.mc[k] * q.mi[k]; r.info.update(q.obj, c, 1); continue; } if (MD) MD.multiDrawElementsWEBGL(q.mode, q.mc, 0, type, q.ms, 0, q.multi); else for (let k = 0; k < q.multi; k++) gl.drawElements(q.mode, q.mc[k], type, q.ms[k]); let c = 0; for (let k = 0; k < q.multi; k++) c += q.mc[k]; r.info.update(q.obj, c, 1); continue; }
      if (q.inst > 1 || q.nd) { if (type) gl.drawElementsInstanced(q.mode, q.count, type, q.first, q.inst); else gl.drawArraysInstanced(q.mode, q.first, q.count, q.inst); r.info.update(q.obj, q.count, q.inst); continue; }
      if (type && MD && i + 1 < n && same(q, O[i + 1])) { let k = 0; do { S[k] = O[i].first; C[k++] = O[i].count; r.info.update(q.obj, O[i].count, 1); i++; } while (i < n && k < 4096 && same(q, O[i])); i--; MD.multiDrawElementsWEBGL(q.mode, C, 0, type, S, 0, k); continue; }
      if (type) gl.drawElements(q.mode, q.count, type, q.first); else gl.drawArrays(q.mode, q.first, q.count); r.info.update(q.obj, q.count, 1);
    }
    st.currentBoundBufferBases = {}; gl.bindBuffer(VB, null); for (let i = 0; i < n; i++) { const q = L[i]; q.obj = q.m = null; }
  }
  return F;
}
