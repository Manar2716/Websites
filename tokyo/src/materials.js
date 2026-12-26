// All surface shaders, written in TSL so one source compiles to WGSL and GLSL.
import * as THREE from 'three/webgpu';
import { Fn, If, attribute, varying, texture, uniform, positionWorld, positionLocal, positionGeometry, normalLocal, cameraPosition, cameraViewMatrix, vec2, vec3, vec4, float, floor, fract, sin, cos, mix, step, smoothstep, clamp, min, max, abs, dot, normalize, length, exp, pow, select, uv, time, mrt, sign, cross, fwidth, instanceIndex, mod, reflect, frontFacing, saturate, uniformArray, Loop, bool , renderGroup } from 'three/tsl'; import { shared } from './fast.js'; import { LITE } from './lite.js';

export const U = { // global state driven by time and weather
  night: uniform(0), wet: uniform(0), rain: uniform(0), wind: uniform(.4), lit: uniform(new THREE.Vector4(.3, .3, .6, .3)), lmC: uniform(new THREE.Vector2()), lmS: uniform(384), snow: uniform(0),
  holeC: uniform(new THREE.Vector2(1e6, 1e6)), holeS: uniform(128), sunDir: uniform(new THREE.Vector3(0, 1, 0)), sunCol: uniform(new THREE.Color(1, 1, 1)), hour: uniform(12), sig: uniform(new THREE.Vector4()), t: uniform(0), under: uniform(0), cutN: uniform(0), topY: uniform(-1e4), fog: uniform(new THREE.Vector4(.00012, 60, 0, 0)), fogCol: uniform(new THREE.Color(.6, .7, .8)), fogSun: uniform(new THREE.Color(1, .8, .6)), amb: uniform(1), cam: uniform(new THREE.Vector3()), mip: uniform(-.35)
};
shared(U);
export const CUT = { a: Array.from({ length: 12 }, () => new THREE.Vector4()), b: Array.from({ length: 12 }, () => new THREE.Vector4()) }; // centre x,z + axis · half length, half depth, y0, y1
const cutA = uniformArray(CUT.a, 'vec4').setGroup(renderGroup), cutB = uniformArray(CUT.b, 'vec4').setGroup(renderGroup);
export const TX = {}; // textures filled in by textures.js
const h21 = p => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453)), h31 = p => fract(sin(dot(p, vec3(127.1, 311.7, 74.7))).mul(43758.5453));
export { h21, h31 };
export const toView = n => cameraViewMatrix.mul(vec4(n, 0)).xyz;
// pooled night light: rgb = light, a = ground height
const poolAt = (p, n) => { const q = p.xz.add(n.xz.mul(1.4)).sub(U.lmC).div(U.lmS).add(.5), s = texture(TX.light, q).level(0), edge = smoothstep(.5, .42, max(abs(q.x.sub(.5)), abs(q.y.sub(.5)))), dy = p.y.sub(s.a), fall = exp(max(dy.sub(2), 0).mul(-.16)).mul(smoothstep(-3.5, -.8, dy)); const l = s.rgb.div(s.rgb.mul(.42).add(1)); return l.mul(.62).mul(fall).mul(edge); };
const poolIf = Fn(([p, n]) => { const o = vec3(0).toVar(); If(U.night.greaterThan(.01), () => { o.assign(poolAt(p, n)); }); return o; });
export const pool = (p, n) => LITE.on ? poolIf(p, n) : poolAt(p, n); // by day the lamps are not even looked up
// aerial perspective: distance and height fog with sun in-scatter
export const fogged = Fn(([c, p]) => { const v = p.sub(cameraPosition), d = length(v), dir = v.div(d), hy = max(p.y.add(cameraPosition.y).mul(.5), 0), dens = U.fog.x.mul(exp(hy.div(U.fog.y).negate())), f = exp(d.mul(dens).negate()).oneMinus(), s = pow(saturate(dot(dir, U.sunDir)), 10); return mix(c, U.fogCol.add(U.fogSun.mul(s)), saturate(f)); });
const fogOut = m => { m.fog = false; m.outputNode = null; };
export const withFog = m => { const s = m.setupOutput; m.setupOutput = function (b, o) { o = vec4(fogged(o.rgb, positionWorld), o.a); return s.call(this, b, o); }; return m; };

const FD = [[6.4, 6, 2, .8], [6.4, 6, 2, .8], [6.4, 6.2, 2, .75], [6.4, 6.2, 2, .75], [6.4, 7, 2, .7], [6.4, 7, 2, .85], [6.4, 7, 2, .45], [6.4, 7.4, 2, .6], [6.4, 7.6, 2, .5], [6, 8, 4, .3], [7.2, 8.4, 4, .25], [6.4, 8, 4, .6], [7.2, 8.4, 1, .5], [6.8, 6.4, 2, .65], [6.4, 8, 2, .85], [6.4, 7, 2, .9], [6.4, 4, 2, .4], [6.4, 4, 2, .5], [8, 5, 4, .35], [6.4, 3, 2, .8], [6.4, 4, 2, .7], [6.4, 6, 2, .5]];
let fdTex; export const facadeData = () => { if (!fdTex) { const a = new Float32Array(64 * 4); FD.forEach((r, i) => a.set(r, i * 4)); fdTex = new THREE.DataTexture(a, 64, 1, THREE.RGBAFormat, THREE.FloatType); fdTex.needsUpdate = true; } return fdTex; };
export const water = Fn(([p, k]) => { // rain ripples + drifting micro waves -> normal xz
  const q = p.xz.mul(1.9), t = U.t, r = vec2(0).toVar(); for (let i = 0; i < 2; i++) { const g = q.mul(1 + i * .7).add(i * 3.7), c = floor(g), f = fract(g).sub(.5), h = h21(c.add(i * 9)), a = fract(t.mul(1.1).add(h)), o = vec2(h21(c.add(1.3)), h21(c.add(5.1))).sub(.5).mul(.6), d = f.sub(o), l = length(d), w = sin(l.sub(a.mul(.5)).mul(62)).mul(smoothstep(.07, 0, abs(l.sub(a.mul(.5))))).mul(a.oneMinus()); r.addAssign(d.div(l.add(.001)).mul(w)); } return r.mul(U.rain).mul(k); });
const wetAt = (p, n) => { const a = texture(TX.noise, p.xz.mul(.021)).r, b = texture(TX.noise, p.xz.mul(.13)).g, pud = smoothstep(.55, .64, a.mul(.75).add(b.mul(.25)).add(U.wet.mul(.13)).sub(.06)).mul(smoothstep(.3, .8, U.wet)).mul(smoothstep(.93, .99, n.y)); return { damp: U.wet.mul(smoothstep(.2, .7, n.y).mul(.75).add(.25)), pud }; };
const wetIf = Fn(([p, n]) => { const o = vec2(0).toVar(); If(U.wet.greaterThan(.01), () => { const w = wetAt(p, n); o.assign(vec2(w.damp, w.pud)); }); return o; });
export const wetness = (p, n) => { if (!LITE.on) return wetAt(p, n); const o = wetIf(p, n).toVar(); return { damp: o.x, pud: o.y }; };

// what you see through a shop window: shelves, clothes, a restaurant with guests, or screens. Returns the colour; w = 1 on the back wall, 2 on something standing in the room
const hue = h => cos(vec3(0, 2.1, 4.2).add(h.mul(6.283))), box = (x, y, x0, x1, y0, y1) => step(x0, x).mul(step(x, x1)).mul(step(y0, y)).mul(step(y, y1));
export const shopRoom = Fn(([p0, d, S, tm, H, back, kind, key, use]) => {
  const out = vec4(0).toVar(), dist = length(positionWorld.sub(cameraPosition)).toVar();
  If(use.greaterThan(.3).and(kind.lessThan(3.5)).and(dist.lessThan(75)), () => {
    const x = H.x.mul(S.x), y = H.y.mul(S.y), c = vec3(0).toVar(), hit = back.toVar(), k0 = step(kind, .5), k1 = step(abs(kind.sub(1)), .5), k2 = step(abs(kind.sub(2)), .5), k3 = step(2.5, kind);
    // back wall
    const row = floor(y.div(.46)), rf = fract(y.div(.46)), gx = floor(x.mul(1.5).add(h21(vec2(row, key.y)).mul(3))), cx = floor(x.mul(7)), g1 = h31(vec3(gx, row, key.y.add(key.x))), g2 = h31(vec3(cx, row, key.y));
    const shelf = mix(mix(vec3(.24, .23, .22), mix(vec3(.80, .78, .72), vec3(.60).add(hue(g1).mul(.22)), step(.3, fract(g1.mul(7.7)))).mul(g2.mul(.45).add(.70)), step(rf, g2.mul(.28).add(.55)).mul(step(.08, fract(x.mul(7))))), vec3(.84, .82, .78), step(rf, .08));
    const w0 = mix(shelf, vec3(.86, .87, .86), step(2.3, y));
    const rail = step(1.25, y), ry = y.sub(rail.mul(1.12)), grp = floor(x.div(1.05)), gi = floor(x.div(.07)), h3 = h31(vec3(grp, rail, key.y.add(key.x.mul(3)))), h4 = h31(vec3(gi, rail, key.y)), cl = mix(vec3(h3.mul(.7).add(.14)), vec3(.42).add(hue(h3.mul(1.7)).mul(.22)), step(.45, fract(h3.mul(5.3)))).mul(h4.mul(.4).add(.72)).mul(fract(x.div(.07)).mul(.35).add(.72));
    const w1 = mix(mix(vec3(.88, .85, .80), cl, box(fract(x.div(1.05)), ry, .06, .94, h3.mul(.25).add(.18), 1.04).mul(step(y, 2.3))), vec3(.50).add(hue(h31(vec3(floor(x.div(2.1)), 7, key.y))).mul(.28)).mul(y.mul(.18).add(.45)), box(fract(x.div(2.1)), y, .22, .78, 2.45, 3.4));
    const tz = fract(x.div(.27)), th = h31(vec3(floor(x.div(.27)), 3, key.y)), w2 = mix(mix(vec3(.36, .22, .13).mul(step(.06, fract(x.div(.16))).mul(.3).add(.72)), vec3(.86, .78, .62), step(1.12, y)), mix(vec3(.95, .90, .70), vec3(.16, .10, .08), box(tz, fract(y.mul(9)), .42, .60, .25, .9)), box(tz, y, .16, .84, 1.5, th.mul(.2).add(2.05)).mul(step(.22, th)));
    const sc = vec2(x.div(1.07), y.sub(.85).div(.68)), sh = h31(vec3(floor(sc), key.y.add(key.x))), on3 = box(fract(sc.x), fract(sc.y), .06, .94, .07, .93).mul(step(.85, y)).mul(step(y, 2.89)), w3 = mix(vec3(.17, .18, .20), vec3(.62).add(hue(sh.add(fract(sc.x).mul(.18)).add(U.t.mul(.03))).mul(.42)).mul(1.25), on3);
    c.assign(w0.mul(k0).add(w1.mul(k1)).add(w2.mul(k2)).add(w3.mul(k3)).mul(.94));
    // things standing in the middle of the room
    const put = (z, f) => { const t = float(z).div(max(d.z, .01)); If(t.lessThan(tm).and(d.z.greaterThan(.02)), () => { const q = p0.add(d.mul(t)); f(q.x, q.y); }); }, set = (col, a) => { c.assign(mix(c, col, a)); hit.assign(max(hit, a.mul(2))); };
    put(3.1, (X, Y) => {
      const m0 = box(fract(X.div(2.133)), Y, .10, .90, 0, 1.36), r = floor(Y.div(.34)), a1 = h31(vec3(floor(X.mul(1.9)), r, key.y.add(9))), a2 = h31(vec3(floor(X.mul(8)), r, key.y.add(4)));
      const s0 = mix(mix(vec3(.80, .78, .72), vec3(.60).add(hue(a1).mul(.24)), step(.25, fract(a1.mul(7.1)))).mul(a2.mul(.45).add(.68)), vec3(.88, .87, .84), max(step(fract(Y.div(.34)), .10), step(1.30, Y)));
      const m1 = box(fract(X.div(2.133)), Y, .16, .84, .42, 1.34), b1 = h31(vec3(floor(X.div(2.133)), 5, key.y.add(key.x))), b2 = h21(vec2(floor(X.div(.08)), key.y)), s1 = mix(vec3(.45).add(hue(b1).mul(.20)), vec3(b1.mul(.6).add(.2)), step(.5, fract(b1.mul(3.7)))).mul(b2.mul(.4).add(.7)).mul(fract(X.div(.08)).mul(.35).add(.75));
      const m3 = box(fract(X.div(2.133)), Y, .08, .92, 0, .86), dv = box(fract(X.div(.42)), Y, .22, .78, .87, 1.10), s3 = mix(vec3(.90, .90, .88).mul(step(.80, Y).mul(.35).add(.65)), vec3(.62).add(hue(h21(vec2(floor(X.div(.42)), key.y))).mul(.4)).mul(1.2), dv);
      set(s0, m0.mul(k0)); set(s1, m1.mul(k1)); set(s3, max(m3, dv.mul(box(fract(X.div(2.133)), Y, .10, .90, 0, 2))).mul(k3));
    });
    // guests at tables
    const guests = z => put(z, (X, Y) => {
      const u = X.div(.8).add(z), i = floor(u), a = h31(vec3(i, key.y, key.x.add(z))), b = h21(vec2(i, key.y.add(z))), px = fract(u).sub(.5).mul(.8), here = step(.42, a).mul(k2), sway = sin(U.t.mul(b.add(.6)).add(b.mul(40))).mul(.02);
      const hx = px.sub(sway), hy = Y.sub(1.20), head = step(hx.mul(hx).mul(1.35).add(hy.mul(hy)), .0135), body = step(px.mul(px).div(.046).add(Y.sub(.70).mul(Y.sub(.70)).div(.13)), 1).mul(step(.5, Y));
      set(mix(vec3(h21(vec2(b, 3)).mul(.55).add(.16)), vec3(.40).add(hue(b).mul(.075)), step(.45, fract(b.mul(9)))), body.mul(here)); set(mix(vec3(.78, .60, .48).mul(a.mul(.5).add(.55)), vec3(.14, .10, .08), max(step(.035, hy), step(.5, b))), head.mul(here));
      set(vec3(.48, .30, .18), max(box(fract(X.div(1.6)), Y, .04, .96, .69, .75), box(fract(X.div(1.6)), Y, .47, .53, 0, .7)).mul(k2));
    });
    guests(3.9); guests(1.8);
    // people looking around in the shops
    put(2.2, (X, Y) => {
      const u = X.div(3.2), i = floor(u), a = h31(vec3(i, key.y, key.x.add(11))), px = fract(u).sub(.5).mul(3.2).sub(sin(U.t.mul(.13).mul(a.add(.5)).add(a.mul(40))).mul(.8)), here = step(.45, a).mul(k2.oneMinus()), hy = Y.sub(1.60);
      const legs = step(abs(px), .15).mul(step(.02, abs(px))).mul(step(Y, .9)), body = step(px.mul(px).div(.050).add(Y.sub(1.12).mul(Y.sub(1.12)).div(.14)), 1).mul(step(.82, Y)), head = step(px.mul(px).mul(1.35).add(hy.mul(hy)), .0135);
      set(vec3(.16, .18, .24), legs.mul(here)); set(mix(vec3(a.mul(.5).add(.15)), vec3(.42).add(hue(a.mul(3)).mul(.08)), step(.5, fract(a.mul(17)))), body.mul(here)); set(mix(vec3(.74, .57, .46), vec3(.13, .10, .08), max(step(.03, hy), step(.6, fract(a.mul(5))))), head.mul(here));
    });
    const fade = smoothstep(75, 55, dist); out.assign(vec4(c.mul(H.z.mul(-.10).add(1)), hit.mul(fade)));
  }); return out;
});

// openings in walls and floors: doors of rooms you can enter, stairs down to stations
export const cutMask = (P, N) => Fn(() => { const keep = float(1).toVar(); If(length(P.sub(cameraPosition)).lessThan(130), () => { Loop(U.cutN.toInt(), ({ i }) => { const a = cutA.element(i), b = cutB.element(i), r = P.xz.sub(a.xy), q = vec2(dot(r, a.zw), r.y.mul(a.z).sub(r.x.mul(a.w))); keep.mulAssign(step(abs(q.x), b.x).mul(step(abs(q.y), b.y)).mul(step(b.z, P.y)).mul(step(P.y, b.w)).oneMinus()); }); const hq = P.xz.sub(U.holeC).div(U.holeS).add(.5), h = texture(TX.hole, hq).level(0).r; keep.mulAssign(step(.55, h).mul(step(h, .75)).mul(step(.6, abs(N.y))).mul(step(P.y, U.topY)).oneMinus()); }); return keep.greaterThan(.5); })();
/* one material for buildings, structures, interiors: layers 0-21 facades, 32+ generic */
export function cityMaterial({ far = false, inside = false } = {}) {
  const m = new THREE.MeshStandardNodeMaterial(); const fa = floor(attribute('fa', 'vec4').mul(255).add(.5)), lay = fa.x, seed = fa.y, tint = fa.z, lc = fa.w, u = uv();
  const P = positionWorld, N = normalize(normalLocal), isF = step(lay, 31.5), flat = smoothstep(.7, .8, abs(N.y));
  const lf = clamp(lay, 0, 21), lg = clamp(lay.sub(32), 0, 24), fd = texture(facadeData(), vec2(lf.add(.5).div(64), .5)).level(0);
  const cF = texture(TX.fc, u).bias(U.mip).depth(lf.toInt()), nF = texture(TX.fn, u).bias(U.mip).depth(lf.toInt()), cG = texture(TX.gc, u).bias(U.mip).depth(lg.toInt()), nG = texture(TX.gn, u).bias(U.mip).depth(lg.toInt());
  const c = mix(cG, cF, isF).rgb, nm = mix(nG, nF, isF), T = normalize(mix(vec3(N.z.negate(), 0, N.x), vec3(1, 0, 0), step(.99, abs(N.y)))), B = normalize(cross(T, N)).mul(select(N.y.greaterThan(.99), -1, 1)), B2 = select(abs(N.y).greaterThan(.99), vec3(0, 0, 1), vec3(0, 1, 0));
  const nx = nm.x.mul(2).sub(1), ny = nm.y.mul(2).sub(1).negate(), nW = normalize(T.mul(nx).add(B2.mul(ny)).add(N.mul(max(float(1).sub(nx.mul(nx)).sub(ny.mul(ny)), .05).sqrt())));
  const glass = smoothstep(.55, .9, nm.z).mul(isF), frame = smoothstep(.12, .3, nm.z).mul(isF).mul(glass.oneMinus());
  const pal = texture(TX.palette, vec2(tint.add(.5).div(256), .5)).level(0).rgb, wall = c.mul(mix(pal, vec3(1), frame));
  // rooms behind the glass
  const one = select(lay.greaterThan(15.5).and(lay.lessThan(20.5)), 1, 0), cells = vec2(mix(fd.z, 1, one), 2), g = u.mul(cells), id = floor(g), f = fract(g), h1 = h31(vec3(id, seed)), h2 = h31(vec3(id.yx.add(17), seed)), hB = fract(seed.mul(.61803)), V = normalize(P.sub(cameraPosition)), S = vec3(fd.x.div(cells.x), fd.y.mul(mix(.5, 1, one)), mix(4.6, 5.6, one)), fy = mix(f.y, u.y, one);
  const d = vec3(dot(V, T), V.y, dot(V, N).negate()), p0 = vec3(f.x.mul(S.x), fy.mul(S.y), 0), inv = vec3(1).div(max(abs(d), .0005)), tx = select(d.x.greaterThan(0), S.x.sub(p0.x), p0.x).mul(inv.x), ty = select(d.y.greaterThan(0), S.y.sub(p0.y), p0.y).mul(inv.y), tz = S.z.mul(inv.z), tm = min(tx, min(ty, tz)), H = p0.add(d.mul(tm)).div(S);
  const back = step(tz, tm.add(.001)), ceil = step(ty, tm.add(.001)).mul(step(0, d.y)), flr = step(ty, tm.add(.001)).mul(step(d.y, 0)), lamp = ceil.mul(step(abs(fract(H.z.mul(2)).sub(.5)), .16)).mul(step(abs(H.x.sub(.5)), .34));
  const furn = back.mul(step(H.y, float(.22).add(h21(vec2(floor(H.x.mul(7)), h1.mul(50))).mul(.42)))).mul(step(h21(vec2(floor(H.x.mul(7)), h2.mul(31))), .72));
  // the back wall of a shop: boards with goods of different heights in groups of one colour, a plain wall above
  const sy = H.y.mul(6.6), sr = floor(sy), sf = fract(sy), sxg = H.x.mul(S.x).mul(1.5).add(h31(vec3(sr, id.x, seed)).mul(3)), sx = sxg.mul(4.2), si = floor(sx), sg = h31(vec3(floor(sxg), sr, seed.add(5))), sh = h31(vec3(si, sr, seed)), near1 = smoothstep(34, 14, length(P.sub(cameraPosition))), goods = mix(vec3(.74, .70, .62), vec3(.60).add(cos(vec3(0, 2.1, 4.2).add(sg.mul(6.283))).mul(.21)), step(.35, fract(sg.mul(7.7)))).mul(mix(1, sh.mul(.5).add(.72), near1)), gap = smoothstep(.0, .10, fract(sx)).mul(smoothstep(1, .90, fract(sx))).mul(near1).add(near1.oneMinus()), tall = smoothstep(.02, -.02, sf.sub(sh.mul(.30).add(.52))), board = smoothstep(.09, .07, sf), item = mix(mix(vec3(.20, .19, .18), goods, tall.mul(gap.mul(.55).add(.45))), vec3(.80, .77, .72), board), shopS = back.mul(step(.5, one)).mul(smoothstep(.70, .69, H.y)), rc = mix(vec3(.72, .70, .66), vec3(.62, .68, .74), step(.5, h2)).mul(back.mul(.15).add(.72)).mul(ceil.mul(.25).add(1)).mul(flr.mul(-.45).add(1)).mul(furn.mul(-.62).add(1)).mul(H.z.mul(-.25).add(1)), rcS0 = mix(rc, item, shopS.mul(.92)), kind = mod(seed, 8), shop = inside ? vec4(0) : shopRoom(p0, d, S, tm, H, back, kind, vec2(id.x, seed), one.mul(glass)), rcS = mix(mix(rcS0, rc, step(3.5, kind).mul(one)), shop.xyz, min(shop.w, 1));
  const resi = step(abs(lc.sub(1)), .5), curt = step(h2, mix(.10, .55, resi)).mul(one.oneMinus()).mul(step(float(.25).add(h1.mul(.6)), f.x.sub(.5).abs().mul(2)).mul(resi).add(resi.oneMinus())), cc = mix(vec3(.72, .67, .58), vec3(.62, .60, .56), h1), room = mix(rcS, cc, curt);
  const pr = select(lc.lessThan(.5), 0, select(lc.lessThan(1.5), U.lit.x, select(lc.lessThan(2.5), U.lit.y, select(lc.lessThan(3.5), U.lit.z, U.lit.w)))), flo = h21(vec2(id.y, seed)), hg = h31(vec3(floor(id.x.div(4)), id.y, seed.add(3))), on = step(mix(mix(h1, hg, step(1.5, lc).mul(step(lc, 2.5)).add(step(3.5, lc)).mul(.82)), flo, select(lc.greaterThan(1.5).and(lc.lessThan(2.5)), .55, .15)), pr).mul(glass), warm = mix(vec3(1, .70, .40), vec3(.86, .94, 1), step(mix(.72, .28, step(1.5, lc)), h31(vec3(seed, id.x.mul(.0), id.y.mul(step(lc, 1.5)))))), power = mix(.35, .95, h2).mul(mix(1, 1.25, one)).mul(lamp.mul(step(1.5, shop.w).oneMinus()).mul(5).add(1));
  const far1 = smoothstep(260, 90, length(P.sub(cameraPosition))), roomE = mix(vec3(.62), room, far1), litE = roomE.mul(roomE).mul(1.25).mul(warm).mul(on).mul(mix(.62, power, far1.mul(.8).add(.2))).mul(U.night.mul(1.05).add(mix(.08, .42, one)));
  const wt = wetness(P, N), up = smoothstep(.75, .95, N.y).mul(float(1).sub(isF)), mac = texture(TX.noise, vec2(P.x.add(P.z).mul(.013), P.y.mul(.017).add(seed.mul(.13)))).b.mul(.26).add(.87);
  let col = mix(wall.mul(mix(mac, 1, inside ? 1 : 0)), room.mul(.14), glass); if (!inside) col = col.mul(mix(1, .62, wt.damp.mul(glass.oneMinus()).mul(mix(.55, 1, up)))); col = mix(col, vec3(.86, .88, .92), U.snow.mul(up));
  const lr = nG.z, r0 = mix(lr, mix(mix(.82, fd.w, frame), .045, glass), isF); const metal = step(abs(lay.sub(52)), .5).mul(.55).add(frame.mul(.35)); const ro = inside ? r0 : mix(r0, r0.mul(.38), wt.damp.mul(up.mul(.8).add(.2)).mul(glass.oneMinus()));
  m.colorNode = col; m.roughnessNode = clamp(ro, .04, 1); m.metalnessNode = metal; m.normalNode = toView(mix(nW, normalize(N.add(vec3(h1.sub(.5), h2.sub(.5), hB.sub(.5)).mul(.012))), glass));
  const ce = step(4.5, lc).mul(step(lc, 5.5)), panel = step(abs(fract(P.x.div(2.4)).sub(.5)), .30).mul(step(abs(fract(P.z.div(2.4)).sub(.5)), .045)), glow = step(5.5, lc).mul(select(lc.greaterThan(7.5), .32, select(lc.greaterThan(6.5), 1, U.night.mul(smoothstep(20, 420, length(P.sub(cameraPosition))).mul(.27).add(.03)))));
  const amb = inside ? vec3(0) : pool(P, N).mul(col).mul(U.night).mul(1.0);
  m.emissiveNode = litE.add(amb).add(vec3(1, .97, .90).mul(ce).mul(panel).mul(6)).add(pal.mul(glow).mul(4));
  m.envMapIntensity = 1; const pol = glass.mul(.0);
  m.mrtNode = mrt({ mr: vec2(up.mul(wt.damp).mul(inside ? 0 : .7).mul(step(50.5, lay.add(18.5))), clamp(ro, .04, 1)) });
  if (far) { const tl = attribute('tl', 'float'), idx = tl.sub(1), w = float(TX.loaded.image.width), hh = float(TX.loaded.image.height), lx = mod(idx, w), lz = floor(idx.div(w)), mk = texture(TX.loaded, vec2(lx.add(.5).div(w), lz.add(.5).div(hh))).level(0).r; m.positionNode = select(tl.greaterThan(.5).and(mk.greaterThan(.5)), vec3(0, -9000, 0), positionLocal); }
  if (inside) { m.aoNode = float(.22); m.emissiveNode = m.emissiveNode.add(col.mul(vec3(1, .95, .87)).mul(abs(N.y).mul(.08).add(.38)).mul(step(lc, 5.5))); }
  if (!inside && !far) m.maskNode = cutMask(P, N);
  m.side = THREE.FrontSide; m.shadowSide = THREE.FrontSide; return withFog(m);
}
export function glassMaterial(o = .10) { const m = pane0(o); m.pane = 1; return m; }
function pane0(o) { const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: .04, metalness: 0, side: THREE.DoubleSide }); m.colorNode = vec3(.20, .25, .26); m.opacityNode = float(o); m.mrtNode = mrt({ mr: vec4(0), normal: vec4(0), velocity: vec4(0) }); return withFog(m); }
export function groundMaterial() {
  const m = new THREE.MeshStandardNodeMaterial(), fa = floor(attribute('fa', 'vec4').mul(255).add(.5)), lay = fa.x, kerb = fa.y, P = positionWorld, N = normalize(normalLocal), q = P.xz.mul(.25);
  const hq = P.xz.sub(U.holeC).div(U.holeS).add(.5), inH = step(max(abs(hq.x.sub(.5)), abs(hq.y.sub(.5))), .499);
  const l = lay.toInt(), dist = length(P.sub(cameraPosition)), far = smoothstep(30, 130, dist);
  const c1 = texture(TX.gc, q).bias(U.mip).depth(l).rgb, c2 = texture(TX.gc, q.mul(.173).add(vec2(.31, .77))).bias(U.mip).depth(l).rgb, n1 = texture(TX.gn, q).bias(U.mip).depth(l), org = step(abs(lay.sub(4.5)), 3).mul(.7).add(.12);
  const no = texture(TX.noise, P.xz.mul(.011)), no2 = texture(TX.noise, P.xz.mul(.09)), mac = no.r.mul(.34).add(no2.g.mul(.16)).add(.75); const asph = step(lay, .5); let c = mix(c1, c2, far.mul(org).add(org.mul(.35))).mul(mac).mul(mix(1, 2.1, asph)); const patch = asph.mul(smoothstep(.60, .61, no.g)); c = c.mul(patch.mul(.22).add(1)).mul(mix(vec3(1), vec3(1.45), kerb)); // resurfaced patches and pale kerb granite
  const nx = n1.x.mul(2).sub(1), ny = n1.y.mul(2).sub(1).negate(), w = wetness(P, N), rp = water(P, 1), wb = vec2(sin(P.x.mul(1.7).add(U.t)), cos(P.z.mul(1.9).add(U.t.mul(1.2)))).mul(.006).mul(U.wind);
  const nn = mix(vec2(nx, ny).mul(far.mul(-.6).add(1)), rp.mul(.35).add(wb), w.pud).add(rp.mul(.10).mul(w.damp)), nW = normalize(vec3(nn.x, 1, nn.y).add(vec3(N.x, N.y.sub(1), N.z)));
  const wetK = select(lay.greaterThan(2.5).and(lay.lessThan(8.5)), .45, 1), damp = w.damp.mul(wetK), pud = w.pud.mul(wetK), col = c.mul(mix(1, .46, damp)).mul(mix(1, .7, pud)), sn = U.snow.mul(smoothstep(.35, .6, no2.r.add(U.snow.mul(.5)))).mul(asph.mul(-.6).add(1));
  const r = mix(mix(n1.z, n1.z.mul(.34).add(.04), damp), .035, pud);
  m.colorNode = mix(col, vec3(.86, .88, .92), sn); m.maskNode = inH.mul(texture(TX.hole, hq).level(0).r).lessThan(.5); m.roughnessNode = clamp(mix(r, .85, sn), .03, 1); m.metalnessNode = float(0); m.normalNode = toView(mix(nW, N, step(N.y, .5)));
  m.emissiveNode = pool(P, vec3(0)).mul(col).mul(U.night).mul(1.15); m.mrtNode = mrt({ mr: vec2(clamp(damp.mul(.55).add(pud.mul(.5)).mul(step(.5, N.y)), 0, 1), clamp(r, .03, 1)) });
  return withFog(m);
}
export function waterMaterial() {
  const m = new THREE.MeshStandardNodeMaterial(), P = positionWorld, t = U.t, n = (s, v) => texture(TX.noise, P.xz.mul(s).add(v.mul(t))).xy.sub(.5), far = smoothstep(900, 40, length(P.sub(cameraPosition)));
  const w = n(.021, vec2(.004, .0025)).mul(.5).add(n(.067, vec2(-.009, .006)).mul(.6)).add(n(.23, vec2(.02, -.016)).mul(.5)).mul(U.wind.mul(.16).add(.05)).mul(far.mul(.7).add(.3)).add(water(P, .35));
  m.colorNode = mix(vec3(.018, .040, .042), vec3(.045, .075, .062), texture(TX.noise, P.xz.mul(.004)).r); m.roughnessNode = mix(.16, .07, far); m.metalnessNode = float(0); m.normalNode = toView(normalize(vec3(w.x, 1, w.y))); m.emissiveNode = pool(P, vec3(0)).mul(.02).mul(U.night);
  m.mrtNode = mrt({ mr: vec2(.95, .06) }); m.ior = 1.33; return withFog(m);
}
export function farGroundMaterial() { // coarse terrain with the baked map; punched out where tiles are loaded
  const m = new THREE.MeshStandardNodeMaterial(), P = positionWorld, q = uv(), c = texture(TX.map, q).rgb, L = texture(TX.loaded, vec2(q.x, q.y)).level(0).r, wa = smoothstep(.06, .14, c.b.sub(c.r)), n = texture(TX.noise, P.xz.mul(.03)).r;
  m.colorNode = Fn(() => { L.greaterThan(.5).discard(); return mix(c.mul(n.mul(.4).add(.5)), vec3(.02, .045, .05), wa); })(); m.roughnessNode = mix(.92, .12, wa); m.normalNode = toView(normalize(normalLocal)); const gl = texture(TX.noise, P.xz.mul(.19)).g; m.emissiveNode = vec3(1, .72, .42).mul(smoothstep(.62, .8, gl)).mul(U.night).mul(.16).mul(wa.oneMinus());
  m.mrtNode = mrt({ mr: vec2(0, .9) }); return withFog(m);
}
export function markMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), fa = attribute('fa', 'vec4'), P = positionWorld, a = texture(TX.mark, uv()).bias(U.mip), hq = P.xz.sub(U.holeC).div(U.holeS).add(.5), wear = texture(TX.noise, P.xz.mul(.31)).g.mul(.6).add(texture(TX.gc, P.xz.mul(.25)).bias(U.mip).depth(TX.g0 || 0).r.mul(1.6)), w = wetness(P, normalize(normalLocal)), dec = step(fa.w, .5), md = length(P.sub(cameraPosition)), zeb = step(fa.w, .9).mul(step(.6, fa.w)).mul(smoothstep(16, 48, md)).mul(.5);
  const cw = mix(mix(fa.rgb.mul(.80).mul(smoothstep(.12, .34, wear).mul(.4).add(.6)), vec3(.075), zeb), a.rgb, dec);
  m.colorNode = Fn(() => { a.a.lessThan(.5).discard(); step(wear, smoothstep(34, 12, md).mul(.15)).mul(dec.oneMinus()).greaterThan(.5).discard(); texture(TX.hole, hq).level(0).r.greaterThan(.5).discard(); return cw.mul(mix(1, .72, w.damp)); })();
  m.roughnessNode = mix(mix(.62, .25, w.damp), .035, w.pud); m.normalNode = toView(normalize(normalLocal)); m.emissiveNode = pool(P, vec3(0)).mul(cw).mul(U.night).mul(.9); m.mrtNode = mrt({ mr: vec2(w.damp.mul(.55).add(w.pud.mul(.45)), mix(.3, .035, w.pud)) }); return withFog(m);
}
export function signMaterial(under = false) { // lit signs and animated screens from the canvas atlas
  const m = new THREE.MeshStandardNodeMaterial(), fa = floor(attribute('fa', 'vec4').mul(255).add(.5)), P = positionWorld, c = texture(TX.sign, uv()).bias(U.mip), ph = fract(fa.x.mul(.618)), fl = step(.985, ph).mul(step(.7, fract(sin(floor(U.t.mul(14))).mul(91.7)))).oneMinus(), big = step(1.5, fa.y);
  const sc = sin(U.t.mul(.5).add(ph.mul(6.28)).add(uv().y.mul(20))).mul(.12).add(1); m.colorNode = c.rgb.mul(.55); m.roughnessNode = float(.35); m.emissiveNode = c.rgb.mul(under ? float(1.5) : U.night.mul(2.1).add(.10).mul(big.mul(.5).add(1)).mul(fl).mul(mix(1, sc, big))).add(under ? vec3(0) : pool(P, normalize(normalLocal)).mul(c.rgb).mul(U.night).mul(.3)); m.mrtNode = mrt({ mr: vec2(0, .5) }); return withFog(m);
}
export function wireMaterial() { const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = vec3(.012, .013, .015).add(U.fogCol.mul(.03)); m.side = THREE.DoubleSide; m.mrtNode = mrt({ mr: vec2(0, 1) }); return withFog(m); }

/* instanced props: iA = x,y,z,rot · iB = scale,seed,-,-  ; vertex colour = albedo, .a = kind (0 plain, 1 emissive at night, 2 always, 3 leaf, 4 metal) */
export function propMaterial(o = {}) {
  const m = new THREE.MeshStandardNodeMaterial(), H = o.herd ? o.herd.nodes() : null, A = H ? H.A : attribute('iA', 'vec4'), B = H ? H.B : attribute('iB', 'vec4'), C = attribute('color', 'vec4'), bit = H && o.uber ? k => varying(step(.5, fract(floor(H.T.w.div(k)).mul(.5)))) : null, gl1 = bit ? varying(H.T.y) : o.glow ?? 7, gl2 = bit ? varying(H.T.z) : o.glow2 ?? 3, c = cos(A.w), s = sin(A.w), rot = v => vec3(v.x.mul(c).sub(v.z.mul(s)), v.y, v.x.mul(s).add(v.z.mul(c)));
  let p = bit ? positionGeometry.mul(mix(vec3(B.x), vec3(1, 1, B.x), step(3.5, H.T.w))).add(vec3(0, positionGeometry.x.mul(B.x).mul(B.z), 0)) : positionGeometry.mul(o.stretch ? vec3(1, 1, 1) : B.x); if (o.stretch) p = vec3(p.x, p.y, p.z.mul(B.x)); if (o.pitch) p = vec3(p.x, p.y.add(p.x.mul(B.z)), p.z); let w = rot(p).add(A.xyz);
  if (o.wind) { const k = max(positionGeometry.y.sub(1.6), 0).mul(.022).mul(U.wind), ph = A.x.mul(.13).add(A.z.mul(.11)), sw = sin(U.t.mul(1.3).add(ph)).add(sin(U.t.mul(2.9).add(ph.mul(2.3))).mul(.4)), fl = sin(U.t.mul(6.5).add(positionGeometry.x.mul(5)).add(positionGeometry.z.mul(4)).add(ph)).mul(step(2.5, C.a.mul(8))).mul(.028).mul(U.wind); w = w.add(vec3(sw.mul(k).add(fl), fl.mul(.6), sw.mul(k).mul(.6).add(fl))); }
  if (o.flag) { const z = max(positionGeometry.z.sub(.03), 0), ph = A.x.mul(.7).add(A.z.mul(.9)), k = U.wind.mul(.75).add(.28), wv = sin(U.t.mul(4.6).add(ph).sub(z.mul(o.flag > 1 ? 3.2 : 6.5)).add(positionGeometry.y.mul(1.4))).add(sin(U.t.mul(7.7).add(ph).sub(z.mul(5)).sub(positionGeometry.y.mul(2.3))).mul(.35)); w = w.add(rot(vec3(wv.mul(z).mul(o.flag > 1 ? .20 : .32).mul(k), z.mul(z).mul(-.10), wv.mul(wv).mul(z).mul(-.05)))); }
  m.positionNode = w; const nw = varying(normalize(rot(normalLocal))), kind = floor(varying(C.a).mul(8).add(.5)), P = positionWorld, sd = varying(B.y), col0 = varying(C.rgb);
  let col = col0; if (o.vary || bit) { const k = col.mul(varying(fract(B.y.mul(7.13))).mul(.45).add(.75)).mul(vec3(1, 1, 1).add(vec3(varying(fract(B.y.mul(3.7))).sub(.5), 0, varying(fract(B.y.mul(9.1))).sub(.5)).mul(.22))); col = bit ? mix(col, k, bit(2)) : k; } if (o.hue || bit) { const hu = varying(fract(B.y.mul(5.77))), nz = varying(fract(B.y.mul(13.1))), neu = mix(vec3(1.02), mix(vec3(.42, .44, .46), vec3(.045, .048, .055), step(.72, nz)), step(.42, nz)), hv = select(hu.lessThan(.25), vec3(.42, .03, .03), select(hu.lessThan(.5), vec3(.03, .09, .28), select(hu.lessThan(.72), vec3(.34, .42, .40), vec3(.45, .36, .20)))); col = mix(col, col.mul(mix(neu, hv, step(.74, varying(fract(B.y.mul(29.7)))))), step(4.5, kind).mul(step(kind, 5.5)).mul(bit ? bit(1) : 1)); }
  if (o.flag === 1) { const k = step(4.5, kind).mul(step(kind, 5.5)); col = mix(col, texture(TX.sign, vec2(floor(varying(fract(B.y.mul(3.3))).mul(31.99)).add(uv().x.mul(.92).add(.04)).div(32), uv().y.mul(.248).add(.251))).level(1).rgb.mul(.85), k); }
  const tx = o.leaf ? texture(TX.leaf, uv()) : null; const leaf = step(2.5, kind).mul(step(kind, 3.5)), em = step(.5, kind).mul(step(kind, 1.5)), al = step(1.5, kind).mul(step(kind, 2.5)), me = step(3.5, kind).mul(step(kind, 4.5));
  if (o.leaf) { col = mix(col, col.mul(tx.rgb.mul(1.7)), leaf); m.alphaTest = .42; m.opacityNode = mix(1, tx.a, leaf); }
  if (o.bark) col = mix(col, texture(TX.gc, uv().mul(vec2(1, 2))).bias(U.mip).depth(21 + (TX.g0 || 0)).rgb.mul(.9), leaf.oneMinus()); if (o.map) { const q = texture(TX.prop, uv()); col = col.mul(q.rgb); }
  const w1 = wetness(P, vec3(0, 1, 0)), n1 = o.leaf ? normalize(mix(nw, vec3(0, 1, 0), leaf.mul(.35))) : nw; m.colorNode = col.mul(mix(1, .75, w1.damp)); m.roughnessNode = mix(mix(.72, .32, me), .3, w1.damp.mul(.5)); m.metalnessNode = me.mul(.7); m.normalNode = toView(o.leaf ? n1 : n1.mul(o.double ? select(frontFacing, 1, -1) : 1));
  let e = col.mul(em.mul(U.night).mul(gl1).add(al.mul(gl2))).add(pool(P, nw).mul(col).mul(U.night).mul(o.leaf ? .34 : .9)); if (o.sss) e = e.add(col.mul(U.sunCol).mul(pow(saturate(dot(normalize(P.sub(cameraPosition)), U.sunDir)), 3)).mul(leaf).mul(.09));
  if (o.signal) { const ps = floor(varying(floor(B.y.mul(32))).add(.5)), ax = mod(ps, 2), off = floor(ps.div(2)).mul(5.3), scr = step(29.5, ps), ct = mod(U.t, 60), c0 = mod(U.t.add(off).add(ax.mul(30)), 60), cyc = select(scr.greaterThan(.5), o.signal === 2 ? mod(ct.add(20), 60) : select(mod(ct.sub(ax.mul(20)).add(60), 60).lessThan(16), 0, select(mod(ct.sub(ax.mul(20)).add(60), 60).lessThan(19), 25, 40)), c0), st = select(cyc.lessThan(24), 0, select(cyc.lessThan(27), 1, 2)), id = floor(col0.b.mul(10).add(.5)), lens = step(6.5, kind), on = step(abs(id.sub(o.signal === 2 ? select(cyc.lessThan(24), select(cyc.greaterThan(18).and(fract(U.t.mul(2)).lessThan(.5)), 9, 0), 2) : st)), .5), cl = select(id.lessThan(.5), vec3(.05, 1, .55), select(id.lessThan(1.5), vec3(1, .62, .05), vec3(1, .08, .04))); m.colorNode = mix(col0, cl.mul(.12), lens); e = mix(e, cl.mul(on).mul(9), lens); }
  m.emissiveNode = e; if (LITE.on && o.leaf) { m.aoNode = mix(1, .62, leaf); m.alphaToCoverage = true; } if (o.double) m.side = THREE.DoubleSide; m.mrtNode = mrt({ mr: vec2(0, .6) }); return withFog(m);
}
