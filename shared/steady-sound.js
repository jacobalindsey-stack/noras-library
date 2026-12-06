// Steady sound on iPhone and iPad, for the games on noralindsey.com that make
// their own sound with Web Audio. Load it before the game's own scripts, with a
// script tag whose src is /shared/steady-sound.js, right after <meta charset>.
// (No closing script tag may appear in this file: Blackthorn builds it into
// its own page, where one would end the game's script early.)
// It changes nothing about how a game sounds. It only:
//  - lets sound play with the iPhone's silent switch on, the way a video does;
//  - wakes the sound on every tap, click or key (iOS only starts sound from one);
//  - picks the sound up again after iOS pauses it (a call, Siri, an alarm,
//    another app, the screen locking);
//  - nudges sound that came back from a sleep looking fine but silent;
//  - gives phones and tablets a roomier sound buffer, so a busy moment doesn't
//    make the sound stutter.
// A game that pauses its own sound (a pause menu, a hidden tab) stays paused
// until the game resumes it itself.
(function () {
  'use strict';
  if (window.__steadySound) return;
  const Base = window.AudioContext || window.webkitAudioContext;
  if (!Base) return;
  window.__steadySound = true;
  const UA = navigator.userAgent;
  const IOS = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && 'ontouchend' in document);
  const PHONE_OR_TABLET = IOS || /Android/.test(UA);
  const live = new Set();
  const P = Base.prototype, origResume = P.resume, origSuspend = P.suspend;

  // every sound the game makes is tracked, so it can be woken later
  function track(c) {
    live.add(c);
    c.__held = false; c.__ran = false; c.__lastT = -1; c.__still = 0; c.__kick = false;
    c.addEventListener('statechange', () => {
      if (c.state === 'closed') { live.delete(c); return; }
      if (c.state === 'running') { c.__ran = true; return; }
      if (c.__ran && !c.__held && !document.hidden) setTimeout(() => wake(c), 300);
    });
  }
  function options(o) {
    if (!PHONE_OR_TABLET) return o;
    const x = Object.assign({}, o || {});
    if (x.latencyHint === undefined || x.latencyHint === 'interactive') x.latencyHint = 'balanced';
    return x;
  }
  function Steady(o) {
    let c;
    try { c = new Base(options(o)); } catch (e) { c = o === undefined ? new Base() : new Base(o); }
    track(c);
    return c;
  }
  Steady.prototype = P;
  if (window.AudioContext) window.AudioContext = Steady;
  if (window.webkitAudioContext) window.webkitAudioContext = Steady;

  // the game's own pause and resume are remembered, so a paused game stays paused
  P.suspend = function () { this.__held = true; return origSuspend.apply(this, arguments); };
  P.resume = function () { this.__held = false; return origResume.apply(this, arguments); };

  function wake(c) {
    if (c.state === 'closed' || c.state === 'running' || c.__held || document.hidden) return;
    try { const p = origResume.call(c); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }
  function kick(c) {
    c.__kick = false; c.__still = 0; c.__lastT = -1;
    try { origSuspend.call(c).then(() => { if (!c.__held) return origResume.call(c); }).catch(() => {}); } catch (e) {}
  }

  // iOS older than 17 has no audioSession: a silent looping sound keeps the
  // silent switch from muting the page
  let silentEl = null;
  function silentLoop() {
    if (silentEl || !IOS || navigator.audioSession) return;
    const sr = 8000, n = sr / 2, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
    for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
    try {
      silentEl = new Audio(URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
      silentEl.loop = true; silentEl.setAttribute('playsinline', ''); silentEl.volume = 0.01;
      const p = silentEl.play(); if (p && p.catch) p.catch(() => { silentEl = null; });
    } catch (e) { silentEl = null; }
  }

  // every real tap, click or key
  function onTap(e) {
    if (e && e.isTrusted === false) return;
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (er) {}
    if (!live.size) return;
    live.forEach(c => {
      if (c.state === 'closed') { live.delete(c); return; }
      if (c.__held) return;
      if (c.__kick) { kick(c); return; }
      if (c.state !== 'running') { try { const p = origResume.call(c); if (p && p.catch) p.catch(() => {}); } catch (er) {} }
      // a silent sample played inside the tap is what iOS needs to really start
      try { const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (er) {}
    });
    silentLoop();
  }
  ['touchend', 'pointerup', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, onTap, { capture: true, passive: true }));

  // a watchdog, once a second while the page is showing
  setInterval(() => {
    if (document.hidden) return;
    live.forEach(c => {
      if (c.state === 'running') {
        const t = c.currentTime;
        if (t === c.__lastT) { if (++c.__still >= 2) c.__kick = true; } else c.__still = 0;
        c.__lastT = t;
      } else if (c.__ran) wake(c);
    });
  }, 1000);
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = performance.now(); return; }
    const long = hiddenAt && performance.now() - hiddenAt > 30000;
    live.forEach(c => { c.__lastT = -1; c.__still = 0; if (long && c.state === 'running') c.__kick = true; wake(c); });
  });
  addEventListener('pageshow', () => live.forEach(c => { c.__lastT = -1; c.__still = 0; wake(c); }));

  window.steadySound = { osPause: () => live.forEach(c => { try { origSuspend.call(c); } catch (e) {} }), info: () => [...live].map(c => ({ state: c.state, held: c.__held, ran: c.__ran, kick: c.__kick, t: +c.currentTime.toFixed(2) })) };
})();
