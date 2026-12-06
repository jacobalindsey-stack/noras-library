// Christmas Dash: the link to a room on noralindsey.com, for flying together.
//
// Up to four players join a room by a four-letter code. The room only passes
// this game's messages between them (where each sleigh is, which chimney got a
// present, race times): no chat, no names kept. The same relay NUBBINS uses,
// in rooms of its own (worker/index.js, SleighRoom).
//
// A Link reconnects by itself, keeping its seat, if the network blips or the
// iPad sleeps for a moment.
export const ALPHA = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels: a code never spells a word

export function newCode() {
  const a = new Uint8Array(4); crypto.getRandomValues(a);
  return [...a].map(v => ALPHA[v % ALPHA.length]).join('');
}
export function cleanCode(c) { return String(c || '').toUpperCase().split('').filter(ch => ALPHA.includes(ch)).join('').slice(0, 4); }
export function validCode(c) { return typeof c === 'string' && c.length === 4 && [...c].every(ch => ALPHA.includes(ch)); }

// the room server: this site, or noralindsey.com when the game is opened from a copy elsewhere
export function serverBase() {
  const q = new URLSearchParams(location.search).get('relay'); if (q) return q;
  const h = location.hostname;
  if (/(^|\.)noralindsey\.com$/.test(h) || h === 'localhost' || h === '127.0.0.1') return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
  return 'wss://noralindsey.com';
}

export class Link {
  constructor(code, how, h = {}) {
    this.code = code; this.how = how; this.h = h;
    this.seat = -1; this.token = null; this.peers = new Set();
    this.state = 'connecting'; this.closedByUs = false;
    this.tries = 0; this.lostSince = 0;
    this.base = h.base || serverBase();
    this.ready = new Promise((res, rej) => { this._res = res; this._rej = rej; });
    this._open();
    // a heartbeat every 4 s; a connection that has heard nothing for 12 s is treated as dead
    this.lastRx = performance.now();
    this.ka = setInterval(() => {
      if (!this.ws || this.state !== 'open') return;
      if (performance.now() - this.lastRx > 12000) { this._kill(); return; }
      if (this.ws.readyState === 1) try { this.ws.send('ka'); } catch (e) {}
    }, 4000);
    this._vis = () => {
      if (document.hidden) return;
      if (this.state === 'retrying') { clearTimeout(this.retryT); this._open(); }
      else if (this.state === 'open' && performance.now() - this.lastRx > 6000) this._kill();
    };
    document.addEventListener('visibilitychange', this._vis);
  }
  _open() {
    const q = this.token ? `seat=${this.seat}&token=${this.token}` : `${this.how}=1`;
    if (!this._csp) {
      this._csp = e => { const u = String(e.blockedURI || ''); if (u.startsWith(this.base.replace(/^ws/, 'http')) || u.startsWith(this.base)) this._fail('csp'); };
      document.addEventListener('securitypolicyviolation', this._csp);
    }
    let ws;
    try { ws = new WebSocket(`${this.base}/christmasdash-online/room2/${this.code}?${q}`); }
    catch (e) { this._dropped(); return; }
    this.ws = ws; this.lastRx = performance.now();
    ws.onmessage = ev => {
      if (this.ws === ws) this.lastRx = performance.now();
      if (ev.data === 'ka') return;
      let o; try { o = JSON.parse(ev.data); } catch (e) { return; }
      if (!o || typeof o !== 'object') return;
      if (o.m && typeof o.m === 'object' && Number.isInteger(o.f) && o.f >= 0 && o.f < 4) { this.h.onMsg && this.h.onMsg(o.m, o.f); return; }
      if (o.t === 'hello') {
        const back = !!this.token;
        this.seat = Number.isInteger(o.seat) && o.seat >= 0 && o.seat < 4 ? o.seat : 0; this.token = String(o.token || '');
        const was = this.peers;
        this.peers = new Set((Array.isArray(o.peers) ? o.peers : []).filter(x => Number.isInteger(x) && x >= 0 && x < 4 && x !== this.seat));
        this.state = 'open'; this.tries = 0; this.lostSince = 0;
        if (back) this.h.onBack && this.h.onBack(); else this._res(this);
        for (const p of this.peers) if (!was.has(p)) this.h.onPeer && this.h.onPeer(p, true, false);
        for (const p of was) if (!this.peers.has(p)) this.h.onPeer && this.h.onPeer(p, false, false);
        return;
      }
      if (o.t === 'err') { this._fail(String(o.why || 'bad')); return; }
      if (o.t === 'peer' && Number.isInteger(o.seat)) {
        if (o.on) this.peers.add(o.seat); else this.peers.delete(o.seat);
        this.h.onPeer && this.h.onPeer(o.seat, !!o.on, !!o.left);
      }
    };
    ws.onclose = () => { if (this.ws === ws) this._dropped(); };
    ws.onerror = () => {};
  }
  _kill() {
    const ws = this.ws; this.ws = null;
    if (ws) { ws.onclose = null; ws.onmessage = null; try { ws.close(4004, 'silent'); } catch (e) {} }
    this._dropped();
  }
  _dropped() {
    if (this.closedByUs || this.state === 'failed') return;
    if (this.state === 'connecting' && !this.token) { setTimeout(() => this._fail('net'), 80); return; }
    if (!this.lostSince) { this.lostSince = performance.now(); this.h.onDrop && this.h.onDrop(); }
    if (performance.now() - this.lostSince > 40000) { this._fail('lost'); return; }
    this.state = 'retrying';
    const wait = [300, 700, 1200, 2000, 3000][Math.min(this.tries++, 4)];
    this.retryT = setTimeout(() => this._open(), document.hidden ? 4000 : wait);
  }
  _fail(why) {
    if (this.state === 'failed') return;
    const first = this.state === 'connecting';
    this.state = 'failed';
    this.shut();
    if (first) this._rej(new Error(why)); else this.h.onFail && this.h.onFail(why);
  }
  send(o) { if (this.ws && this.ws.readyState === 1 && this.state === 'open') { try { this.ws.send(JSON.stringify(o)); return true; } catch (e) {} } return false; }
  shut() {
    this.closedByUs = true;
    clearInterval(this.ka); clearTimeout(this.retryT);
    document.removeEventListener('visibilitychange', this._vis);
    if (this._csp) document.removeEventListener('securitypolicyviolation', this._csp);
    if (this.ws) { try { this.ws.close(1000, 'bye'); } catch (e) {} }
  }
  close() { if (this.state === 'open') this.send({ t: 'bye' }); this.shut(); this.state = 'failed'; }
}
