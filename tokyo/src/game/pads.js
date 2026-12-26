// Helicopters standing about in the city: a marked landing spot in an open place near a landmark, and a machine on it that anyone bold enough can take.
import * as THREE from 'three/webgpu';
import { ring, inside, segd, height, KERB } from '../tilegen.js'; import { panel } from './site.js';
const PADS = [['Shibuya plaza helipad', 35.6590, 139.7004, 'halcyon'], ['Yoyogi helipad', 35.6672, 139.6985, 'halcyon'], ['Aoyama hospital helipad', 35.6700, 139.7178, 'halcyon'], ['Shiba Park helipad', 35.6560, 139.7482, 'halcyon'], ['Police helipad, Hibiya', 35.6741, 139.7558, 'talon'], ['Palace plaza helipad', 35.6797, 139.7588, 'halcyon'], ['Harumi pier helipad', 35.6492, 139.7738, 'talon'], ['Odaiba helipad', 35.6303, 139.7762, 'halcyon']];
export class Pads {
  constructor(G) { this.G = G; this.t = 0; this.L = PADS.map(([n, la, lo, id], i) => { const [x, z] = G.T.ll(la, lo); return { n, cx: x, cz: z, id, i }; }); }
  // room for the rotor: how far the nearest wall, road or lamp is from here
  room(x, z, need) {
    if (Math.hypot(x, z) < 82) return 0; let r = 99; // never in the middle of the crossing's crowd
    const w = this.G.w; for (const t of w.tiles.values()) { const o = t.o; if (!o || Math.abs(t.cx - x) > 190 || Math.abs(t.cz - z) > 190) continue;
      for (const b of o.b) { const p = b._r || (b._r = ring(b[7][0][1][0][0], t.ix * 250, t.iz * 250)); const n = p.length; let near = false; for (let i = 0; i < n; i += 2) if (Math.abs(p[i] - x) < 60 && Math.abs(p[i + 1] - z) < 60) { near = true; break; } if (!near) continue; if (inside(p, x, z)) return 0; for (let i = 0, j = n - 2; i < n; j = i, i += 2) r = Math.min(r, segd(x, z, [p[j], p[j + 1]], [p[i], p[i + 1]]) - 1.5); if (r < need) return 0; }
      for (const L of [o.roads, o.decks]) for (const q of L || []) { if (q[0] === 7 || q[2] & 2) continue; const p = q[4]; for (let i = 1; i < p.length; i++) r = Math.min(r, segd(x, z, p[i - 1], p[i]) - (q[0] >= 3 ? q[1] / 2 + .6 : .4)); if (r < need) return 0; }
      for (const k in o.props) { const s = o.props[k]; for (let i = 0; i < s.length; i += 8) if (Math.abs(s[i] - x) < 12 && Math.abs(s[i + 2] - z) < 12 && Math.abs(s[i + 1] - height(x, z)) < 4) r = Math.min(r, Math.hypot(s[i] - x, s[i + 2] - z) + 1.2); if (r < need) return 0; }
      for (const h of o.holes || []) for (let i = 0; i < h.hole.length; i += 2) r = Math.min(r, Math.hypot(h.hole[i] - x, h.hole[i + 1] - z)); if (r < need) return 0; } const h = height(x, z); for (const [a, b] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) if (Math.abs(height(x + a, z + b) - h) > .45) return 0; return this.G.street.water && this.G.street.water(x, z) !== null ? 0 : r;
  }
  spot(p) { for (const need of [7.4, 6.2]) { let b = null; for (let R = 0; R <= 230; R += 9) { const n = Math.max(1, Math.round(R * .7)); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R, x = p.cx + Math.cos(a) * R, z = p.cz + Math.sin(a) * R, r = this.room(x, z, need); if (r && (!b || r - R * .02 > b[2])) b = [x, z, r - R * .02]; } if (b && R > 60) break; } if (b) return b; } return null; }
  paint(p) { if (p.m) return; const m = new THREE.Mesh(new THREE.CircleGeometry(4.75, 40).rotateX(-Math.PI / 2), panel(9.6, 9.6, (x, w, h) => { x.fillStyle = '#3c4146'; x.fillRect(0, 0, w, h); x.strokeStyle = '#f4d23a'; x.lineWidth = w * .03; x.beginPath(); x.arc(w / 2, h / 2, w * .45, 0, 7); x.stroke(); x.strokeStyle = '#f2f2ee'; x.lineWidth = w * .075; x.beginPath(); x.moveTo(w * .36, h * .27); x.lineTo(w * .36, h * .73); x.moveTo(w * .64, h * .27); x.lineTo(w * .64, h * .73); x.moveTo(w * .36, h * .5); x.lineTo(w * .64, h * .5); x.stroke(); }, 512)); m.material.polygonOffset = true; m.material.polygonOffsetFactor = -3; m.material.polygonOffsetUnits = -6; m.position.set(p.x, p.y + .035, p.z); m.receiveShadow = true; this.G.scene.add(m); p.m = m; }
  update(dt) {
    this.t -= dt; if (this.t > 0) return; this.t = 1; const G = this.G, c = G.pos;
    for (const p of this.L) { const d = Math.hypot((p.x ?? p.cx) - c.x, (p.z ?? p.cz) - c.z); if (d > 520) { if (p.v && !p.v.gone && p.v !== G.car && Math.hypot(p.v.pos.x - p.x, p.v.pos.z - p.z) < 6) { G.remove(p.v); p.v = null; } if (p.m) p.m.visible = false; continue; }
      if (p.x === undefined) { if (d > 330 || p.no || G.w.pending > 2) continue; const s = this.spot(p); if (!s) { p.no = 1; continue; } [p.x, p.z] = s; const h = G.p.ray(new THREE.Vector3(p.x, height(p.x, p.z) + 3, p.z), new THREE.Vector3(0, -1, 0), 5); p.y = h ? height(p.x, p.z) + 3 - h.t : height(p.x, p.z) + KERB; return; }
      this.paint(p); p.m.visible = d < 420; if (p.v && (p.v.gone || Math.hypot(p.v.pos.x - p.x, p.v.pos.z - p.z) > 30)) { if (!p.gone) p.gone = G.t; if (G.t - p.gone > 240 && d > 60) { p.v = null; p.gone = 0; } continue; }
      if (!p.v && d > 24 && d < 420) { const v = p.v = G.add(p.id, p.x, p.y + .06, p.z, p.i * 1.3, { uid: 'pad' + p.i }); v.keep = v.touched = true; if (p.id === 'talon') v.police = true; } }
  }
}
