/**
 * Haven Bay Admin-Kalender – reine Logik (ohne Google-Dienste, daher in Node testbar).
 * Termine im Google-Kalender "Haven Bay Admin":
 *   Buchung:      "Studio · Airbnb · Amir B. · 30 Nächte · 606,88 €"  (ganztägig, Ende = Abreisetag)
 *   Vorbereitung: "Vorbereitung · Studio"
 */
var UNITS = [
  {id: 'Studio', label: 'Haven Bay 1 · Studio'},
  {id: 'Apartment', label: 'Haven Bay 2 · Apartment'}
];

function toDay_(s) { return String(s).slice(0, 10); }

function addDays_(day, n) {
  var d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function nightsBetween_(a, b) {
  return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000);
}

function parseMoney_(s) {
  var m = /(-?\d[\d.]*,\d{2}|-?\d+)\s*€/.exec(s || '');
  if (!m) return null;
  return parseFloat(m[1].replace(/\./g, '').replace(',', '.'));
}

/** Ein Kalendertermin {id, title, description, start, end} -> Eintrag oder null. */
function parseEvent(ev) {
  var parts = String(ev.title || '').split(' · ').map(function (s) { return s.trim(); });
  var start = toDay_(ev.start), end = toDay_(ev.end), desc = String(ev.description || '');
  if (parts[0] === 'Vorbereitung') {
    return {type: 'prep', id: ev.id, unit: parts[1] || '', start: start, end: end};
  }
  if (UNITS.map(function (u) { return u.id; }).indexOf(parts[0]) < 0) return null;
  var guests = /Gäste:\s*([^\n]+)/.exec(desc);
  var chan = /^Airbnb/i.test(parts[1]) ? 'airbnb' : /^Booking/i.test(parts[1]) ? 'booking' : /^Direkt/i.test(parts[1]) ? 'direct' : 'other';
  var total = /(?:Vom Gast bezahlt gesamt|Preis gesamt|Gesamtpreis):\s*([^\n]+)/.exec(desc);
  return {
    type: 'booking', id: ev.id, unit: parts[0], channel: chan, channelLabel: parts[1] || '',
    guest: parts[2] || '', start: start, end: end, nights: nightsBetween_(start, end),
    guests: guests ? guests[1].trim() : '',
    total: total ? parseMoney_(total[1]) : null,
    payout: parseMoney_(parts[4] || '')
  };
}

function parseEvents(events) {
  return events.map(parseEvent).filter(function (x) { return x; });
}

/** Entfernt alle Preisfelder (Ansicht für Lenka). */
function stripPrices(entries) {
  return entries.map(function (e) {
    var c = {};
    Object.keys(e).forEach(function (k) { if (k !== 'total' && k !== 'payout') c[k] = e[k]; });
    return c;
  });
}

/** Monatsraster: je Einheit ein Feld pro Tag. Ein Buchungstag = Nacht von start bis end-1. */
function monthGrid(entries, year, month) {
  var first = year + '-' + (month < 10 ? '0' : '') + month + '-01';
  var days = [], d = first;
  while (d.slice(0, 7) === first.slice(0, 7)) { days.push(d); d = addDays_(d, 1); }
  var rows = UNITS.map(function (u) {
    var cells = days.map(function (day) {
      var cell = {day: day, status: 'free'};
      entries.forEach(function (e) {
        if (e.unit !== u.id) return;
        if (e.type === 'booking' && day >= e.start && day < e.end) {
          cell.status = 'booked'; cell.id = e.id; cell.channel = e.channel;
          cell.arrival = day === e.start; cell.lastNight = addDays_(day, 1) === e.end;
        } else if (e.type === 'prep' && day >= e.start && day < e.end && cell.status === 'free') {
          cell.status = 'prep'; cell.id = e.id;
        }
      });
      return cell;
    });
    return {unit: u.id, label: u.label, cells: cells};
  });
  return {year: year, month: month, days: days, rows: rows};
}

/** Daten für die Seite. mode 'owner' | 'lenka'. */
function buildView(events, year, month, mode) {
  var entries = parseEvents(events);
  if (mode !== 'owner') entries = stripPrices(entries);
  var grid = monthGrid(entries, year, month);
  var from = grid.days[0], to = addDays_(grid.days[grid.days.length - 1], 1);
  grid.entries = entries.filter(function (e) { return e.start < to && e.end > from; });
  grid.mode = mode;
  return grid;
}

if (typeof module !== 'undefined') {
  module.exports = {parseEvent: parseEvent, parseEvents: parseEvents, stripPrices: stripPrices, monthGrid: monthGrid, buildView: buildView, addDays_: addDays_, nightsBetween_: nightsBetween_, UNITS: UNITS};
}
