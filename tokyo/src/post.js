// Frame pipeline: MRT scene pass -> GTAO -> screen-space reflections -> temporal upscale to full resolution -> sharpen -> light shafts -> bloom -> grade.
// The scene may be drawn at a reduced internal size, but the picture is always rebuilt at the full resolution of the screen.
import * as THREE from 'three/webgpu';
import { pass, mrt, output, normalView, metalness, roughness, velocity, vec2, vec3, vec4, float, uniform, sample, screenUV, packNormalToRGB, unpackRGBToNormal, mix, smoothstep, dot, saturate, renderOutput, luminance, max, min, length, rand, fract, sqrt, clamp, Fn, Loop, step, rtt } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js'; import { ssr } from 'three/addons/tsl/display/SSRNode.js'; import { taau } from 'three/addons/tsl/display/TAAUNode.js'; import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { U } from './materials.js'; import { grade } from './grade.js';
export function makePipeline(renderer, scene, camera, q, scale = 1) {
  const P = { exposure: uniform(1), sunUV: uniform(new THREE.Vector2(.5, .5)), shafts: uniform(0), under: uniform(0), fade: uniform(0), sharp: uniform(.16) }, sp = pass(scene, camera), need = q.ssr || q.ao, tg = { output, velocity }; if (need) tg.normal = packNormalToRGB(normalView); if (q.ssr) tg.mr = vec2(0, .8); const MR = mrt(tg); for (const k of ['normal', 'mr', 'velocity']) if (tg[k]) MR.setBlendMode(k, new THREE.BlendMode(THREE.MaterialBlending)); sp.setMRT(MR);
  for (const k of ['normal', 'mr']) if (tg[k]) sp.getTexture(k).type = THREE.UnsignedByteType;
  const col = sp.getTextureNode('output'), dep = sp.getTextureNode('depth'); let c = col.rgb, A = null, R = null, B = null; const parts = [];
  const nn = need ? sample(uv => unpackRGBToNormal(sp.getTextureNode('normal').sample(uv))) : null;
  if (q.ao) { const a = A = ao(dep, nn, camera); a.radius.value = 1.1; a.thickness.value = 1.2; a.distanceExponent.value = 1.4; parts.push(a); const at = a.getTextureNode(), ap = vec2(1).div(vec2(at.size())), S = (x, y) => at.sample(screenUV.add(ap.mul(vec2(x, y)))).r, v = S(.5, 1.5).add(S(-1.5, .5)).add(S(-.5, -1.5)).add(S(1.5, -.5)).mul(.25); c = c.mul(mix(1, v, smoothstep(2.2, .5, luminance(c)).mul(.85))); }
  if (q.ssr) { const m = sp.getTextureNode('mr'), r = R = ssr(col, dep, nn, { metalnessNode: m.r, roughnessNode: m.g, camera }); r.maxDistance.value = 70; r.thickness.value = .5; if (r.quality) r.quality.value = q.ssr > .6 ? .5 : .3; parts.push(r); c = c.add(r.rgb.min(vec3(3)).mul(m.r).mul(.85)); }
  if (need) { B = rtt(vec4(c, 1), null, null, { depthBuffer: false }); parts.push(B); }
  const T = taau(B || col, dep, sp.getTextureNode('velocity'), camera); parts.push(T); const t = T.getTextureNode(), px = vec2(1).div(vec2(t.size()));
  // contrast-adaptive sharpening in a compressed range, so bright lamps do not ring
  const hi = v => max(v.r, max(v.g, v.b)), sharp = Fn(() => { const S = (x, y) => { const v = max(t.sample(screenUV.add(px.mul(vec2(x, y)))).rgb, 0); return v.div(hi(v).add(1)); }, e = S(0, 0).toVar(), b = S(0, -1).toVar(), d = S(-1, 0).toVar(), f = S(1, 0).toVar(), h = S(0, 1).toVar(), mn = min(e, min(min(b, d), min(f, h))), mx = max(e, max(max(b, d), max(f, h))), w = sqrt(saturate(min(mn, mx.oneMinus()).div(max(mx, .0001)))).mul(P.sharp.negate()).toVar(), o = saturate(b.add(d).add(f).add(h).mul(w).add(e).div(w.mul(4).add(1))).toVar(); return o.div(max(hi(o).oneMinus(), .004)); })().toVar();
  let f = sharp; if (q.bloom) { const b = bloom(t, .22, .62, 1.05); parts.push(b); f = f.add(b.rgb); }
  if (q.shafts) { const sh = Fn(() => { const d = P.sunUV.sub(screenUV), a = vec3(0).toVar(), n = q.shafts, j = rand(screenUV.add(fract(U.t))); Loop(n, ({ i }) => { const u = screenUV.add(d.mul(float(i).add(j).div(n)).mul(.92)), z = dep.sample(u).r, sky = step(z, .0000008); a.addAssign(col.sample(u).rgb.min(vec3(3)).mul(sky).mul(float(1).sub(float(i).div(n)).mul(.7).add(.3))); }); return a.div(n); })(); f = f.add(sh.mul(P.shafts).mul(U.sunCol)); }
  const g = grade(f, P);
  const pp = new THREE.RenderPipeline(renderer); pp.outputColorTransform = false; pp.outputNode = vec4(clamp(g, 0, 1), 1);
  const set = s => { sp.setResolutionScale(s); if (B) B.setResolutionScale(s); if (A) A.resolutionScale = q.ao * s; if (R) R.resolutionScale = q.ssr * s; U.mip.value = Math.log2(s) - .35; P.sharp.value = s > .95 ? .11 : .11 + (1 - s) * .16; }; set(scale);
  return { render: () => { const s = window.TOKYO && window.TOKYO.spd; if (s) s.frame(); pp.render(); }, P, pass: sp, setScale: set, dispose: () => { for (const p of parts) p.dispose && p.dispose(); sp.dispose(); pp.dispose(); } };
}
