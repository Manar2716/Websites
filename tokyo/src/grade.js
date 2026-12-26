// The last look of the picture, shared by both ways of drawing: exposure, film curve, warm lights and cool shadows, a soft darker rim.
import * as THREE from 'three/webgpu';
import { vec2, vec3, vec4, mix, smoothstep, renderOutput, luminance, length, rand, fract, screenUV } from 'three/tsl';
import { U } from './materials.js';
export function grade(f, P) {
  f = f.mul(P.exposure); let g = renderOutput(vec4(f, 1), THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace).rgb; // grade in display space
  const l = luminance(g); g = mix(vec3(l), g, 1.06); g = g.sub(.5).mul(1.04).add(.51); g = g.add(vec3(-.004, .000, .008).mul(l.oneMinus())).add(vec3(.018, .006, -.014).mul(l));
  const vg = smoothstep(.95, .28, length(screenUV.sub(.5).mul(vec2(1, .86)))); g = g.mul(vg.mul(.24).add(.76)); g = g.add(rand(screenUV.add(fract(U.t.mul(.37)))).sub(.5).mul(.006)); g = g.mul(P.fade.oneMinus());
  return g;
}
