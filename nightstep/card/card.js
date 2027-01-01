// The helper's page. Everything is built with textContent: words from a link are never read as HTML.
(function () {
  'use strict';
  const H = window.Handover;
  const L = window.CardWords.pick(navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]);
  const app = document.getElementById('app'), ask = document.getElementById('ask');
  const apple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
  const phone = /iPhone|iPad|iPod|Android/.test(navigator.userAgent);
  document.documentElement.lang = L.lang;
  document.documentElement.dir = L.rtl ? 'rtl' : 'ltr';
  document.title = L.words.title;

  let card, state, key, note = '', memory = {};
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return memory[k] || null; } },
    set(k, v) { memory[k] = v; try { localStorage.setItem(k, v); } catch { /* kept for this visit only */ } },
    drop(k) { delete memory[k]; try { localStorage.removeItem(k); } catch { /* nothing to remove */ } },
    keys() { try { return Object.keys(localStorage); } catch { return []; } },
  };

  const t = (k, v) => L.words[k].replace(/\{(\w)\}/g, (_, x) => v[x]);
  const clock = s => new Date(s * 1000).toLocaleTimeString(L.locale, { hour: 'numeric', minute: '2-digit' });
  const when = s => {
    const d = new Date(s * 1000);
    return d.toDateString() === new Date().toDateString() ? clock(s)
      : d.toLocaleString(L.locale, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  };
  const ago = s => {
    const m = Math.max(0, Math.floor((H.now() - s) / 60));
    const f = new Intl.RelativeTimeFormat(L.locale, { numeric: 'auto', style: 'short' });
    return m < 1 ? f.format(0, 'second') : m < 120 ? f.format(-m, 'minute') : f.format(-Math.floor(m / 60), 'hour');
  };
  const amount = ml => {
    const v = card.oz ? Math.round(ml / H.ML_PER_OZ * 2) / 2 : Math.round(ml);
    return v.toLocaleString(L.locale) + (card.oz ? ' fl oz' : ' ml');
  };

  function el(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'on') e.addEventListener('click', v);
      else if (k in e && k !== 'role') e[k] = v; else e.setAttribute(k, v);
    }
    e.append(...kids.filter(x => x != null && x !== false));
    return e;
  }

  // What a helper logged, in words: for the list and for the message.
  function words(x) {
    if (x.k === 'b') return t('bottleAt', { t: when(x.t) }) + (x.ml ? ' · ' + amount(x.ml) : '');
    if (x.k === 'a') return t('ateAt', { t: when(x.t) }) + (x.o ? ' · ' + x.o : '');
    if (x.k === 'd') return t('diaperAt', { t: when(x.t) }) + ' · ' + L.words[x.o];
    return `${L.words.sleep} ${when(x.t)}` + (x.e ? ` · ${L.words.woke} ${when(x.e)}` : '');
  }
  // The wake from the parent's own sleep sits in the list like the others.
  const list = () => [...(state.w ? [{ i: 0, k: 'w', t: state.w }] : []), ...state.l].sort((a, b) => a.t - b.t);
  const line = x => (x.k === 'w' ? `${L.words.woke} ${when(x.t)}` : words(x));

  function save(next) {
    state = next;
    note = '';
    store.set(key, JSON.stringify({ ...state, closes: H.closes(card) }));
    render();
  }
  const unsent = () => state.r > state.sent;

  // MARK: The page

  function render() {
    const f = H.facts(card, state), W = L.words;
    const over = H.now() > H.closes(card);
    const kids = [el('p', { className: 'eyebrow' }, W.title), el('h1', {}, card.n || W.baby)];
    if (over) {
      kids.push(el('div', { className: 'box stack' }, el('h2', {}, W.ended), el('p', {}, W.endedMore)));
    } else {
      if (card.u) kids.push(el('p', { className: 'soft' }, t('until', { t: when(card.u) })));
      const rows = [];
      const fact = (text, s) => rows.push(el('li', {}, el('span', {}, text), el('span', {}, ago(s))));
      if (f.sleep) fact(f.sleep.a ? t('asleep', { t: when(f.sleep.a) }) : t('awake', { t: when(f.sleep.w) }), f.sleep.a || f.sleep.w);
      if (f.feed) {
        const k = f.feed.r ? 'feeding' : { bottle: 'bottleAt', breast: 'breastAt', ate: 'ateAt' }[f.feed.k];
        fact(t(k, { t: when(f.feed.t) }) + (f.feed.ml ? ' · ' + amount(f.feed.ml) : ''), f.feed.t);
      }
      if (f.diaper) fact(t('diaperAt', { t: when(f.diaper.t) }) + ' · ' + W[f.diaper.k], f.diaper.t);
      const boxes = el('div', { className: 'stack' });
      if (rows.length) boxes.append(el('ul', { className: 'box facts', role: 'list' }, ...rows));
      if (card.m) boxes.append(el('section', { className: 'box know' }, el('h2', {}, W.know), el('p', { dir: 'auto' }, card.m)));
      if (card.p) boxes.append(el('section', { className: 'box' }, el('h2', {}, W.plan), el('p', { dir: 'auto' }, card.p)));
      if (card.b) boxes.append(el('section', { className: 'box', id: 'bedtime' }, el('h2', {}, W.bedtime), el('p', { dir: 'auto' }, card.b)));
      if (card.a) boxes.append(el('section', { className: 'box' }, el('h2', {}, W.where), el('p', { dir: 'auto' }, card.a)));
      if (card.c.length) boxes.append(el('div', { className: 'row' }, ...card.c.map(c =>
        el('a', { className: 'button', href: 'tel:' + c.p.replace(/[^+\d]/g, '') }, ...(c.e ? [el('span', { className: 'tag' }, W.emergency)] : []), c.n ? t('call', { n: c.n }) : `${W.callNo} ${c.p}`))));
      kids.push(boxes);
      kids.push(el('h2', { id: 'log-title' }, W.log), el('div', { className: 'log', role: 'group', 'aria-labelledby': 'log-title' },
        el('button', { className: 'feed', id: 'bottle', on: () => bottle() }, W.bottle),
        el('button', { className: 'food', id: 'ate', on: () => ate() }, W.ate),
        el('button', { className: 'sleep', id: 'sleep', on: () => (f.asleep ? wakeUp(f) : save(H.add(state, { k: 's', t: H.now() }))) }, f.asleep ? W.woke : W.sleep),
        el('button', { className: 'diaper', id: 'diaper', on: () => diaper() }, W.diaper)));
    }

    const mine = list();
    if (!over || mine.length) {
      kids.push(el('h2', {}, W.here));
      kids.push(mine.length ? el('ul', { className: 'items', role: 'list' }, ...mine.map(x =>
        el('li', {}, el('span', {}, line(x)), el('button', { className: 'plain', 'aria-label': `${W.change}: ${line(x)}`, on: () => fix(x) }, W.change))))
        : el('p', { className: 'soft' }, W.none));
    }
    if (mine.length || state.r > 0) {
      kids.push(el('label', { htmlFor: 'who' }, W.name),
        el('input', { id: 'who', value: state.b, maxLength: 40, autocomplete: 'given-name', onchange: e => { state.b = e.target.value.trim(); state.r += 1; save(state); } }));
      const buttons = el('div', { className: 'stack' });
      if (phone) buttons.append(el('button', { className: 'main', id: 'send', on: () => send() }, W.send));
      else buttons.append(el('button', { className: 'main', id: 'copy', on: copy }, W.copy));
      const more = el('div', { className: 'row' });
      if (navigator.share) more.append(el('button', { className: 'plain', id: 'share', on: share }, W.other));
      if (phone) more.append(el('button', { className: 'plain', id: 'copy', on: copy }, W.copy));
      if (!state.x) more.append(el('button', { className: 'plain', id: 'done', on: finish }, W.done));
      buttons.append(more);
      kids.push(buttons, el('p', { className: 'soft', role: 'status', id: 'note' }, note || (unsent() ? W.unsent : '')), el('p', { className: 'soft' }, W.all));
    }
    kids.push(el('footer', {}, el('p', {}, W.stays), el('p', {}, W.advice),
      el('p', {}, el('a', { href: 'https://apps.apple.com/app/id6849530490', rel: 'noreferrer' }, W.made))));
    // Keep the reader's place and the focused control across a redraw.
    const focused = document.activeElement && document.activeElement.id, y = scrollY;
    app.replaceChildren(...kids);
    if (focused && focused !== 'ask') { const e = document.getElementById(focused); if (e) e.focus({ preventScroll: true }); }
    scrollTo(0, y);
  }

  function say(text) {
    note = text;
    const e = document.getElementById('note');
    if (e) e.textContent = text;
  }

  // MARK: Questions

  /// One dialog: a title, its fields, Save. `check` returns the new state, or a sentence saying what's wrong.
  function question(title, fields, check, extra) {
    const W = L.words, error = el('p', { className: 'error', role: 'alert' });
    const submit = () => {
      const r = check();
      if (typeof r === 'string') { error.textContent = r; return; }
      ask.close();
      save(r);
    };
    ask.replaceChildren(el('h2', { id: 'ask-title' }, title), ...fields, error,
      el('div', { className: 'row' }, el('button', { className: 'plain', on: () => ask.close() }, W.cancel), el('button', { className: 'main', id: 'ask-save', on: submit }, W.save)),
      extra ? el('div', { className: 'row' }, extra) : '');
    ask.showModal();
  }
  ask.addEventListener('click', e => { if (e.target === ask) ask.close(); });

  const hhmm = s => { const d = new Date(s * 1000); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  function timeField(label, s, id) {
    const input = el('input', { type: 'time', value: hhmm(s), id, required: true });
    const was = input.value;
    // Left alone it keeps its exact moment, seconds and day included.
    return { nodes: [el('label', { htmlFor: id }, label), input], read: () => (input.value === was ? s : input.value ? H.moment(input.value, H.now()) : 0) };
  }
  const badTime = s => !s || s < card.s - H.SLACK || s > H.now() + H.SLACK;
  const timeError = () => t('time', { t: when(card.s) });
  const removal = i => el('button', { className: 'plain danger', id: 'ask-remove', on: () => { ask.close(); save(i ? H.remove(state, i) : H.wake(state, 0)); } }, L.words.remove);
  const put = (x, values) => (x ? H.edit(state, x.i, values) : H.add(state, values));

  function bottle(x) {
    const W = L.words, step = card.oz ? H.ML_PER_OZ / 2 : 10;
    const before = [...state.l].reverse().find(y => y.k === 'b' && y.ml);
    let ml = x ? x.ml || 0 : before ? before.ml : card.f && card.f.ml ? card.f.ml : 0;
    const out = el('output', { id: 'ask-amount' });
    const show = () => { out.textContent = ml > 0 ? amount(ml) : W.noAmount; };
    const move = d => { ml = Math.min(600, Math.max(0, (Math.round(ml / step) + d) * step)); show(); };
    show();
    const time = timeField(W.when, x ? x.t : H.now(), 'ask-time');
    question(W.bottle, [...time.nodes, el('p', { className: 'label' }, W.amount), el('div', { className: 'amount' },
      el('button', { 'aria-label': W.less, id: 'ask-less', on: () => move(-1) }, '−'), out, el('button', { 'aria-label': W.more, id: 'ask-more', on: () => move(1) }, '+'))],
      () => (badTime(time.read()) ? timeError() : put(x, { k: 'b', t: time.read(), ml: Math.round(ml) })), x && removal(x.i));
  }

  function ate(x) {
    const W = L.words, time = timeField(W.when, x ? x.t : H.now(), 'ask-time');
    const food = el('input', { id: 'ask-food', maxLength: 80, value: x ? x.o || '' : '', autocomplete: 'off' });
    question(W.ate, [...time.nodes, el('label', { htmlFor: 'ask-food' }, W.food), food],
      () => (badTime(time.read()) ? timeError() : put(x, { k: 'a', t: time.read(), o: food.value.trim() })), x && removal(x.i));
  }

  function diaper(x) {
    const W = L.words, time = timeField(W.when, x ? x.t : H.now(), 'ask-time');
    let kind = x ? x.o : 'wet';
    const group = el('div', { className: 'kinds', role: 'group', 'aria-labelledby': 'ask-title' }, ...['wet', 'dirty', 'both', 'dry'].map(k =>
      el('button', { id: 'ask-' + k, 'aria-pressed': String(k === kind), on: e => {
        kind = k;
        for (const b of group.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
      } }, W[k])));
    question(W.diaper, [...time.nodes, el('p', { className: 'label' }), group],
      () => (badTime(time.read()) ? timeError() : put(x, { k: 'd', t: time.read(), o: kind })), x && removal(x.i));
  }

  function wakeUp(f) {
    save(f.running ? H.edit(state, f.running, { e: H.now() }) : H.wake(state, H.now()));
  }

  function fix(x) {
    const W = L.words;
    if (x.k === 'b') return bottle(x);
    if (x.k === 'a') return ate(x);
    if (x.k === 'd') return diaper(x);
    if (x.k === 'w') {
      const time = timeField(W.when, x.t, 'ask-time');
      return question(W.woke, time.nodes, () => (badTime(time.read()) ? timeError() : H.wake(state, time.read())), removal(0));
    }
    const a = timeField(W.from, x.t, 'ask-time'), b = x.e ? timeField(W.to, x.e, 'ask-end') : null;
    question(W.sleep, [...a.nodes, ...(b ? b.nodes : [])], () => {
      const from = a.read(), to = b ? b.read() : 0;
      if (badTime(from) || (b && badTime(to))) return timeError();
      if (b && to < from) return W.order;
      return H.edit(state, x.i, b ? { t: from, e: to } : { t: from });
    }, removal(x.i));
  }

  // MARK: Sending

  function message() {
    const W = L.words;
    return [`${card.n || W.baby}${state.b ? ' · ' + state.b : ''}`, ...list().map(line), ...(state.x ? [W.allDone] : []), '', W.add, H.updateLink(card, state)].join('\n');
  }
  function sent(text) {
    state.sent = state.r;
    store.set(key, JSON.stringify({ ...state, closes: H.closes(card) }));
    say(text);
  }
  function send() {
    // Updates go to the parent, never to the emergency contact.
    const parent = card.c.find(c => !c.e), to = parent ? parent.p : '';
    location.href = H.smsLink(to, message(), apple);
    sent(L.words.opened);
  }
  async function share() {
    try { await navigator.share({ text: message() }); sent(''); } catch { /* closed without sending */ }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(message()); } catch {
      const box = el('textarea', { value: message() });
      document.body.append(box); box.select(); document.execCommand('copy'); box.remove();
    }
    sent(L.words.copied);
  }
  function finish() {
    save(H.change(state, s => { s.x = true; }));
    if (phone) send(); else copy();
  }

  // MARK: Start

  function start() {
    // Forget cards that closed more than a week ago.
    for (const k of store.keys()) if (k.startsWith('nightstep-card-')) {
      try { if (JSON.parse(store.get(k)).closes < H.now() - 7 * 86400) store.drop(k); } catch { store.drop(k); }
    }
    card = H.readCard(location.hash.slice(1));
    if (!card) {
      app.replaceChildren(el('div', { className: 'box stack' }, el('h1', {}, L.words.bad), el('p', {}, L.words.badMore)));
      return;
    }
    key = 'nightstep-card-' + card.h;
    try { state = { ...H.empty(), ...JSON.parse(store.get(key) || '{}') }; } catch { state = H.empty(); }
    delete state.closes;
    render();
  }
  addEventListener('hashchange', start);
  // "20 minutes ago" keeps up, without moving anything while a question is open or a name is typed.
  const tick = () => { if (card && !ask.open && document.activeElement?.id !== 'who') render(); };
  setInterval(tick, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  start();
})();
