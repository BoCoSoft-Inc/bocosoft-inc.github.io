(function () {
  'use strict';
  const H = window.Handover;
  const L = window.CardWords.pick(navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]);
  const W = L.words, app = document.getElementById('app');
  document.documentElement.lang = L.lang;
  document.documentElement.dir = L.rtl ? 'rtl' : 'ltr';
  document.title = W.addTitle;
  const when = s => new Date(s * 1000).toLocaleString(L.locale, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const ounces = new Intl.NumberFormat(L.locale, { maximumFractionDigits: 1 });
  const amount = ml => `${Math.round(ml).toLocaleString(L.locale)} ml (${ounces.format(Math.round(ml / H.ML_PER_OZ * 2) / 2)} fl oz)`;
  function line(x) {
    if (x.k === 'b') return W.bottleAt.replace('{t}', when(x.t)) + (x.ml ? ' · ' + amount(x.ml) : '');
    if (x.k === 'a') return W.ateAt.replace('{t}', when(x.t)) + (x.o ? ' · ' + x.o : '');
    if (x.k === 'd') return W.diaperAt.replace('{t}', when(x.t)) + ' · ' + W[x.o];
    if (x.k === 'w') return `${W.woke} ${when(x.t)}`;
    return `${W.sleep} ${when(x.t)}` + (x.e ? ` · ${W.woke} ${when(x.e)}` : '');
  }
  function start() {
    const fragment = location.hash.slice(1), u = H.readUpdate(fragment);
    if (!u) { app.replaceChildren(el('h1', {}, W.bad), el('p', {}, W.badMore)); return; }
    const items = [...(u.w ? [{ k: 'w', t: u.w }] : []), ...u.l].sort((a, b) => a.t - b.t);
    app.replaceChildren(
      el('h1', {}, W.addTitle),
      ...(u.b ? [el('p', { className: 'soft' }, W.addFrom.replace('{n}', () => u.b))] : []),
      el('div', { className: 'stack' }, el('a', { className: 'button main', id: 'open', href: 'nightstep://add#' + fragment }, W.open)),
      el('p', {}, W.addHow), el('p', { className: 'soft' }, W.addNot),
      el('ul', { className: 'items' }, ...items.map(x => el('li', {}, el('span', {}, line(x))))),
      el('footer', {}, el('p', {}, el('a', { href: 'https://apps.apple.com/app/id6849530490', rel: 'noreferrer' }, W.get))));
  }
  addEventListener('hashchange', start);
  start();
})();
