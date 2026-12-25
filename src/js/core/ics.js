// Kalenderdatei (iCalendar, .ics) lesen: nur, was die Termine brauchen (core/appointments.js). Rein lesend, ohne Bibliothek.
// Zeiten mit Zeitzone (TZID, so schreibt Outlook) gelten als Ortszeit; nur UTC („…Z“) wird umgerechnet.
// Serien werden für den Zeitraum from–to in einzelne Termine aufgelöst (täglich, wöchentlich, monatlich, jährlich);
// geänderte Einzeltermine (RECURRENCE-ID), ausgefallene (EXDATE) und abgesagte (STATUS:CANCELLED) sind berücksichtigt.
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const MAX_STEPS = 5000; // Schutz vor endlosen Serien

// Zeile „NAME;PARAM=…:Wert“ zerlegen; Doppelpunkte in Anführungszeichen trennen nicht
function parseLine(line) {
  const m = line.match(/^([A-Za-z0-9-]+)((?:;[^=;:]+=(?:"[^"]*"|[^;:]*))*):(.*)$/);
  if (!m) return null;
  return { name: m[1].toUpperCase(), params: m[2].toUpperCase(), value: m[3] };
}

const unescapeText = (raw) => raw.replace(/\\([nN,;\\])/g, (_, c) => (/n/i.test(c) ? '\n' : c)).trim();
const pad = (n) => String(n).padStart(2, '0');

// Zeitpunkte rechnen als UTC-Datum mit den Zahlen der Ortszeit: So verschiebt die Sommerzeit keine Serie.
function parseDate(raw) {
  const m = String(raw).trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [y, mo, d, h, mi] = [m[1], m[2], m[3], m[4] || 0, m[5] || 0].map(Number);
  let at = new Date(Date.UTC(y, mo - 1, d, h, mi));
  if (at.getUTCMonth() !== mo - 1 || at.getUTCDate() !== d) return null; // z. B. 31.02.
  if (m[7]) at = new Date(Date.UTC(at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), at.getMinutes()));
  return { at, allDay: !m[4] };
}

const isoDay = (at) => at.toISOString().slice(0, 10);
const clock = (at) => `${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}`;

function readEvents(text) {
  const lines = String(text).replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n').map(parseLine).filter(Boolean);
  const events = [];
  let depth = []; // offene Blöcke: Felder von VALARM usw. gehören nicht zum Termin
  let current = null;
  lines.forEach(({ name, value }) => {
    if (name === 'BEGIN') {
      depth.push(value.toUpperCase());
      if (value.toUpperCase() === 'VEVENT') current = { exdates: [] };
    } else if (name === 'END') {
      if (value.toUpperCase() === 'VEVENT' && current) { events.push(current); current = null; }
      depth = depth.slice(0, Math.max(0, depth.lastIndexOf(value.toUpperCase())));
    } else if (current && depth[depth.length - 1] === 'VEVENT') {
      if (name === 'EXDATE') current.exdates.push(...value.split(',').map(parseDate).filter(Boolean));
      else if (name === 'DTSTART') current.start = parseDate(value);
      else if (name === 'RECURRENCE-ID') current.recurrenceId = parseDate(value);
      else if (name === 'RRULE') current.rule = Object.fromEntries(value.toUpperCase().split(';').map(p => p.split('=')).filter(p => p.length === 2));
      else if (['UID', 'SUMMARY', 'LOCATION', 'STATUS', 'DESCRIPTION'].includes(name)) current[name.toLowerCase()] = unescapeText(value);
    }
  });
  return events.filter(e => e.start);
}

const addDays = (at, n) => new Date(at.getTime() + n * 86400000);
const addMonths = (at, n) => new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + n, 1, at.getUTCHours(), at.getUTCMinutes()));
const daysInMonth = (at) => new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 0)).getUTCDate();

// Tage eines Monats laut Regel: BYDAY („2SA“, „-1FR“, „MO“ mit BYSETPOS), BYMONTHDAY oder der Tag des ersten Termins
function monthDays(month, rule, start) {
  const last = daysInMonth(month);
  const all = Array.from({ length: last }, (_, i) => addDays(month, i));
  if (rule.BYDAY) {
    let hits = rule.BYDAY.split(',').flatMap(code => {
      const m = code.match(/^([+-]?\d+)?([A-Z]{2})$/);
      const fit = m ? all.filter(d => DAYS[d.getUTCDay()] === m[2]) : [];
      if (!m || !m[1]) return fit;
      const n = Number(m[1]);
      return [fit[n > 0 ? n - 1 : fit.length + n]].filter(Boolean);
    }).sort((a, b) => a - b);
    if (rule.BYSETPOS) hits = rule.BYSETPOS.split(',').map(Number).map(n => hits[n > 0 ? n - 1 : hits.length + n]).filter(Boolean);
    return hits;
  }
  const wanted = rule.BYMONTHDAY ? rule.BYMONTHDAY.split(',').map(Number).map(n => (n > 0 ? n : last + 1 + n)) : [start.getUTCDate()];
  return all.filter((_, i) => wanted.includes(i + 1));
}

// Alle Zeitpunkte einer Serie bis to (JJJJ-MM-TT); unbekannte Häufigkeit → nur der erste Termin
function seriesDates(start, rule, to) {
  const step = Math.max(1, Number(rule.INTERVAL) || 1);
  const count = Number(rule.COUNT) || Infinity;
  const until = rule.UNTIL ? parseDate(rule.UNTIL) : null;
  // UNTIL steht meist als UTC-Zeit: Der Tag reicht zum Vergleich
  const end = until && isoDay(until.at) < to ? isoDay(until.at) : to;
  const block = {
    DAILY: (i) => [addDays(start, i * step)],
    WEEKLY: (i) => {
      const days = (rule.BYDAY || DAYS[start.getUTCDay()]).split(',').map(d => DAYS.indexOf(d)).filter(d => d >= 0);
      const monday = addDays(start, -((start.getUTCDay() + 6) % 7) + i * step * 7);
      return days.map(d => addDays(monday, (d + 6) % 7)).sort((a, b) => a - b);
    },
    MONTHLY: (i) => monthDays(addMonths(start, i * step), rule, start),
    YEARLY: (i) => {
      const months = rule.BYMONTH ? rule.BYMONTH.split(',').map(Number) : [start.getUTCMonth() + 1];
      return months.flatMap(m => monthDays(addMonths(start, i * step * 12 + m - 1 - start.getUTCMonth()), rule, start));
    }
  }[rule.FREQ];
  if (!block) return [start];
  const out = [];
  for (let i = 0; i < MAX_STEPS && out.length < count; i++) {
    const dates = block(i).filter(d => d >= start);
    for (const d of dates) {
      if (isoDay(d) > end || out.length >= count) return out;
      out.push(d);
    }
  }
  return out;
}

/** Ist der Text eine Kalenderdatei? */
export const isIcs = (text) => /^\uFEFF?\s*BEGIN:VCALENDAR/i.test(String(text || ''));

/**
 * Termine von from bis to (JJJJ-MM-TT, einschließlich), nach Zeit sortiert:
 * [{ id, date: 'JJJJ-MM-TT', time: 'HH:MM' | '' (ganztägig), title, location, note }]
 * id: UID, bei Serien mit dem Tag – bleibt beim Verschieben eines Einzeltermins gleich.
 */
export function parseIcs(text, { from, to }) {
  const events = readEvents(String(text).replace(/^\uFEFF/, ''));
  const changed = new Map(); // UID → Zeitpunkte der einzeln geänderten Termine einer Serie
  events.filter(e => e.recurrenceId).forEach(e => {
    if (!changed.has(e.uid)) changed.set(e.uid, new Set());
    changed.get(e.uid).add(isoDay(e.recurrenceId.at));
  });
  const out = [];
  const add = (e, at, id) => {
    const date = isoDay(at);
    if (date < from || date > to) return;
    out.push({ id, date, time: e.start.allDay ? '' : clock(at), title: e.summary || '', location: e.location || '', note: e.description || '' });
  };
  events.filter(e => (e.status || '').toUpperCase() !== 'CANCELLED').forEach((e, i) => {
    const uid = e.uid || `ohne-uid-${i}`;
    if (e.recurrenceId) return add(e, e.start.at, `${uid}#${isoDay(e.recurrenceId.at)}`);
    if (!e.rule) return add(e, e.start.at, uid);
    const skip = new Set([...e.exdates.map(d => isoDay(d.at)), ...(changed.get(e.uid) || [])]);
    seriesDates(e.start.at, e.rule, to).filter(at => !skip.has(isoDay(at))).forEach(at => add(e, at, `${uid}#${isoDay(at)}`));
  });
  return out.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`) || a.title.localeCompare(b.title));
}
