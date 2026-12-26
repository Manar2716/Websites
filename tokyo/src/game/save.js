// The player's life: money, belongings, home, records. One object, saved to IndexedDB with a spare copy.
const VER = 22, KEY = 'main';
export const fresh = () => ({ v: VER, id: Math.random().toString(36).slice(2, 10), made: Date.now(), name: 'You', look: { type: 'park', scale: 1, tint: null }, gift: false, cash: 0, bank: 0, tx: [], health: 100, food: 80, pos: null, garage: [], homes: [], phone: { model: 'kumo1', wall: 0, dark: 1, bat: 1, ring: 0 }, items: {}, guns: ['fists'], ammo: {}, slots: ['fists'], contacts: [], calls: [], msgs: {}, photos: 0, notes: '', jobs: { done: {}, xp: {} }, wanted: 0, record: [], fines: 0, loans: [], news: [], tv: { on: false, ch: 0, vol: .6 }, clothes: [], outfits: [], stats: { km: 0, jobs: 0, photos: 0 }, day: 1, time: 17.3, set: {} });
let db = null, mem = null, gone = false; const open = () => db ? Promise.resolve(db) : new Promise((y, n) => { const r = indexedDB.open('tokyo-open-world', 2); r.onupgradeneeded = () => { for (const s of ['save', 'photos']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); }; r.onsuccess = () => y(db = r.result); r.onerror = () => n(r.error); });
const tx = async (st, mode, fn) => { const d = await open(); return new Promise((y, n) => { const t = d.transaction(st, mode), q = fn(t.objectStore(st)); t.oncomplete = () => y(q && q.result); t.onerror = t.onabort = () => n(t.error); }); };
const sum = s => { let h = 7; for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return h; };
const good = r => { if (!r || !r.d || sum(r.d) !== r.h) return null; try { const s = JSON.parse(r.d); return s.v && isFinite(s.cash) && isFinite(s.bank) ? { ...fresh(), ...s, v: VER } : null; } catch { return null; } };
const local = () => { try { const r = JSON.parse(localStorage.getItem('tokyo.save')), S = good(r); return S ? [S, r.t || 0] : null; } catch { return null; } };
export async function read() { const L = []; try { for (const k of [KEY, KEY + '.bak']) { const r = await tx('save', 'readonly', s => s.get(k)), S = good(r); if (S) { L.push([S, r.t || 0]); break; } } } catch { } const l = local(); if (l) L.push(l); L.sort((a, b) => b[1] - a[1]); return L.length ? L[0][0] : mem; }
const pack = S => { const d = JSON.stringify(S); return { d, h: sum(d), t: Date.now() }; };
let busy = null, last = ''; export function write(S) { mem = S; if (busy) return busy.then(() => write(S)); if (JSON.stringify(S) === last) return Promise.resolve(true); return busy = (async () => { const r = pack(S); try { const old = await tx('save', 'readonly', s => s.get(KEY)); if (good(old)) await tx('save', 'readwrite', s => s.put(old, KEY + '.bak')); await tx('save', 'readwrite', s => s.put(r, KEY)); last = r.d; return true; } catch { try { localStorage.setItem('tokyo.save', JSON.stringify(r)); last = r.d; return true; } catch { return false; } } })().finally(() => { busy = null; }); }
// the page is closing: a copy that needs no waiting
export function leave(S) { if (gone) return; try { localStorage.setItem('tokyo.save', JSON.stringify(pack(S))); } catch { } }
export async function wipe() { mem = null; last = ''; gone = true; try { await tx('save', 'readwrite', s => { s.delete(KEY); return s.delete(KEY + '.bak'); }); await tx('photos', 'readwrite', s => s.clear()); } catch { } try { localStorage.removeItem('tokyo.save'); } catch { } }
export const exportText = S => btoa(unescape(encodeURIComponent(JSON.stringify({ d: JSON.stringify(S), h: sum(JSON.stringify(S)) })))); export const importText = t => { try { return good(JSON.parse(decodeURIComponent(escape(atob(t.trim()))))); } catch { return null; } };
export const photo = { put: (id, b) => tx('photos', 'readwrite', s => s.put(b, id)).catch(() => { }), get: id => tx('photos', 'readonly', s => s.get(id)).catch(() => null), del: id => tx('photos', 'readwrite', s => s.delete(id)).catch(() => { }), all: () => tx('photos', 'readonly', s => s.getAllKeys()).catch(() => []) };
/* money: every movement goes through here, so nothing can be paid twice or go below zero */
export class Wallet {
  constructor(S, on) { this.S = S; this.on = on; }
  get total() { return this.S.cash + this.S.bank; }
  note(n, what, to) { const S = this.S; S.tx.unshift({ n, what, to, t: Date.now(), g: S.time, day: S.day, bal: S.bank }); if (S.tx.length > 120) S.tx.length = 120; }
  earn(n, what, cash) { n = Math.round(n); if (!(n > 0)) return; if (cash) this.S.cash += n; else this.S.bank += n; this.note(n, what, cash ? 'cash' : 'bank'); this.on && this.on(n, what); }
  can(n) { return this.total >= n || this.room() >= n - this.total; }
  room() { const c = this.S.card; return c && c.on && this.limit ? Math.max(0, this.limit() - c.used) : 0; } // what the credit card still allows
  pay(n, what) { n = Math.round(n); if (!(n >= 0) || !this.can(n)) return false; const S = this.S, b = Math.min(S.bank, n), c = Math.min(S.cash, n - b), k = n - b - c; S.bank -= b; S.cash -= c; if (k > 0) S.card.used += k; this.note(-n, what, k > 0 ? 'credit' : b ? 'card' : 'cash'); this.on && this.on(-n, what); return true; }
  payCash(n, what) { n = Math.round(n); if (this.S.cash < n) return false; this.S.cash -= n; this.note(-n, what, 'cash'); this.on && this.on(-n, what); return true; }
  move(n, dir) { n = Math.round(n); const S = this.S; if (!(n > 0)) return false; if (dir === 'in') { if (S.cash < n) return false; S.cash -= n; S.bank += n; this.note(n, 'Deposit', 'bank'); } else { if (S.bank < n) return false; S.bank -= n; S.cash += n; this.note(-n, 'Withdrawal', 'cash'); } this.on && this.on(0, ''); return true; }
}
