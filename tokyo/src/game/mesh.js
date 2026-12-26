// Playing together on an ordinary website, without any account and without a server of our own.
// Friends type the same room code. A public message broker only passes the first hellos on; after that the browsers talk to
// each other directly (WebRTC), voices included. Where a network does not allow that, positions keep going through the broker,
// a little slower. Strict networks (schools, offices) only allow the ordinary web port: for them there are Nostr relays, which
// are slower still but reachable from everywhere. Everything that passes a broker is locked with a key made from the room code.
const BROKERS = window.TOKYO_BROKERS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'nostr:wss://relay.damus.io', 'nostr:wss://nos.lol', 'nostr:wss://relay.primal.net', 'nostr:wss://nostr.mom'];
const ICE = window.TOKYO_ICE || [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }], MAX = 12, DIRECT = 11000, GONE = 14000;
const te = new TextEncoder(), td = new TextDecoder(), now = () => performance.now(), rid = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join('');
const cat = L => { const r = new Uint8Array(L.reduce((n, a) => n + a.length, 0)); let o = 0; for (const a of L) { r.set(a, o); o += a.length; } return r; }, str = s => { const b = typeof s === 'string' ? te.encode(s) : s; return cat([[b.length >> 8, b.length & 255], b]); };

// one line to a broker: the few parts of MQTT 3.1.1 that are needed, over a web socket
class Post {
  constructor(url, topics, got, up) { this.url = url; this.topics = topics; this.got = got; this.up = up; this.ok = false; this.wait = 600; this.open(); }
  open() { if (this.dead) return; let s; try { s = this.s = new WebSocket(this.url, 'mqtt'); } catch { return this.again(); } s.binaryType = 'arraybuffer'; this.b = new Uint8Array(0); s.onopen = () => this.pack(0x10, [str('MQTT'), [4, 2, 0, 50], str('tow' + rid(18))]); s.onmessage = e => { this.b = this.b.length ? cat([this.b, new Uint8Array(e.data)]) : new Uint8Array(e.data); this.feed(); }; s.onclose = () => { if (this.s !== s) return; this.ok = false; clearInterval(this.hb); this.again(); }; s.onerror = () => { }; }
  again() { if (!this.dead) this.rt = setTimeout(() => this.open(), this.wait = Math.min(20000, this.wait * 1.8)); }
  pack(h, L) { if (!this.s || this.s.readyState !== 1) return false; const d = cat(L.map(a => a instanceof Uint8Array ? a : new Uint8Array(a))), n = []; let l = d.length; do { const k = l % 128; l = Math.floor(l / 128); n.push(l ? k | 128 : k); } while (l); this.s.send(cat([[h], n, d])); return true; }
  feed() {
    for (;;) {
      const b = this.b; let l = 0, m = 1, i = 1; for (;;) { if (i >= b.length) return; const k = b[i++]; l += (k & 127) * m; m *= 128; if (!(k & 128)) break; if (i > 5) return this.s.close(); } if (l > 200000) return this.s.close(); if (b.length < i + l) return; const d = b.subarray(i, i + l), t = b[0] >> 4; this.b = b.slice(i + l);
      if (t === 2) { if (d[1]) { this.s.close(); return; } this.ok = true; this.wait = 600; this.pack(0x82, [[0, 1], ...this.topics.flatMap(q => [str(q), [0]])]); clearInterval(this.hb); this.hb = setInterval(() => this.pack(0xc0, []), 20000); }
      else if (t === 9) this.up(this); else if (t === 3) { const n = d[0] << 8 | d[1], o = 2 + n + (b[0] >> 1 & 3 ? 2 : 0); this.got(d.slice(o), this, td.decode(d.subarray(2, 2 + n))); }
    }
  }
  put(topic, d) { return this.ok && this.pack(0x30, [str(topic), d]); }
  end() { this.dead = true; clearInterval(this.hb); clearTimeout(this.rt); try { this.pack(0xe0, []); this.s.close(); } catch { } }
}

// the same through a Nostr relay: short notes that the relay hands on and does not keep, each signed with a key made up on the spot
const b64 = d => { let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192)); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), hex = a => [...a].map(b => b.toString(16).padStart(2, '0')).join('');
let pen = null; const sign = async (tag, content) => { pen = pen || import('./schnorr.js').then(({ schnorr }) => { const k = schnorr.utils.randomPrivateKey(); return { schnorr, k, pub: hex(schnorr.getPublicKey(k)) }; }); const { schnorr, k, pub } = await pen, e = { pubkey: pub, created_at: Math.floor(Date.now() / 1000), kind: 25117, tags: [['x', tag]], content }; const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])))); e.id = hex(h); e.sig = hex(schnorr.sign(h, k)); return e; };
class Relay {
  constructor(url, topics, got, up) { this.url = url.slice(6); this.topics = topics; this.got = got; this.up = up; this.ok = false; this.slow = true; this.wait = 1500; this.open(); }
  open() { if (this.dead) return; let s; try { s = this.s = new WebSocket(this.url); } catch { return this.again(); } s.onopen = () => { this.wait = 1500; s.send(JSON.stringify(['REQ', 'r' + rid(8), { kinds: [25117], '#x': this.topics, since: Math.floor(Date.now() / 1000) - 60 }])); setTimeout(() => { if (this.s === s && s.readyState === 1 && !this.ok) { this.ok = true; this.up(this); } }, 700); }; s.onmessage = m => { let a; try { a = JSON.parse(m.data); } catch { return; } if (!Array.isArray(a)) return; if (a[0] === 'EOSE' && !this.ok) { this.ok = true; this.up(this); } else if (a[0] === 'CLOSED') s.close(); else if (a[0] === 'EVENT' && a[2] && typeof a[2].content === 'string' && a[2].content.length < 60000) { let d; try { d = un64(a[2].content); } catch { return; } this.got(d, this); } }; s.onclose = () => { if (this.s !== s) return; this.ok = false; this.again(); }; s.onerror = () => { }; }
  again() { if (!this.dead) this.rt = setTimeout(() => this.open(), this.wait = Math.min(40000, this.wait * 2)); }
  async put(topic, d) { if (!this.ok) return false; const e = await (d.note && d.note.t === topic ? d.note.e : (d.note = { t: topic, e: sign(topic, b64(d)) }).e); if (this.s.readyState === 1) this.s.send(JSON.stringify(['EVENT', e])); return true; }
  end() { this.dead = true; clearTimeout(this.rt); try { this.s.close(); } catch { } }
}

class Mesh {
  constructor(name) { this.name = name; this.id = rid(12); this.P = new Map(); this.cb = null; this.seq = 0; this.n = 0; this.sent = -1e9; this.last = null; this.seen = new Map(); this.t0 = now(); }
  async start() {
    const raw = await crypto.subtle.importKey('raw', te.encode(this.name), 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('tokyo-open-world'), iterations: 150000 }, raw, 384)); this.key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    const base = this.base = 'tow/' + [...bits.slice(32)].map(b => b.toString(16).padStart(2, '0')).join(''); let ok, no; const up = new Promise((a, b) => { ok = a; no = b; }); this.L = BROKERS.map(u => new (u.startsWith('nostr:') ? Relay : Post)(u, [base + '/all', base + '/' + this.id], (d, q) => this.mail(d, q), q => { ok(); this.hello(); })); const t = setTimeout(() => no({ code: 'offline' }), 12000);
    try { await up; } catch (e) { this.L.forEach(q => q.end()); throw e; } clearTimeout(t); this.beat = setInterval(() => this.tick(), 1000); this.bye = () => this.post(null, { k: 'bye' }); addEventListener('pagehide', this.bye); return this;
  }
  // ---- through the brokers
  async seal(o) { const iv = crypto.getRandomValues(new Uint8Array(12)); return cat([iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, te.encode(JSON.stringify(o))))]); }
  // to: one friend, or null for the whole room. on: only these brokers
  async post(to, o, on) { if (this.over) return; const d = await this.seal({ ...o, i: this.id, m: rid(8), ...(to ? { t: to } : {}) }), L = on ? on.map(i => this.L[i]) : this.L; await Promise.all(L.map(q => q && q.put(this.base + '/' + (to || 'all'), d))).catch(() => { }); }
  async mail(d, q) {
    let o; try { o = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, this.key, d.slice(12)))); } catch { return; } if (this.over || !o || typeof o.i !== 'string' || o.i.length > 20 || o.i === this.id || o.t && o.t !== this.id) return; if (this.seen.has(o.m)) return; this.seen.set(o.m, now()); if (this.seen.size > 900) for (const k of [...this.seen.keys()].slice(0, 400)) this.seen.delete(k);
    if (o.k === 'bye') return this.lose(o.i); if (o.k === 'full') { if (now() - this.t0 < 15000 && ![...this.P.values()].some(p => p.st === 'open')) this.fail({ code: 'limit_reached' }); return; }
    let p = this.P.get(o.i); if (!p) { if (o.k !== 'hi' && o.k !== 'sdp') return; if (this.P.size >= MAX - 1) return this.post(o.i, { k: 'full' }); p = { id: o.i, st: 'new', t0: now(), at: now(), seq: -1, ice: [], out: [], tries: 0, b: [] }; this.P.set(o.i, p); if (o.k === 'hi') this.post(p.id, { k: 'hi', b: this.ups() }); }
    p.at = now(); if (Array.isArray(o.b)) p.b = o.b.filter(i => Number.isInteger(i)); if (o.k === 'hi') { if (!p.pc && this.id < p.id && p.st === 'new') this.offer(p); } else if (o.k === 'sdp') this.sdp(p, o).catch(e => this.stuck(p, e)); else if (o.k === 'ice' && o.n === p.n && Array.isArray(o.c)) for (const c of o.c) p.rem ? p.pc.addIceCandidate(c).catch(() => { }) : p.ice.push(c); else if (o.k === 'st') this.state(p, o.s, o.o);
  }
  ups() { return this.L.flatMap((q, i) => q.ok ? [i] : []); }
  hello() { return this.post(null, { k: 'hi', b: this.ups() }); }
  // ---- straight to a friend
  peer(p, n) {
    if (p.pc) { p.pc.onconnectionstatechange = p.pc.onicecandidate = p.pc.ontrack = null; try { p.pc.close(); } catch { } } p.n = n; p.rem = false; p.ch = null; p.tx = null; const pc = p.pc = new RTCPeerConnection({ iceServers: ICE });
    pc.onicecandidate = e => { if (!e.candidate || !e.candidate.candidate) return; p.out.push(e.candidate.toJSON()); if (!p.ot) p.ot = setTimeout(() => { p.ot = 0; const c = p.out.splice(0); this.post(p.id, { k: 'ice', n, c }); }, 200); };
    pc.onconnectionstatechange = () => { if (p.pc !== pc) return; if (pc.connectionState === 'failed') this.stuck(p); else if (pc.connectionState === 'connected') p.tries = 0; };
    pc.ontrack = e => { p.stream = new MediaStream([e.track]); p.a = new Audio(); p.a.muted = true; p.a.srcObject = p.stream; p.a.play().catch(() => { }); p.fresh = 1; }; pc.ondatachannel = e => this.wire(p, e.channel); return pc;
  }
  wire(p, ch) { p.ch = ch; ch.onopen = () => { if (p.ch !== ch) return; p.st = 'open'; if (this.last) ch.send(this.last); }; ch.onmessage = e => { if (typeof e.data !== 'string' || e.data.length > 12000) return; let o; try { o = JSON.parse(e.data); } catch { return; } p.at = now(); if (o && o.s !== undefined) this.state(p, o.s, o.o); }; ch.onclose = () => { if (p.ch === ch) this.stuck(p); }; }
  async offer(p) { try { const n = rid(6), pc = this.peer(p, n); this.wire(p, pc.createDataChannel('s', { ordered: false, maxRetransmits: 0 })); p.tx = pc.addTransceiver('audio', { direction: 'sendrecv' }); this.voice1(p); await pc.setLocalDescription(await pc.createOffer()); if (p.n === n) this.post(p.id, { k: 'sdp', n, d: { type: 'offer', sdp: pc.localDescription.sdp } }); } catch (e) { this.stuck(p, e); } }
  async sdp(p, o) {
    const d = o.d; if (!d || typeof d.sdp !== 'string' || d.sdp.length > 30000) return; if (d.type === 'offer') { if (this.id < p.id) return; const pc = this.peer(p, String(o.n)); await pc.setRemoteDescription({ type: 'offer', sdp: d.sdp }); p.tx = pc.getTransceivers().find(t => t.receiver.track.kind === 'audio'); if (p.tx) { p.tx.direction = 'sendrecv'; this.voice1(p); } await pc.setLocalDescription(await pc.createAnswer()); this.post(p.id, { k: 'sdp', n: p.n, d: { type: 'answer', sdp: pc.localDescription.sdp } }); }
    else if (d.type === 'answer' && o.n === p.n && p.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }); else return; p.rem = true; for (const c of p.ice.splice(0)) p.pc.addIceCandidate(c).catch(() => { });
  }
  // no direct line: try again a few times, meanwhile and afterwards the broker carries what matters
  stuck(p, e) { if (!this.P.has(p.id) || p.re) return; p.st = 'relay'; if (this.id < p.id && p.tries++ < 4) p.re = setTimeout(() => { p.re = 0; if (this.P.has(p.id) && p.st !== 'open') this.offer(p); }, 1500 * 2 ** p.tries); }
  // ---- my side
  onPeers(cb, bad) { this.cb = cb; this.bad = bad; cb({ peers: [{ peer: this.id, sameTab: true }], left: [] }); }
  presence(o) { this.sent = now(); const s = this.last = JSON.stringify({ s: ++this.seq, o }); let far = 0; for (const p of this.P.values()) { if (p.st === 'open' && p.ch.readyState === 'open') { if (p.ch.bufferedAmount < 60000) try { p.ch.send(s); } catch { } } else if (now() - p.t0 > 1500) far++; } if (far && now() - (this.rt || -1e9) > (this.lazy ? 700 : 240)) { this.rt = now(); this.lazy = false; const on = new Set(), u = this.ups(); for (const p of this.P.values()) if (p.st !== 'open') { const i = u.find(i => p.b.includes(i)) ?? u[0]; if (i !== undefined) { on.add(i); if (this.L[i].slow) this.lazy = true; } } this.post(null, { k: 'st', s: this.seq, o }, [...on]); } return Promise.resolve(); }
  state(p, s, o) { if (typeof s !== 'number' || s <= p.seq || !this.cb) return; p.seq = s; this.cb({ peers: [{ peer: p.id, kind: 'viewer', presence: o, updatedAt: Date.now() }], left: [] }); }
  tick() {
    this.n++; const t = now(); if (this.n < 30 ? this.n % 4 === 0 : this.n % 12 === 0) this.hello(); if (this.last && t - this.sent > 2500) { const o = JSON.parse(this.last).o; this.presence(o); } for (const p of [...this.P.values()]) { if (t - p.at > GONE) this.lose(p.id); else if (p.st === 'new' && t - p.t0 > DIRECT) this.stuck(p); }
  }
  lose(id) { const p = this.P.get(id); if (!p) return; this.P.delete(id); clearTimeout(p.re); clearTimeout(p.ot); if (p.a) { p.a.srcObject = null; } if (p.pc) { p.pc.onconnectionstatechange = null; if (p.ch) p.ch.onclose = null; try { p.pc.close(); } catch { } } this.cb && this.cb({ peers: [], left: [{ peer: id }] }); }
  fail(e) { const b = this.bad; this.leave(); b && b(e); }
  async leave() { if (this.over) return; const g = this.post(null, { k: 'bye' }); await g; this.over = 1; clearInterval(this.beat); removeEventListener('pagehide', this.bye); this.cb = null; for (const id of [...this.P.keys()]) this.lose(id); this.L.forEach(q => q.end()); this.mic(false); }
  // direct, relay or new: shown next to a friend's name
  link(id) { const p = this.P.get(id); return p ? p.st : ''; }
  // ---- voices. The microphone only runs while it is switched on
  voice1(p) { if (p.tx) p.tx.sender.replaceTrack(this.track || null).catch(() => { }); }
  async mic(on) { this.wantMic = on; if (on && !this.track) { try { const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (!this.wantMic || this.over) { s.getTracks().forEach(t => t.stop()); return; } this.track = s.getAudioTracks()[0]; } catch { return; } } else if (!on && this.track) { this.track.stop(); this.track = null; } for (const p of this.P.values()) this.voice1(p); }
  // the sound of a friend, once per new stream
  sound(id) { const p = this.P.get(id); if (!p || !p.fresh) return null; p.fresh = 0; return p.stream; }
  get talking() { return !!this.track; }
}
let cur = null; export const lobby = () => typeof RTCPeerConnection === 'undefined' || !crypto.subtle ? null : { join: async name => { const m = new Mesh(name); await m.start(); cur = m; if (ear && ear.want) m.mic(true); return m; } };

// what you say becomes words with the browser's own speech recognition, so that people in the city can answer
let ear = null; export function ears() {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition, F = { p: [], f: [], s: [] }, tell = (k, o) => F[k].forEach(f => f(o)); if (!R && !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return null;
  const e = ear = { want: false, onPartial: f => F.p.push(f), onFinal: f => F.f.push(f), onState: f => F.s.push(f),
    async start() { if (this.want) return; this.want = true; if (cur && !cur.over) cur.mic(true); if (!R) { try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop()); } catch { this.want = false; throw { code: 'not_granted' }; } tell('s', { state: 'listening' }); return; } this.run(); },
    run() { const r = this.r = new R(); r.lang = 'en-US'; r.continuous = true; r.interimResults = true; r.onstart = () => tell('s', { state: 'listening' }); r.onresult = q => { let t = ''; for (let i = q.resultIndex; i < q.results.length; i++) { const x = q.results[i]; if (x.isFinal) tell('f', { text: x[0].transcript }); else t += x[0].transcript; } tell('p', { text: t }); }; r.onerror = q => { if (q.error === 'not-allowed' || q.error === 'service-not-allowed') { this.want = false; tell('s', { state: 'stopped', reason: 'not_granted' }); } }; r.onend = () => { if (this.r !== r) return; if (this.want) setTimeout(() => this.want && this.r === r && this.run(), 300); else tell('s', { state: 'stopped', reason: 'stopped' }); }; try { r.start(); } catch { } },
    async stop() { this.want = false; if (cur && !cur.over) cur.mic(false); const r = this.r; this.r = null; if (r) try { r.stop(); } catch { } tell('s', { state: 'stopped', reason: 'stopped' }); } };
  return e;
}
