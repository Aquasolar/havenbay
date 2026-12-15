/**
 * Haven Bay Admin-Kalender – Phase 1 (Kalender und Ansichten, keine Preise).
 * Einrichtung: siehe README, Abschnitt "Admin-Kalender".
 * Skripteigenschaften (Projekteinstellungen): CALENDAR_ID, LENKA_SHEET_ID. Keine Zugangsdaten im Code.
 *
 * Zugriff regelt Google: Die Web-App läuft als der jeweilige Nutzer.
 *  - Wer den Kalender lesen darf (Ortwin), sieht die volle Ansicht.
 *  - Alle anderen (Lenka) sehen die Ansicht aus dem Blatt "Belegung", das keine Preise enthält.
 */
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }

function doGet(e) {
  var t = HtmlService.createTemplateFromFile('Index');
  t.mode = getMode_(e && e.parameter && e.parameter.view);
  return t.evaluate().setTitle('Haven Bay Kalender')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function include_(f) { return HtmlService.createHtmlOutputFromFile(f).getContent(); }

function canReadCalendar_() {
  try { return !!CalendarApp.getCalendarById(prop_('CALENDAR_ID')); } catch (err) { return false; }
}

/** 'owner' nur, wenn der Nutzer den Kalender lesen darf und nicht ausdrücklich ?view=lenka verlangt. */
function getMode_(view) {
  return (view !== 'lenka' && canReadCalendar_()) ? 'owner' : 'lenka';
}

function toEvent_(ev) {
  var all = ev.isAllDayEvent();
  var s = all ? ev.getAllDayStartDate() : ev.getStartTime();
  var e = all ? ev.getAllDayEndDate() : ev.getEndTime();
  var f = function (d) { return Utilities.formatDate(d, 'Europe/Zagreb', 'yyyy-MM-dd'); };
  return {id: ev.getId(), title: ev.getTitle(), description: ev.getDescription(), start: f(s), end: f(e)};
}

/** Wird von der Seite aufgerufen. */
function getMonth(year, month, view) {
  var mode = getMode_(view);
  if (mode === 'owner') {
    var from = new Date(year, month - 1, 1), to = new Date(year, month, 1);
    var evs = CalendarApp.getCalendarById(prop_('CALENDAR_ID')).getEvents(from, to).map(toEvent_);
    return buildView(evs, year, month, 'owner');
  }
  return buildView(readLenkaSheet_(), year, month, 'lenka');
}

// ---- Blatt "Belegung" für Lenka (ohne Preise) ----
var SHEET_COLS = ['id', 'title', 'description', 'start', 'end'];

function readLenkaSheet_() {
  var sh = SpreadsheetApp.openById(prop_('LENKA_SHEET_ID')).getSheetByName('Belegung');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, SHEET_COLS.length).getValues().map(function (r) {
    return {id: r[0], title: r[1], description: r[2], start: String(r[3]), end: String(r[4])};
  });
}

/** Zeitgesteuert (Auslöser, täglich) oder von Hand durch Ortwin: schreibt Belegung ohne Preise ins Blatt. */
function syncLenkaSheet() {
  var cal = CalendarApp.getCalendarById(prop_('CALENDAR_ID'));
  var from = new Date(), to = new Date();
  from.setDate(from.getDate() - 31); to.setDate(to.getDate() + 540);
  var entries = stripPrices(parseEvents(cal.getEvents(from, to).map(toEvent_)));
  var rows = entries.map(function (e) {
    var title = e.type === 'prep' ? 'Vorbereitung · ' + e.unit : e.unit + ' · ' + e.channelLabel + ' · ' + e.guest + ' · ' + e.nights + ' Nächte';
    return [e.id, title, e.guests ? 'Gäste: ' + e.guests : '', e.start, e.end];
  });
  var sh = SpreadsheetApp.openById(prop_('LENKA_SHEET_ID')).getSheetByName('Belegung')
    || SpreadsheetApp.openById(prop_('LENKA_SHEET_ID')).insertSheet('Belegung');
  sh.clear();
  sh.getRange(1, 1, 1, SHEET_COLS.length).setValues([SHEET_COLS]);
  if (rows.length) sh.getRange(2, 1, rows.length, SHEET_COLS.length).setNumberFormat('@').setValues(rows);
}
