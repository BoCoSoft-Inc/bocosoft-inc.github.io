// The card's link format and rules. Run: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert');
const H = require('../nightstep/card/handover.js');
const h = '0f8fad5b-d9cb-469f-a165-70867728950e', s = 1778308200;

test('an update link is the one the app reads (LogKit HandoverTests.linkMadeByTheWebPage)', () => {
  let st = H.empty();
  st = H.add(st, { k: 'b', t: s, ml: 120 });
  st = H.add(st, { k: 'a', t: s + 600, o: 'äpfel 🍎' });
  st.b = 'Oma';
  assert.equal(H.updateLink({ h }, st), H.ADD + '#eyJ2IjoxLCJoIjoiMGY4ZmFkNWItZDljYi00NjlmLWExNjUtNzA4Njc3Mjg5NTBlIiwiciI6MiwibCI6W3siaSI6MSwiayI6ImIiLCJ0IjoxNzc4MzA4MjAwLCJtbCI6MTIwfSx7ImkiOjIsImsiOiJhIiwidCI6MTc3ODMwODgwMCwibyI6IsOkcGZlbCDwn42OIn1dLCJiIjoiT21hIn0');
  assert.equal(H.readUpdate(H.updateLink({ h }, st).split('#')[1]).l.length, 2);
});

test('a broken or foreign link opens nothing', () => {
  for (const x of ['', '%%%', 'abc', H.encode({ v: 2, h, s }), H.encode({ v: 1, h: '<b>', s }), H.encode({ v: 1, h })]) assert.equal(H.readCard(x), null);
});

test('wrong kinds of values are left out', () => {
  const c = H.readCard(H.encode({ v: 1, h, s, n: 5, u: s - 1, f: { k: 'x', t: s }, d: { k: 'constructor', t: s }, c: [{ n: 'A', p: 'javascript:alert(1)' }, { n: 'B', p: '+1 (555) 010-0100' }] }));
  assert.equal(c.n, ''); assert.equal(c.u, undefined); assert.equal(c.f, undefined); assert.equal(c.d, undefined);
  assert.deepEqual(c.c, [{ n: 'B', p: '+1 (555) 010-0100', e: false }]);
});

test('numbers are never used twice, and every change counts up', () => {
  let st = H.add(H.add(H.empty(), { k: 'd', t: s, o: 'wet' }), { k: 'd', t: s, o: 'dry' });
  st = H.add(H.remove(st, 2), { k: 'd', t: s + 1, o: 'both' });
  assert.deepEqual(st.l.map(x => x.i), [1, 3]);
  assert.equal(st.r, 4);
});

test('the facts follow the helper', () => {
  const card = { z: { a: s }, f: { k: 'breast', t: s } };
  assert.equal(H.facts(card, H.empty()).asleep, true);
  let st = H.wake(H.empty(), s + 60);
  assert.equal(H.facts(card, st).asleep, false);
  st = H.add(st, { k: 's', t: s + 600 });
  assert.equal(H.facts(card, st).running, 1);
  st = H.add(H.edit(st, 1, { e: s + 900 }), { k: 'a', t: s + 1000 });
  assert.deepEqual([H.facts(card, st).asleep, H.facts(card, st).feed.k], [false, 'ate']);
});

test('a clock time is the latest one that has been', () => {
  const at = new Date(2027, 0, 2, 0, 30).getTime() / 1000;
  assert.equal(H.moment('23:50', at), new Date(2027, 0, 1, 23, 50).getTime() / 1000);
  assert.equal(H.moment('00:10', at), new Date(2027, 0, 2, 0, 10).getTime() / 1000);
});

test('a card closes three hours after its end, or after a day', () => {
  assert.equal(H.closes({ s, u: s + 3600 }), s + 4 * 3600);
  assert.equal(H.closes({ s }), s + 86400);
});

test('the message opens with its text', () => {
  assert.equal(H.smsLink('+1 (555) 010', 'a b&c', true), 'sms:+1555010&body=a%20b%26c');
  assert.equal(H.smsLink('', 'x', false), 'sms:?body=x');
});

test('the link in a helper\'s message opens the app, and the card stays in the browser', () => {
  const file = require('node:fs').readFileSync(require('node:path').join(__dirname, '../.well-known/apple-app-site-association'), 'utf8');
  const [app] = JSON.parse(file).applinks.details;
  assert.deepEqual(app.appIDs, ['C2R4338P9D.BoCoSoft.Tiptoe']);
  assert.deepEqual(app.components.map((c) => c['/']), ['/nightstep/add/*']);
});
