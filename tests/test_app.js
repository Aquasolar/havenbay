const assert = require('assert');
const a = require('../site/assets/app.js');
assert.strictEqual(a.nightsBetween('2026-10-01', '2026-10-05'), 4);
assert.strictEqual(a.addDays('2026-12-31', 1), '2027-01-01');
const b = a.blockedSet([['2026-10-14', '2026-10-18']]);
assert.ok(b['2026-10-14'] && b['2026-10-17'] && !b['2026-10-18']);
assert.ok(a.rangeFree(b, '2026-10-10', '2026-10-14'));   // Abreise am Anreisetag eines anderen ok
assert.ok(!a.rangeFree(b, '2026-10-13', '2026-10-15'));
assert.ok(a.rangeFree(b, '2026-10-18', '2026-10-20'));   // Anreise am Abreisetag ok
const u = { nightly: { '10': 100, '11': null }, monthly: { price: 600, valid_until: '2027-05-31' } };
assert.deepStrictEqual(a.quote(u, '2026-10-10', '2026-10-13'), { nights: 3, total: 300, mode: 'nightly', base: 300, discount: 0, cleaning: 0, extra: 0 });
assert.strictEqual(a.quote(u, '2026-10-30', '2026-11-02').mode, 'request');
assert.deepStrictEqual(a.quote(u, '2026-10-01', '2026-10-31'), { nights: 30, total: 600, mode: 'monthly', base: 600, discount: 0, cleaning: 0, extra: 0 });
assert.strictEqual(a.quote(u, '2027-05-20', '2027-06-20').mode, 'request');
assert.strictEqual(a.plural({ one: '{n} Nacht', other: '{n} Nächte' }, 'de', 1), '1 Nacht');
console.log('app.js tests ok');
const u2 = { nightly: { '8': 100 }, daily: { '2027-08-14': 150 }, monthly: null };
assert.deepStrictEqual(a.quote(u2, '2027-08-13', '2027-08-16'), { nights: 3, total: 350, mode: 'nightly', base: 350, discount: 0, cleaning: 0, extra: 0 });
console.log('daily price test ok');

const rules = { cleaning_fee: 30, extra_guest_fee: 12, extra_guest_from: 3, weekly_from_nights: 7, weekly_discount_winter: 30, weekly_discount_season: 10, winter_months: [11,12,1,2,3,4], winter_min_nights: 7 };
const u3 = { min_stay: 2, rules, nightly: { '1': 59, '7': 118 }, monthly: null };
// Winter, 7 Nächte: 413 - 30 % = 124 Rabatt, +30 Reinigung
let q = a.quote(u3, '2027-01-10', '2027-01-17', 2);
assert.deepStrictEqual([q.base, q.discount, q.cleaning, q.extra, q.total], [413, 124, 30, 0, 319]);
// Saison, 7 Nächte, 4 Gäste: 826 - 10 % = 83; Zusatzgäste (4-3+1)*12*7 = 168
q = a.quote(u3, '2027-07-05', '2027-07-12', 4);
assert.deepStrictEqual([q.base, q.discount, q.extra, q.total], [826, 83, 168, 826 - 83 + 30 + 168]);
// unter 7 Nächten kein Rabatt, 2 Gäste keine Zusatzgebühr
q = a.quote(u3, '2027-07-05', '2027-07-08', 2);
assert.deepStrictEqual([q.discount, q.extra, q.total], [0, 0, 354 + 30]);
assert.strictEqual(a.minStay(u3, '2027-01-10'), 7);
assert.strictEqual(a.minStay(u3, '2027-07-10'), 2);
console.log('fees tests ok');
// Eigene Monatsliste für den Mindestaufenthalt (Mai zählt mit, Wochenrabatt nicht)
const r2 = Object.assign({}, rules, { winter_min_nights: 3, min_nights_months: [11,12,1,2,3,4,5] });
const u4 = { min_stay: 2, rules: r2, nightly: { '1': 59 }, monthly: null };
assert.strictEqual(a.minStay(u4, '2027-05-20'), 3);
assert.strictEqual(a.minStay(u4, '2027-01-10'), 3);
assert.strictEqual(a.minStay(u4, '2027-06-01'), 2);
assert.strictEqual(a.isWinter(r2, '2027-05-20'), false);
console.log('min stay months ok');
// Monatsmiete: Zusatzgäste pauschal 30 €/Monat (anteilig), unabhängig von der Zahl der Zusatzgäste
const rulesM = Object.assign({}, rules, { extra_guest_monthly: 30 });
const uM = { rules: rulesM, nightly: { '1': 62 }, monthly: { price: 690, valid_until: '2027-05-31' } };
q = a.quote(uM, '2027-01-01', '2027-01-31', 4);
assert.deepStrictEqual([q.mode, q.base, q.extra, q.total], ['monthly', 690, 30, 750]);
q = a.quote(uM, '2027-01-01', '2027-01-31', 2);
assert.strictEqual(q.total, 720);
q = a.quote(uM, '2027-01-01', '2027-02-15', 3);   // 45 Nächte
assert.deepStrictEqual([q.base, q.extra, q.total], [1035, 45, 1110]);
console.log('monthly extra guest ok');

// Bruttopreise 19.10.2026: Wochenpreis (Endpreis 7 Nächte, Monat der Anreise), weitere Nächte anteilig, keine Extra-Reinigung
{
  const P = require('../content/prices.json');
  const mk = n => ({ rules: P.rules, nightly: P.units[n].nightly, monthly: P.units[n].monthly, weekly: P.units[n].weekly });
  let q = a.quote(mk('studio'), '2027-01-10', '2027-01-11', 2); assert.strictEqual(q.total, 65);
  q = a.quote(mk('studio'), '2027-01-10', '2027-01-17', 2); assert.strictEqual(q.total, 400);
  q = a.quote(mk('studio'), '2027-01-10', '2027-01-18', 2); assert.strictEqual(q.total, 457);
  q = a.quote(mk('apartment'), '2027-04-05', '2027-04-12', 2); assert.strictEqual(q.total, 500);
  q = a.quote(mk('apartment'), '2027-04-05', '2027-04-07', 2); assert.strictEqual(q.total, 160);
  q = a.quote(mk('apartment'), '2027-03-30', '2027-04-02', 2); assert.strictEqual(q.total, 70 + 70 + 80);
  console.log('gross weekly prices ok');
}

// Rabattregeln je Einheit (Weg C): Tagespreis ohne Reinigung, Reinigung 30 € obendrauf, Rabatt nur auf die Nächte
{
  const rulesC = { cleaning_fee: 30, extra_guest_fee: 12, extra_guest_from: 3, extra_guest_monthly: 30 };
  const disc = [
    { type: 'week', min_nights: 7, pct: 14.3, valid_until: '2027-05-31' },
    { type: 'month', min_nights: 28, pct: 66.33, valid_until: '2027-05-31' }
  ];
  const uC = { rules: rulesC, nightly: { '1': 70, '2': 70, '3': 70, '12': 70 }, discounts: disc };
  let q = a.quote(uC, '2027-01-10', '2027-01-12', 2); assert.strictEqual(q.total, 170);              // 2 Nächte: 140 + 30
  q = a.quote(uC, '2027-01-10', '2027-01-17', 2);  assert.deepStrictEqual([q.mode, q.total], ['nightly', 450]);   // 7 Nächte: 490 - 14,3 % = 420 + 30
  q = a.quote(uC, '2027-01-10', '2027-01-16', 2);  assert.strictEqual(q.total, 420 + 30);             // 6 Nächte ohne Rabatt
  q = a.quote(uC, '2027-01-10', '2027-02-07', 2);  assert.deepStrictEqual([q.mode, q.total], ['monthly', 690]);   // 28 Nächte
  q = a.quote(uC, '2027-01-10', '2027-02-07', 4);  assert.strictEqual(q.extra, 28);                   // Monatsmiete: 30 € pro 30 Nächte anteilig
  // Rabatt gilt nur innerhalb von valid_until (Abreise bis valid_until + 1 Tag)
  const uC2 = { rules: rulesC, nightly: { '5': 70, '6': 70 }, discounts: disc };
  q = a.quote(uC2, '2027-05-25', '2027-06-01', 2); assert.strictEqual(q.discount > 0, true);
  q = a.quote(uC2, '2027-05-28', '2027-06-04', 2); assert.strictEqual(q.discount, 0);
  // Tagespreis zählt pro Nacht mit seinem eigenen Preis, der Rabatt gilt auf die Summe
  const uD = { rules: rulesC, nightly: { '1': 70 }, daily: { '2027-01-11': 100 }, discounts: disc };
  q = a.quote(uD, '2027-01-10', '2027-01-17', 2);  assert.deepStrictEqual([q.base, q.total], [520, 520 - (520 - Math.round(520 * 0.857)) + 30]);
  // Monat ohne Preis: auf Anfrage
  q = a.quote({ rules: rulesC, nightly: { '1': 70 }, discounts: disc }, '2027-01-30', '2027-02-02', 2); assert.strictEqual(q.mode, 'request');
  // ohne discounts bleibt alles beim Alten
  assert.strictEqual(a.quote({ rules: rulesC, nightly: { '1': 70 }, monthly: null }, '2027-01-10', '2027-01-12', 2).total, 170);
  // Plausibilität: Summe wächst mit den Nächten, Sprünge nur bei 7 (Woche) und 28 (Monat)
  let prev = null;
  for (let n = 1; n <= 40; n++) {
    const t2 = a.quote(uC, '2027-01-02', a.addDays('2027-01-02', n), 2).total;
    if (prev !== null && t2 < prev) assert.ok(n === 7 || n === 28, `${n} Nächte (${t2}) billiger als ${n - 1} (${prev})`);
    prev = t2;
  }
  console.log('discount rules ok');
}
