// People who agreed to come along: they walk with you, run when you run, and ride in your car while there is a seat.
import { INFO } from './cars.js';
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export class Pals {
  constructor(G) { this.G = G; this.L = []; }
  add(q) { if (q.pal) return true; if (this.L.length >= 3) { this.G.ui.note('Three people are already with you', ''); return false; } this.G.folk.take(q); q.pal = 1; q.keep = 1; this.L.push({ q, id: q.id, far: 0, side: this.L.length % 2 ? 1 : -1, n: this.L.length }); this.G.ui.note(`${q.id.name} is coming with you`, 'Talk to them again to say goodbye'); return true; }
  drop(q) { const i = this.L.findIndex(p => p.q === q); if (i < 0) return; this.L.splice(i, 1); q.pal = 0; q.keep = 0; }
  go(q) { if (q.pal) this.G.folk.set(q, 'along'); else this.G.folk.release(q); }
  // a seat nobody uses in the car you are driving
  seat(v) { const i = INFO[v.id] || v.i; if (!i || i.kind === 'bike' && i.seats.length < 2) return -1; for (let n = 1; n < i.seats.length; n++) if (!v.occ[n]) return n; return -1; }
  update(dt) {
    const G = this.G; for (let i = this.L.length - 1; i >= 0; i--) {
      const p = this.L[i], q = p.q; if (q.gone || q.down || q.dead || ['flee', 'cower', 'brawl', 'resist', 'limp', 'crawl', 'stagger', 'reel', 'comply'].includes(q.st) && !p.v) { if (!q.gone) q.pal = 0; this.L.splice(i, 1); continue; }
      if (p.v) { // riding along
        if (p.v.gone) { this.L.splice(i, 1); continue; } if (G.car !== p.v && Math.abs(p.v.v || 0) < 1.5 && !G.busy) { const e = G.entry(p.v, p.seat), m = G.folk.mob(e.x, e.z, { type: p.id.type, seed: p.id.seed, set: { st: 'along', pal: 1, keep: 1, id: p.id } }); m.id = p.id; G.folk.drop(q); p.v.occ[p.seat] = null; delete p.v.crew[p.seat]; p.q = m; p.v = null; } continue;
      }
      if (q.st === 'talk') continue; if (q.st !== 'along') G.folk.set(q, 'along'); const c = G.pos, d = D(q, c), v = G.car; q.dd = d;
      if (v && !v.i.wing && v.i.kind !== 'boat' && !G.busy) { const n = this.seat(v); if (n > 0) { const e = G.entry(v, n), l = D(q, e); if (l < 1.1 && Math.abs(v.v || 0) < 3) { if (q.mob) G.folk.drop(q); else { G.folk.strip(q); const k = G.life.people.indexOf(q); if (k >= 0) { q.gone = true; G.life.people.splice(k, 1); } } const m = G.law.rides.crew(v, n, { type: p.id.type, seed: p.id.seed }); m.id = p.id; m.pal = 1; p.q = m; p.v = v; p.seat = n; G.snd.fx && G.snd.fx('door', v.pos, .5); continue; } G.folk.go(q, e.x, e.z, l > 4 ? 4.6 : 2.2, dt); if (d > 90) this.lose(p, i); continue; } }
      const a = G.yaw + Math.PI + p.side * (.55 + p.n * .25), tx = c.x + Math.cos(a) * 1.7, tz = c.z + Math.sin(a) * 1.7, l = Math.hypot(q.x - tx, q.z - tz); if (d > 1.9 || l > 2.4) G.folk.go(q, tx, tz, d > 9 ? 5.6 : d > 4.5 ? 3.4 : 1.55, dt); else { q.v = 0; G.folk.face(q, c.x, c.z, dt, 3); if (q.m) q.m.lookAt = d < 3 ? 1 : 0; } if (d > 90) this.lose(p, i);
    }
  }
  lose(p, i) { this.L.splice(i, 1); p.q.pal = 0; p.q.keep = 0; this.G.folk.release(p.q); this.G.ui.note(`${p.id.name} lost sight of you`, ''); }
}
