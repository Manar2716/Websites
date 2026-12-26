// The light way of drawing, for laptops and small graphics chips. Same city, same full resolution, far less work per pixel:
//  - one plain sun-and-sky light instead of the film-grade one, and lamps cost nothing while they are off
//  - surfaces read two pictures instead of eight, and rooms behind windows are only worked out where there is a window close by
//  - edges are smoothed by the graphics chip itself, so nothing smears or leaves trails when it moves
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, attribute, varying, texture, uniform, uniformArray, positionWorld, normalLocal, normalWorld, normalView, cameraPosition, positionViewDirection, diffuseColor, roughness, metalness, vec2, vec3, vec4, float, floor, fract, cos, mix, step, smoothstep, clamp, min, max, abs, dot, normalize, length, exp, pow, select, uv, mod, reflect, saturate, property, renderGroup, screenUV } from 'three/tsl';
import { U, TX, h21, h31, pool, withFog, shopRoom, facadeData, cutMask, toView, water, wetness } from './materials.js';
import { shared } from './fast.js'; import { grade } from './grade.js'; import { flushHerds } from './herd.js';
export const LITE = { on: false };
// what the sky lends to shaded sides and reflections; follows the time and weather (sky.js)
export const S = shared({ zen: uniform(new THREE.Color(.2, .35, .6)), hor: uniform(new THREE.Color(.7, .75, .85)), gnd: uniform(new THREE.Color(.2, .2, .2)), amb: uniform(1) });
// lamps that are on right now, nearest first: room lights, headlights inside cars, muzzle flashes, explosions
const LP = Array.from({ length: 6 }, () => new THREE.Vector4()), LC = Array.from({ length: 6 }, () => new THREE.Vector4()), lampP = uniformArray(LP, 'vec4').setGroup(renderGroup), lampC = uniformArray(LC, 'vec4').setGroup(renderGroup), lampN = uniform(0).setGroup(renderGroup);
const lamps = new Set(), v0 = new THREE.Vector3();
export function lamp(l) { if (LITE.on) { lamps.add(l); l.layers.set(31); } return l; }
export function litLamps(c) { if (!LITE.on) return; const L = []; for (const l of lamps) { if (!(l.intensity > .001)) continue; let p = l, vis = true; while (p) { if (!p.visible) { vis = false; break; } if (!p.parent && !p.isScene) vis = false; p = p.parent; } if (!vis) continue; l.getWorldPosition(v0); const d = v0.distanceTo(c) - l.distance; if (d < 60) L.push([d, l, v0.x, v0.y, v0.z]); } L.sort((a, b) => a[0] - b[0]); lampN.value = Math.min(6, L.length); for (let i = 0; i < lampN.value; i++) { const [, l, x, y, z] = L[i]; LP[i].set(x, y, z, l.distance || 30); LC[i].set(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity, 0); } }
// the sky in a given direction, as seen in glass and on wet streets
export const skyAt = d => { const y = saturate(d.y), c = mix(S.hor, S.zen, pow(y.mul(1.25).min(1), .48)); return mix(S.gnd, c, smoothstep(-.08, .02, d.y)); };
class Soft extends THREE.LightingModel {
  direct({ lightDirection, lightColor, reflectedLight, lightNode }) {
    const e = saturate(normalView.dot(lightDirection)).mul(lightColor).toVar(); reflectedLight.directDiffuse.addAssign(e.mul(diffuseColor.rgb).mul(metalness.oneMinus()).mul(1 / Math.PI));
    if (lightNode && lightNode.light && lightNode.light.isDirectionalLight) { const h = normalize(lightDirection.add(positionViewDirection)), nh = saturate(normalView.dot(h)), lh = saturate(lightDirection.dot(h)), a = roughness.mul(roughness).max(.004), a2 = a.mul(a), d = nh.mul(nh).mul(a2.sub(1)).add(1.00001); reflectedLight.directSpecular.addAssign(e.mul(a2.div(d.mul(d).mul(lh.mul(lh).max(.1)).mul(a.mul(4).add(2))).min(40)).mul(mix(vec3(.04), diffuseColor.rgb, metalness)).mul(1 / Math.PI)); }
  }
  indirect(b) {
    const { ambientOcclusion: ao, reflectedLight: R } = b.context, N = normalWorld, V = normalize(cameraPosition.sub(positionWorld)), nv = saturate(dot(N, V)), sideC = mix(S.hor, S.zen, .45), amb = mix(S.gnd, sideC, N.y.mul(.5).add(.5)).mul(S.amb);
    const L = vec3(0).toVar(); Loop({ start: 0, end: lampN.toInt(), type: 'int', condition: '<' }, ({ i }) => { const p = lampP.element(i), d = p.xyz.sub(positionWorld), l2 = dot(d, d), l = l2.sqrt(), w = saturate(l2.div(p.w.mul(p.w)).oneMinus()); L.addAssign(lampC.element(i).rgb.mul(saturate(dot(N, d.div(l)))).mul(w.mul(w)).div(l.pow(1.6).max(.05))); });
    const dif = diffuseColor.rgb.mul(metalness.oneMinus()); R.indirectDiffuse.addAssign(dif.mul(amb.mul(ao)).add(dif.mul(L).mul(1 / Math.PI)));
    // mirror part of glass, paint, water and metal
    const r0 = roughness.oneMinus(), f0 = mix(vec3(.04), diffuseColor.rgb, metalness), a4 = min(r0.mul(r0), nv.mul(-9.28).exp2()).mul(r0).add(roughness.mul(-.0275).add(.0425)), ab = vec2(-1.04, 1.04).mul(a4).add(vec2(roughness.mul(-.572).add(1.04), roughness.mul(.022).sub(.04)));
    R.indirectSpecular.addAssign(mix(skyAt(reflect(V.negate(), N)), sideC, smoothstep(.1, .75, roughness)).mul(S.amb).mul(ao).mul(f0.mul(ab.x).add(ab.y)));
  }
}
let done = false;
// bright lamps are squeezed into 0..1 while the edges are smoothed, so that the rim of a neon sign is as smooth as any other edge; the last pass opens them up again
const squeeze = c => c.div(max(c.r, max(c.g, c.b)).add(1));
export const open = c => c.div(max(max(c.r, max(c.g, c.b)).oneMinus(), .004));
export function useLite() { if (done) return; done = LITE.on = true; const N = THREE.NodeMaterial.prototype, setup = N.setup, out = N.setupOutput;
  N.setup = function (b) { if (this.mrtNode && b.renderer.getMRT() === null) this.mrtNode = null; return setup.call(this, b); };
  N.setupOutput = function (b, o) { o = out.call(this, b, o); return b.renderer.getRenderTarget() === LITE.rt && !this.raw ? vec4(squeeze(o.rgb), o.a) : o; };
  for (const C of [THREE.MeshStandardNodeMaterial, THREE.MeshPhysicalNodeMaterial, THREE.MeshLambertNodeMaterial, THREE.MeshPhongNodeMaterial]) { C.prototype.setupLightingModel = () => new Soft(); C.prototype.setupEnvironment = () => null; } }
// shadows: two or four looks at the shadow map, smoothed by the chip, instead of five turned ones per range
export const softShadow = Fn(({ depthTexture, shadowCoord, shadow }) => { const px = 1 / shadow.mapSize.x, at = (x, y) => texture(depthTexture, shadowCoord.xy.add(vec2(x * px, y * px))).compare(shadowCoord.z); return at(-.6, -.35).add(at(.6, .35)).mul(.5); });

// plain interpolated values, rounded again in the pixel: 'flat' values make Direct3D run an extra shader stage for every triangle
const flat = n => varying(n), whole = n => floor(varying(n).add(.5));
export function cityLite({ far = false, inside = false, cut = false } = {}) {
  const m = new THREE.MeshStandardNodeMaterial(), fa = whole(attribute('fa', 'vec4').mul(255)), lay = fa.x, seed = fa.y, lc = fa.w, u = uv(), P = positionWorld, N = normalize(normalLocal), isF = step(lay, 31.5);
  const raw = attribute('fa', 'vec4').mul(255).add(.5), fd = flat(texture(facadeData(), vec2(clamp(floor(raw.x), 0, 21).add(.5).div(64), .5)).level(0)), pal = flat(texture(TX.palette, vec2(floor(raw.z).add(.5).div(256), .5)).level(0).rgb), idx = whole(select(floor(raw.x).lessThan(31.5), clamp(floor(raw.x), 0, 21), clamp(floor(raw.x).sub(32), 0, 24).add(22)));
  const pE = property('vec3', 'cE'), pR = property('float', 'cR'), pN = property('vec3', 'cN'), pM = property('float', 'cM');
  m.colorNode = Fn(() => {
    const V0 = P.sub(cameraPosition).toVar(), dist = length(V0).toVar(), V = V0.div(dist).toVar(), c = texture(TX.ac, u).bias(U.mip).depth(idx.toInt()).rgb.toVar(), nm = texture(TX.an, u).bias(U.mip).depth(idx.toInt()).rgb.toVar(), glass = smoothstep(.55, .9, nm.z).mul(isF).toVar(), frame = smoothstep(.12, .3, nm.z).mul(isF).mul(glass.oneMinus()).toVar(), up = smoothstep(.75, .95, N.y).mul(isF.oneMinus()).toVar();
    const col = c.mul(mix(pal, vec3(1), frame)).toVar(); if (!inside) col.mulAssign(texture(TX.noise, vec2(P.x.add(P.z).mul(.013), P.y.mul(.017).add(seed.mul(.13)))).b.mul(.26).add(.87));
    pR.assign(mix(nm.z, mix(.82, fd.w, frame), isF)); pM.assign(step(abs(lay.sub(52)), .5).mul(.55).add(frame.mul(.35))); pE.assign(vec3(0));
    // the small relief of walls and floors, near you
    pN.assign(N); If(dist.lessThan(60).and(glass.lessThan(.5)), () => { const T = select(abs(N.y).greaterThan(.99), vec3(1, 0, 0), normalize(vec3(N.z.negate(), 0, N.x))), B = select(abs(N.y).greaterThan(.99), vec3(0, 0, 1), vec3(0, 1, 0)), k = smoothstep(60, 35, dist).mul(2); pN.assign(normalize(N.add(T.mul(nm.x.sub(.5).mul(k))).sub(B.mul(nm.y.sub(.5).mul(k))))); });
    if (!inside) If(U.wet.greaterThan(.01), () => { const d = U.wet.mul(smoothstep(.2, .7, N.y).mul(.75).add(.25)).mul(glass.oneMinus()); col.mulAssign(mix(1, .62, d.mul(mix(.55, 1, up)))); pR.mulAssign(mix(1, .38, d.mul(up.mul(.8).add(.2)))); }); if (!inside) col.assign(mix(col, vec3(.86, .88, .92), U.snow.mul(up)));
    // windows: the glass, whether the light is on, and the room behind it when you are close
    If(glass.greaterThan(.02), () => {
      const one = step(15.5, lay).mul(step(lay, 20.5)).toVar(), cells = vec2(mix(fd.z, 1, one), 2).toVar(), g = u.mul(cells).toVar(), id = floor(g).toVar(), f = fract(g).toVar(), h1 = h31(vec3(id, seed)).toVar(), h2 = h31(vec3(id.yx.add(17), seed)).toVar(), resi = step(abs(lc.sub(1)), .5);
      const pr = select(lc.lessThan(.5), 0, select(lc.lessThan(1.5), U.lit.x, select(lc.lessThan(2.5), U.lit.y, select(lc.lessThan(3.5), U.lit.z, U.lit.w)))), hg = h31(vec3(floor(id.x.div(4)), id.y, seed.add(3))), off = step(1.5, lc).mul(step(lc, 2.5)).add(step(3.5, lc)).mul(.82), on = step(mix(h1, hg, off), pr).mul(glass).toVar(), warm = mix(vec3(1, .70, .40), vec3(.86, .94, 1), step(mix(.72, .28, step(1.5, lc)), h31(vec3(seed, 0, id.y.mul(step(lc, 1.5))))));
      const room = vec3(.62).mul(h2.mul(.3).add(.72)).toVar(), lampK = float(1).toVar();
      If(dist.lessThan(mix(48, 80, one)), () => {
        const T = normalize(vec3(N.z.negate(), 0, N.x)), Sz = vec3(fd.x.div(cells.x), fd.y.mul(mix(.5, 1, one)), mix(4.6, 5.6, one)).toVar(), fy = mix(f.y, u.y, one), d = vec3(dot(V, T), V.y, dot(V, N).negate()).toVar(), p0 = vec3(f.x.mul(Sz.x), fy.mul(Sz.y), 0).toVar(), inv = vec3(1).div(max(abs(d), .0005)).toVar(), tx = select(d.x.greaterThan(0), Sz.x.sub(p0.x), p0.x).mul(inv.x), ty = select(d.y.greaterThan(0), Sz.y.sub(p0.y), p0.y).mul(inv.y).toVar(), tz = Sz.z.mul(inv.z).toVar(), tm = min(tx, min(ty, tz)).toVar(), H = p0.add(d.mul(tm)).div(Sz).toVar(), back = step(tz, tm.add(.001)).toVar(), top = step(ty, tm.add(.001)), ceil = top.mul(step(0, d.y)).toVar(), flr = top.mul(step(d.y, 0));
        const lampS = ceil.mul(step(abs(fract(H.z.mul(2)).sub(.5)), .16)).mul(step(abs(H.x.sub(.5)), .34)).toVar(), furn = back.mul(step(H.y, float(.22).add(h21(vec2(floor(H.x.mul(7)), h1.mul(50))).mul(.42)))), rc = mix(vec3(.72, .70, .66), vec3(.62, .68, .74), step(.5, h2)).mul(back.mul(.15).add(.72)).mul(ceil.mul(.25).add(1)).mul(flr.mul(-.45).add(1)).mul(furn.mul(-.55).add(1)).mul(H.z.mul(-.25).add(1)).toVar();
        const curt = step(h2, mix(.10, .55, resi)).mul(one.oneMinus()).mul(step(float(.25).add(h1.mul(.6)), f.x.sub(.5).abs().mul(2)).mul(resi).add(resi.oneMinus())); rc.assign(mix(rc, mix(vec3(.72, .67, .58), vec3(.62, .60, .56), h1), curt)); const keep = float(1).toVar();
        if (!inside && !far) If(one.greaterThan(.5), () => { const sh = shopRoom(p0, d, Sz, tm, H, back, mod(seed, 8), vec2(id.x, seed), one.mul(glass)).toVar(); rc.assign(mix(rc, sh.xyz, min(sh.w, 1))); keep.assign(step(1.5, sh.w).oneMinus()); });
        const nearK = smoothstep(mix(48, 80, one), mix(34, 60, one), dist); room.assign(mix(room, rc, nearK)); lampK.assign(mix(1, mix(.35, .95, h2).mul(mix(1, 1.25, one)).mul(lampS.mul(keep).mul(5).add(1)).div(.62), nearK));
      });
      pE.addAssign(room.mul(room).mul(1.25).mul(warm).mul(on).mul(.62).mul(lampK).mul(U.night.mul(1.05).add(mix(.08, .42, one)))); col.assign(mix(col, room.mul(.14), glass)); pR.assign(mix(pR, .045, glass)); pN.assign(normalize(mix(pN, N.add(vec3(h1.sub(.5), h2.sub(.5), h1.add(h2).sub(1)).mul(.012)), glass)));
    });
    If(lc.greaterThan(4.5), () => { const ce = step(lc, 5.5), panel = step(abs(fract(P.x.div(2.4)).sub(.5)), .30).mul(step(abs(fract(P.z.div(2.4)).sub(.5)), .045)), glow = step(5.5, lc).mul(select(lc.greaterThan(7.5), .32, select(lc.greaterThan(6.5), 1, U.night.mul(smoothstep(20, 420, dist).mul(.27).add(.03))))); pE.addAssign(vec3(1, .97, .90).mul(ce).mul(panel).mul(6)).addAssign(pal.mul(glow).mul(4)); });
    if (!inside) If(U.night.greaterThan(.01), () => { pE.addAssign(pool(P, N).mul(col).mul(U.night)); }); if (inside) pE.addAssign(col.mul(vec3(1, .95, .87)).mul(abs(N.y).mul(.08).add(.38)).mul(step(lc, 5.5)));
    return col;
  })(); m.emissiveNode = pE; m.roughnessNode = clamp(pR, .04, 1); m.metalnessNode = pM; m.normalNode = toView(pN); if (inside) m.aoNode = float(.22);
  if (far) { const tl = attribute('tl', 'float'), i = tl.sub(1), w = float(TX.loaded.image.width), hh = float(TX.loaded.image.height), lx = mod(i, w), lz = floor(i.div(w)), mk = texture(TX.loaded, vec2(lx.add(.5).div(w), lz.add(.5).div(hh))).level(0).r; m.positionNode = select(tl.greaterThan(.5).and(mk.greaterThan(.5)), vec3(0, -9000, 0), attribute('position', 'vec3')); }
  if (cut) m.maskNode = cutMask(P, N); m.side = THREE.FrontSide; m.shadowSide = THREE.FrontSide; return withFog(m);
}
export function groundLite(cut) {
  const m = new THREE.MeshStandardNodeMaterial(), fa = whole(attribute('fa', 'vec4').mul(255)), lay = fa.x, kerb = fa.y, P = positionWorld, N = normalize(normalLocal), q = P.xz.mul(.25), hq = P.xz.sub(U.holeC).div(U.holeS).add(.5), inH = step(max(abs(hq.x.sub(.5)), abs(hq.y.sub(.5))), .499), pE = property('vec3', 'gE'), pR = property('float', 'gR'), pN = property('vec3', 'gN');
  m.colorNode = Fn(() => {
    const l = lay.add(22).toInt(), dist = length(P.sub(cameraPosition)).toVar(), c1 = texture(TX.ac, q).bias(U.mip).depth(l).rgb, n1 = texture(TX.an, q).bias(U.mip).depth(l).rgb.toVar(), no = texture(TX.noise, P.xz.mul(.023)).toVar(), asph = step(lay, .5), c = c1.mul(no.r.mul(.34).add(no.g.mul(.16)).add(.75)).mul(mix(1, 2.1, asph)).toVar(); c.mulAssign(asph.mul(smoothstep(.60, .61, no.b)).mul(.22).add(1)); c.mulAssign(mix(vec3(1), vec3(1.45), kerb)); const k = smoothstep(90, 20, dist).mul(2), nn = vec2(n1.x.sub(.5), n1.y.sub(.5).negate()).mul(k).toVar(); pR.assign(n1.z);
    If(U.wet.greaterThan(.01), () => { const w = wetness(P, N), wk = select(lay.greaterThan(2.5).and(lay.lessThan(8.5)), .45, 1), damp = w.damp.mul(wk).toVar(), pud = w.pud.mul(wk).toVar(), rp = water(P, smoothstep(26, 7, dist)).toVar(); c.mulAssign(mix(1, .46, damp).mul(mix(1, .7, pud))); pR.assign(mix(mix(pR, pR.mul(.34).add(.04), damp), .035, pud)); nn.assign(mix(nn, rp.mul(.35), pud).add(rp.mul(.10).mul(damp))); });
    pN.assign(select(N.y.greaterThan(.5), normalize(vec3(nn.x, 1, nn.y).add(vec3(N.x, N.y.sub(1), N.z))), N)); const sn = U.snow.mul(asph.mul(-.6).add(1)); c.assign(mix(c, vec3(.86, .88, .92), sn)); pR.assign(clamp(mix(pR, .85, sn), .03, 1)); pE.assign(vec3(0)); If(U.night.greaterThan(.01), () => { pE.assign(pool(P, vec3(0)).mul(c).mul(U.night).mul(1.15)); }); return c;
  })(); m.roughnessNode = pR; m.metalnessNode = float(0); m.emissiveNode = pE; m.normalNode = toView(pN); if (cut) m.maskNode = inH.mul(texture(TX.hole, hq).level(0).r).lessThan(.5); return withFog(m);
}

/* The picture: the scene straight into one target with four samples per pixel, a small glow, and one finishing pass. Nothing is carried over from earlier frames. */
export function makeLite(renderer, scene, camera, q, scale = 1) {
  const P = { exposure: uniform(1), sunUV: uniform(new THREE.Vector2(.5, .5)), shafts: uniform(0), under: uniform(0), fade: uniform(0), sharp: uniform(0) }, size = new THREE.Vector2(); let k = scale;
  const rt = LITE.rt = new THREE.RenderTarget(16, 16, { samples: q.msaa ?? 4, type: q.f11 ? THREE.UnsignedInt101111Type : THREE.HalfFloatType, format: q.f11 ? THREE.RGBFormat : THREE.RGBAFormat, depthBuffer: true, generateMipmaps: false }); rt.texture.name = 'scene'; rt.resolveDepthBuffer = false;
  const T = (n, o = {}) => { const t = new THREE.RenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, ...o }); t.texture.name = n; return t; }, quad = new THREE.QuadMesh(), passes = [], all = [rt];
  const step_ = (to, node) => { const m = new THREE.NodeMaterial(); m.fragmentNode = node; m.depthTest = m.depthWrite = false; passes.push([to, m]); };
  const N = 4, D = [], Up = []; if (q.bloom) { for (let i = 0; i < N; i++) { D.push(T('glow' + i)); if (i < N - 1) Up.push(T('rise' + i)); } all.push(...D, ...Up);
    const four = (t, px, r) => { const s = (x, y) => t.sample(uvq.add(px.mul(vec2(x, y)))); return s(-r, -r).add(s(r, -r)).add(s(-r, r)).add(s(r, r)).mul(.25); }, uvq = uv(), tx = t => { const n = texture(t.texture); return [n, vec2(1).div(vec2(n.size(0)))]; };
    { const [t, px] = tx(rt), c = open(four(t, px, 1).rgb), l = max(c.r, max(c.g, c.b)); step_(D[0], vec4(c.mul(smoothstep(.95, 1.6, l)).min(24), 1)); }
    for (let i = 1; i < N; i++) { const [t, px] = tx(D[i - 1]); step_(D[i], vec4(four(t, px, 1).rgb, 1)); }
    for (let i = N - 2; i >= 0; i--) { const [a, pa] = tx(i === N - 2 ? D[N - 1] : Up[i + 1]), [b] = tx(D[i]); step_(Up[i], vec4(four(a, pa, .75).rgb.mul(.62).add(b.sample(uvq).rgb.mul(.5)), 1)); } }
  const t = texture(rt.texture, screenUV), px = vec2(1).div(vec2(t.size(0))); let c = t.rgb;
  if (scale < .97) { const S = (x, y) => t.sample(screenUV.add(px.mul(vec2(x, y)))).rgb, e = c, a = S(0, -1).add(S(0, 1)).add(S(1, 0)).add(S(-1, 0)).mul(.25); c = clamp(e.add(e.sub(a).mul(.35)), 0, .996); }
  let f = open(c); if (q.bloom) f = f.add(texture(Up[0].texture, screenUV).rgb.mul(.17)); f = grade(f, P); const pp = new THREE.RenderPipeline(renderer); pp.outputColorTransform = false; pp.outputNode = vec4(clamp(f, 0, 1), 1);
  const fit = () => { renderer.getDrawingBufferSize(size); const w = Math.round(size.x * k), h = Math.round(size.y * k); if (rt.width === w && rt.height === h) return; rt.setSize(w, h); let a = w, b = h; for (let i = 0; i < D.length; i++) { a = Math.max(2, a / (i ? 2 : 4) | 0); b = Math.max(2, b / (i ? 2 : 4) | 0); D[i].setSize(a, b); if (Up[i]) Up[i].setSize(a, b); } };
  U.mip.value = -.2;
  return { P, pass: { renderTarget: rt }, setScale: s => { k = s; }, render() {
    const G = window.TOKYO; if (G && G.spd) G.spd.frame(); fit(); LITE.rt = rt; litLamps(camera.position); flushHerds(); if (G && G.w && G.w.land) G.w.land.flush(G.w.tiles.values(), G.w.sky); const tm = renderer.toneMapping, cs = renderer.outputColorSpace, was = renderer.getRenderTarget(); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setRenderTarget(rt); renderer.render(scene, camera); for (const [to, m] of passes) { renderer.setRenderTarget(to); quad.material = m; quad.render(renderer); } renderer.setRenderTarget(was); renderer.toneMapping = tm; renderer.outputColorSpace = cs; pp.render();
  }, dispose() { for (const x of all) x.dispose(); for (const [, m] of passes) m.dispose(); pp.dispose(); } };
}
