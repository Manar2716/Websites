// Keeps every frame short.
// 1. Things that never move are not rechecked each frame.
// 2. Something new (a car model, a shop interior, a street you just turned towards) may use only a few milliseconds of a frame;
//    the rest of it follows in the next frames, and its shaders are prepared in the background instead of stopping the picture.
// 3. Everything the city is made of is prepared once behind the loading screen.
import { renderGroup } from 'three/tsl';
export const shared = o => { for (const k in o) if (o[k] && o[k].setGroup) o[k].setGroup(renderGroup); return o; };
const versions = g => { let v = g.index ? g.index.version : 0; const A = g.attributes; for (const k in A) v += A[k].isInterleavedBufferAttribute ? A[k].data.version : A[k].version; return v; };
export function speed(r) {
  const N = r._nodes, P = r._pipelines, full = N.needsRefresh.bind(N), S = { on: true, live: false, jobs: null, budget: 6, left: 6, late: 0, wait: 0, behind: 0, stamp: 0, skipped: 0, done: 0, drawn: 0 };
  N.needsRefresh = ro => {
    const o = ro.object; if (!S.on || o.static !== true || ro.bundle) return full(ro);
    const st = ro.getNodeBuilderState(), id = N.getNodeFrameForRender(ro).renderId, v = versions(ro.geometry); ro._age = ro._stamp === S.stamp ? ro._age + 1 : 0; ro._stamp = S.stamp;
    const first = st._rid !== id || st._rc !== ro.context; if (first) { st._rid = id; st._rc = ro.context; }
    if (first || ro._age < 3 || ro._ver !== v || ro._mv !== ro.material.version || (ro._age + o.id) % 90 === 0) { ro._ver = v; ro._mv = ro.material.version; S.done++; return 2; } S.skipped++; return 0;
  };
  // something that was still waiting its turn has no buffers of its own yet: letting go of it must not free the ones it would have shared
  const D = r._bindings, drop = D.deleteForRender.bind(D); D.deleteForRender = ro => { if (D.get(ro).bindings === undefined) D.delete(ro); else drop(ro); };
  // shadows only need shape: one plain shader for everything solid, instead of one per surface
  const nodes = r._getShadowNodes.bind(r); r._getShadowNodes = m => { const c = nodes(m); if (c.colorNode && !(m.alphaTest > 0 && !m.solid) && !m.castShadowNode && !m.maskNode && !m.maskShadowNode && !m.alphaHash) c.colorNode = null; return c; };
  // graphics programs are compiled in the background; the object shows up when its program is ready
  const get = P.getForRender.bind(P), bin = []; P.getForRender = (ro, pr = null) => { if (!pr && !ro.object.isQuadMesh) { if (S.jobs) pr = S.jobs; else if (S.live) { pr = bin; bin.length = 0; } } return get(ro, pr); };
  r._renderObjectDirect = function (object, material, scene, camera, lightsNode, group, clip, pass) {
    const ro = this._objects.get(object, material, scene, camera, lightsNode, this._currentRenderContext, clip, pass); ro.drawRange = object.geometry.drawRange; ro.group = group; let t0 = 0;
    if (!ro._ok && S.live && !object.isQuadMesh) { if (S.left <= (object.userData.k ? -14 : 0)) { S.late++; return; } t0 = performance.now(); }
    const k = N.needsRefresh(ro); if (k === 2) { N.updateBefore(ro); this._geometries.updateForRender(ro); N.updateForRender(ro); this._bindings.updateForRender(ro); } else if (k === 1) { N.updateBefore(ro); N.updateForRender(ro); this._bindings.updateSharedForRender(ro); }
    P.updateForRender(ro); if (P.isReady(ro)) { S.drawn++; if (!object._seen) object._seen = 1; this.backend.draw(ro, this.info); if (k !== 0) N.updateAfter(ro); } else { ro._stamp = -1; S.wait++; } ro._ok = true; if (t0) S.left -= performance.now() - t0;
  };
  // large pictures go to the graphics card one per frame, before the person who wears them appears
  const Q = []; S.upload = L => Promise.all(L.filter(Boolean).map(t => new Promise(ok => { const e = { t, ok }; Q.push(e); setTimeout(() => { const i = Q.indexOf(e); if (i >= 0) { Q.splice(i, 1); ok(); } }, S.live ? 1200 : 0); })));
  S.frame = () => { if (S.live && Q.length && (S.stamp & 1)) { const e = Q.shift(); try { r.initTexture(e.t); } catch (x) { console.warn('picture', x.message); } e.ok(); } S.stamp++; S.left = S.budget; S.behind = S.late + S.wait; S.late = S.wait = 0; }; return S;
}
// has everything that is switched on in g really been on screen? Until then the simple version of a person or car stays, so that nobody disappears while the detailed one is being made
export function drawn(g) { if (g._done) return true; const r = drawn0(g); if (r) g._done = true; return r; } // once shown it stays: things added later must not bring the simple copy back
function drawn0(g) { if (g._ready) return true; const S = window.TOKYO && window.TOKYO.spd; if (!S || !S.live) return true; if (g._t0 === undefined || !g.visible) { g._t0 = S.stamp; return false; } if (S.stamp - g._t0 < 2) return false; let all = S.behind === 0 || S.stamp - g._t0 > 240; if (!all) { all = true; g.traverseVisible(m => { if (m.isMesh && !m._seen && m.layers.mask & 1) all = false; }); } return g._ready = all; }
// everything below o stays where it is
export const still = o => { o.traverse(m => { m.static = true; }); return o; };
/* Draw one of every kind of thing once, hidden things included, while the loading screen is up. */
export async function warm(G, step) {
  const { scene, pipe, spd: S } = G, seen = new Set(), L = [], sig = g => { let s = g.index ? 'i' : ''; for (const k in g.attributes) { const a = g.attributes[k]; s += k + a.itemSize + (a.normalized ? 'n' : '') + (a.array ? a.array.constructor.name[0] + a.array.BYTES_PER_ELEMENT : a.data ? a.data.stride + 's' + a.offset : ''); } return s; };
  scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || !m.isMaterial) return; const k = [m.id, sig(o.geometry), o.receiveShadow ? 1 : 0, o.castShadow ? 1 : 0, o.layers.mask, o.isSkinnedMesh ? 1 : 0, o.isInstancedMesh ? 1 : 0].join(); if (seen.has(k)) return; seen.add(k); L.push(o); });
  // a few at a time, with nothing else in the picture, so that the loading screen keeps moving; whatever the scene gains in the meantime stays
  const jobs = S.jobs = [], all = scene.children, lights = all.filter(o => o.isLight || !o.isMesh && !o.isGroup && !o.children.length), mine = new Set(all), copies = new Set(), put = c => { for (const o of scene.children) if (!mine.has(o) && !copies.has(o)) { mine.add(o); all.push(o); if (!o.isMesh && !o.isGroup) lights.push(o); } scene.children = c; }; S.live = false; const t0 = performance.now(); let t = t0, n = 3;
  for (let i = 0; i < L.length;) {
    const part = []; for (const o of L.slice(i, i + n)) { const g = o.geometry, c = Object.create(o); for (const [k, v] of Object.entries({ parent: null, children: [], visible: true, frustumCulled: false, matrixAutoUpdate: false, matrixWorldAutoUpdate: false, static: false, onBeforeRender() { }, onAfterRender() { } })) Object.defineProperty(c, k, { value: v, writable: true, configurable: true, enumerable: true }); if (Array.isArray(o.material) && !g.groups.length) Object.defineProperty(c, 'material', { value: o.material[0], writable: true, configurable: true }); c.parent = scene; copies.add(c); part.push(c); }
    put([...lights, ...part]); G.r._nodes.nodeFrame.update(); try { pipe.render(); } finally { put(all); } i += n; step && step(Math.min(1, i / L.length) * .8); await new Promise(q => setTimeout(q, 0)); const d = performance.now() - t; t += d; n = Math.max(1, Math.min(24, Math.round(n * Math.min(2, 90 / d))));
  }
  const t1 = performance.now(); step && step(.8, 'Waiting for the graphics card'); await Promise.race([Promise.all(jobs), new Promise(q => setTimeout(q, 15000))]); S.jobs = null; const t2 = performance.now(); step && step(.82, 'Placing the city');
  // then the city itself, street by street, so that its buffers and pictures do not all arrive in one frame
  t = performance.now(); for (let k = 40; k < all.length + 40; k += 40) { put([...new Set([...lights, ...all.slice(0, k)])]); G.r._nodes.nodeFrame.update(); try { pipe.render(); } finally { put(all); } step && step(.82 + .18 * Math.min(1, k / all.length)); await new Promise(q => setTimeout(q, 0)); } step && step(1); return { kinds: L.length, programs: jobs.length, build: t1 - t0, wait: t2 - t1, place: performance.now() - t2 };
}
