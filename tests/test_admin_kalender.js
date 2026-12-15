// Test der Admin-Kalender-Logik (apps-script/admin-kalender/logic.gs), ohne Google-Dienste.
const assert = require('assert');
const L = require('../apps-script/admin-kalender/logic.gs');

const evs = [
  {id: 'a', title: 'Studio · Airbnb · Amir B. · 30 Nächte · 606,88 €', start: '2026-12-15', end: '2027-01-14',
   description: 'Plattform: Airbnb\nGäste: 2 Erwachsene\nVom Gast bezahlt gesamt: 695,94 €\nAuszahlung an Gastgeber: 606,88 €'},
  {id: 'p', title: 'Vorbereitung · Studio', start: '2027-01-14', end: '2027-01-15', description: ''},
  {id: 'b', title: 'Apartment · Booking · Lara B. · 1 Nacht · 67,80 €', start: '2027-02-27', end: '2027-02-28',
   description: 'Plattform: Booking.com\nPreis gesamt: 81,00 €\nAuszahlung an Gastgeber: 67,80 €'},
  {id: 'x', title: 'Zahnarzt', start: '2026-12-20', end: '2026-12-21', description: ''}
];

const entries = L.parseEvents(evs);
assert.strictEqual(entries.length, 3, 'fremde Termine werden ignoriert');
const a = entries[0];
assert.deepStrictEqual([a.unit, a.channel, a.guest, a.nights, a.total, a.payout], ['Studio', 'airbnb', 'Amir B.', 30, 695.94, 606.88]);
assert.strictEqual(entries[2].total, 81);
assert.strictEqual(entries[1].type, 'prep');

// Lenka: keine Preisfelder, nirgends
const stripped = L.stripPrices(entries);
assert.ok(!JSON.stringify(stripped).match(/total|payout|695|606|81,00/), 'keine Preise für Lenka');
const lenka = L.buildView(evs, 2026, 12, 'lenka');
assert.ok(!JSON.stringify(lenka).match(/total|payout|695|606/), 'Lenka-Ansicht ohne Preise');
assert.ok(JSON.stringify(L.buildView(evs, 2026, 12, 'owner')).includes('695.94'), 'Ortwin sieht Preise');

// Raster Dezember 2026: Nächte 15.–31., Abreisetag 14.01. nicht im Dezember
const g = L.buildView(evs, 2026, 12, 'owner');
const s = g.rows[0].cells;
assert.strictEqual(g.days.length, 31);
assert.strictEqual(s[13].status, 'free');
assert.strictEqual(s[14].status, 'booked'); assert.ok(s[14].arrival);
assert.strictEqual(s[30].status, 'booked');
assert.strictEqual(g.rows[1].cells[14].status, 'free', 'Apartment bleibt frei');

// Januar 2027: Abreisetag 14. ist frei für Neuankunft, 14. ist Vorbereitung
const j = L.buildView(evs, 2027, 1, 'owner').rows[0].cells;
assert.strictEqual(j[12].status, 'booked'); assert.ok(j[12].lastNight);
assert.strictEqual(j[13].status, 'prep');
assert.strictEqual(j[14].status, 'free');

// Februar 2027 hat 28 Tage, Eintrag nur dort sichtbar
const f = L.buildView(evs, 2027, 2, 'owner');
assert.strictEqual(f.days.length, 28);
assert.strictEqual(f.rows[1].cells[26].status, 'booked');
assert.deepStrictEqual(f.entries.map(e => e.id), ['b']);

console.log('Admin-Kalender: alle Tests bestanden');
