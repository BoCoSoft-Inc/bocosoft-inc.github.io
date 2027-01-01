// Over to You (Nightstep spec F-OVER): reads a card link, keeps a helper's taps,
// and makes the message that brings them back. Nothing here talks to a server:
// both links keep everything after the #, which browsers never send.
// The app's side of the same format: tiptoe, Packages/LogKit, Handover.swift.
(function (root) {
  'use strict';
  const ADD = 'https://bocosoft-inc.github.io/nightstep/add/';
  const SLACK = 300;            // seconds a clock may be off
  const GRACE = 3 * 3600;       // the card stays this long after its end
  const NO_END = 24 * 3600;     // and this long when it has none
  const ML_PER_OZ = 29.5735295625;

  const now = () => Math.round(Date.now() / 1000);

  function encode(o) {
    const bytes = new TextEncoder().encode(JSON.stringify(o));
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decode(text) {
    try {
      if (!text || text.length > 24000) return null;
      const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
      const o = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s, c => c.charCodeAt(0))));
      return o && o.v === 1 && typeof o.h === 'string' && /^[0-9a-f-]{36}$/i.test(o.h) ? o : null;
    } catch { return null; }
  }

  const isTime = t => Number.isInteger(t) && t > 0;
  const text = (s, max) => (typeof s === 'string' ? s.slice(0, max).trim() : '');

  /// The card, with anything of the wrong kind left out.
  function readCard(fragment) {
    const o = decode(fragment);
    if (!o || !isTime(o.s)) return null;
    const c = { h: o.h.toLowerCase(), s: o.s, n: text(o.n, 40), p: text(o.p, 300), b: text(o.b, 300), m: text(o.m, 300), a: text(o.a, 300), oz: o.oz === true, c: [] };
    if (isTime(o.u) && o.u > o.s) c.u = o.u;
    if (o.f && isTime(o.f.t) && ['breast', 'bottle', 'ate'].includes(o.f.k)) c.f = { k: o.f.k, t: o.f.t, ml: o.f.ml > 0 ? o.f.ml : 0, r: o.f.r === true };
    if (o.z && isTime(o.z.a)) c.z = { a: o.z.a }; else if (o.z && isTime(o.z.w)) c.z = { w: o.z.w };
    if (o.d && isTime(o.d.t) && ['wet', 'dirty', 'both', 'dry'].includes(o.d.k)) c.d = { k: o.d.k, t: o.d.t };
    if (Array.isArray(o.c)) for (const x of o.c.slice(0, 2)) {
      const phone = text(x && x.p, 30);
      if (/^[+\d][\d\s().\-]{2,}$/.test(phone)) c.c.push({ n: text(x.n, 40), p: phone, e: x.e === true });
    }
    return c;
  }

  const closes = card => (card.u ? card.u + GRACE : card.s + NO_END);
  const empty = () => ({ r: 0, next: 1, l: [], b: '', w: 0, x: false, sent: 0 });

  function change(state, f) {
    const s = JSON.parse(JSON.stringify(state));
    f(s);
    s.l.sort((a, b) => a.t - b.t || a.i - b.i);
    s.r += 1;
    return s;
  }
  const add = (state, item) => change(state, s => { s.l.push({ i: s.next, ...item }); s.next += 1; });
  const edit = (state, i, values) => change(state, s => { Object.assign(s.l.find(x => x.i === i), values); });
  const remove = (state, i) => change(state, s => { s.l = s.l.filter(x => x.i !== i); });
  const wake = (state, t) => change(state, s => { s.w = t; });

  /// What is true now: the card's facts, then the helper's own taps over them.
  function facts(card, state) {
    const out = { feed: card.f || null, diaper: card.d || null, sleep: card.z || null, running: null };
    if (state.w) out.sleep = { w: state.w };
    for (const x of state.l) {
      if ((x.k === 'b' || x.k === 'a') && (!out.feed || x.t >= out.feed.t)) out.feed = { k: x.k === 'b' ? 'bottle' : 'ate', t: x.t, ml: x.ml || 0 };
      if (x.k === 'd' && (!out.diaper || x.t >= out.diaper.t)) out.diaper = { k: x.o, t: x.t };
      if (x.k === 's') { out.sleep = x.e ? { w: x.e } : { a: x.t }; out.running = x.e ? null : x.i; }
    }
    out.asleep = !!(out.sleep && out.sleep.a);
    return out;
  }

  /// A clock time "15:05" as the latest such moment that isn't in the future.
  function moment(hhmm, at) {
    const [h, m] = hhmm.split(':').map(Number);
    const d = new Date(at * 1000);
    d.setHours(h, m, 0, 0);
    if (d.getTime() / 1000 > at + 60) d.setDate(d.getDate() - 1);
    return Math.round(d.getTime() / 1000);
  }

  function updateLink(card, state) {
    const u = { v: 1, h: card.h, r: state.r, l: state.l.map(({ i, k, t, ml, e, o }) => {
      const x = { i, k, t };
      if (ml) x.ml = ml;
      if (e) x.e = e;
      if (o) x.o = o;
      return x;
    }) };
    if (state.b) u.b = state.b;
    if (state.w) u.w = state.w;
    if (state.x) u.x = true;
    return ADD + '#' + encode(u);
  }

  function readUpdate(fragment) {
    const u = decode(fragment);
    if (!u || !Array.isArray(u.l)) return null;
    u.l = u.l.slice(0, 300).filter(x => x && isTime(x.t) && ['b', 'a', 's', 'd'].includes(x.k))
      .filter(x => x.k !== 'd' || ['wet', 'dirty', 'both', 'dry'].includes(x.o))
      .map(x => ({ i: x.i, k: x.k, t: x.t, ml: x.ml > 0 ? x.ml : 0, e: isTime(x.e) ? x.e : 0, o: text(x.o, 80) }));
    u.b = text(u.b, 40);
    u.w = isTime(u.w) ? u.w : 0;
    return u;
  }

  /// iPhone takes the text after &, Android after ?. Apple doesn't promise it, so the page also offers Share and Copy.
  function smsLink(phone, body, apple) {
    return 'sms:' + phone.replace(/[^+\d]/g, '') + (apple ? '&' : '?') + 'body=' + encodeURIComponent(body);
  }

  const api = { ADD, SLACK, GRACE, ML_PER_OZ, now, encode, decode, readCard, readUpdate, closes, empty, add, edit, remove, wake, change, facts, moment, updateLink, smsLink };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Handover = api;
})(typeof globalThis === 'object' ? globalThis : this);
