// Works out, off the main thread, what the buildings hide from where the player stands.
import { N, K, FAR, D, W, fillHorizon, hiddenBy } from './horizon.js';
const tiles = new Map();
self.onmessage = e => { const m = e.data;
  if (m.t === 'tile') tiles.set(m.k, m); else if (m.t === 'drop') { if (tiles.get(m.k)?.id === m.id) tiles.delete(m.k); }
  else if (m.t === 'see') {
    const H = m.H || new Float32Array(N * K), p = { x: m.x, y: m.y, z: m.z }, skip = new Map(m.skip); H.fill(-9);
    for (const t of tiles.values()) if (t.w && Math.max(Math.abs(t.cx - p.x), Math.abs(t.cz - p.z)) <= FAR + 125) fillHorizon(H, t.w, p, skip.get(t.k)); for (let i = 0; i < N; i++) for (let k = 1, o = i * K + 1; k < K; k++, o++) if (H[o - 1] > H[o]) H[o] = H[o - 1];
    const ids = [], occ = []; for (const t of tiles.values()) for (let q = 0; q < t.cells.length; q++) { const b = t.cells[q]; let v = 0; for (let c = 0, o = 0; c < 16; c++, o += 6) if (b[o] <= b[o + 3] && hiddenBy(H, p, b[o], b[o + 4], b[o + 2], b[o + 3], b[o + 5])) v |= 1 << c; ids.push(t.id, q); occ.push(v); }
    const I = Int32Array.from(ids), O = Uint16Array.from(occ); self.postMessage({ n: m.n, x: m.x, y: m.y, z: m.z, H, I, O }, [H.buffer, I.buffer, O.buffer]);
  } };
