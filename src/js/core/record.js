// Trainingsnachweis (Druck / PDF): Zeitraum, Filter, Kennzahlen und HTML-Dokument – reine Funktionen.
import { formatAwardResult, formatPlacement, getCompetitionName, isCompetition } from './competition.js';
import { SESSION_TYPES, SESSION_TYPE_IDS } from './constants.js';
import { escapeHtml, formatCount, formatHitFactor, formatShortDate, isIsoDate, plural, toIsoDate } from './format.js';
import { findProfileForState } from './profiles.js';
import { cloneSessionToEditor, getCountedShots, getWeaponLabel } from './model.js';
import { describeFederation, describeMembership } from './people.js';
import { findRangeForState } from './ranges.js';
import { describeFormat, describeScoring } from './scoring.js';
import { getStages, isShotCountKnown, usesStages } from './stages.js';
import { chronological, getSessionSummary } from './session.js';
import { getSessionType, getSessionTypeConfig, isCountedSession } from './sessionType.js';
import { formatAvgSpread } from './spread.js';
import { isLongGun } from './weapons.js';

export const RECORD_PERIODS = [
  { id: '12m', label: 'Letzte 12 Monate' },
  { id: 'year', label: 'Dieses Jahr' },
  { id: 'lastYear', label: 'Vorjahr' },
  { id: 'custom', label: 'Frei wählen' }
];
// Arten zum An-/Abwählen (Reihenfolge wie im Erfassen)
export const RECORD_TYPES = SESSION_TYPE_IDS.map(id => ({ id, label: SESSION_TYPES[id].label, counted: SESSION_TYPES[id].counted }));

export const DEFAULT_RECORD_OPTIONS = {
  period: '12m',
  from: '',
  to: '',
  excludedTypes: [], // abgewählte Arten (neue Arten sind damit automatisch ausgewählt)
  showResults: true,
  showSignatureColumn: true,
  showShooterDeclaration: true,
  showClubConfirmation: true,
  excludedClubIds: [] // abgewählte Vereine (neue Vereine sind damit automatisch ausgewählt)
};

const MONTHS = ['Jän', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

// Gespeicherte Optionen in gültige Form bringen (unbekannte Werte -> Standard)
export function sanitizeRecordOptions(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const bool = (k) => (typeof src[k] === 'boolean' ? src[k] : DEFAULT_RECORD_OPTIONS[k]);
  return {
    period: RECORD_PERIODS.some(p => p.id === src.period) ? src.period : DEFAULT_RECORD_OPTIONS.period,
    from: isIsoDate(src.from) ? src.from : '',
    to: isIsoDate(src.to) ? src.to : '',
    excludedTypes: sanitizeExcludedTypes(src),
    showResults: bool('showResults'),
    showSignatureColumn: bool('showSignatureColumn'),
    showShooterDeclaration: bool('showShooterDeclaration'),
    showClubConfirmation: bool('showClubConfirmation'),
    excludedClubIds: Array.isArray(src.excludedClubIds) ? src.excludedClubIds.filter(id => typeof id === 'string') : []
  };
}

/**
 * Optionen eines offenen Dialogs mit einem eingehenden Stand (Cloud-Abgleich) zusammenführen:
 * base = Stand beim Öffnen bzw. letzten Speichern, local = Arbeitsstand im Dialog, incoming = neuer gespeicherter Stand.
 * Je Option: im Dialog unverändert (local = base) → eingehender Wert; im Dialog geändert → bleibt.
 * Zeitraum (period, from, to) gilt als eine Option (sonst entstünden gemischte Zeiträume).
 */
const RECORD_OPTION_GROUPS = [['period', 'from', 'to'], ['excludedTypes'], ['showResults'], ['showSignatureColumn'],
  ['showShooterDeclaration'], ['showClubConfirmation'], ['excludedClubIds']];
export function mergeRecordOptions(base, local, incoming) {
  const b = sanitizeRecordOptions(base);
  const l = sanitizeRecordOptions(local);
  const i = sanitizeRecordOptions(incoming);
  const same = (x, y, keys) => keys.every(k => JSON.stringify(x[k]) === JSON.stringify(y[k]));
  const out = { ...l };
  RECORD_OPTION_GROUPS.forEach(keys => {
    if (same(l, b, keys)) keys.forEach(k => { out[k] = i[k]; });
  });
  return out;
}

// Abgewählte Arten; ältere Optionen hatten nur "type": 'all' | 'training' | 'competition'
function sanitizeExcludedTypes(src) {
  if (Array.isArray(src.excludedTypes)) return SESSION_TYPE_IDS.filter(id => src.excludedTypes.includes(id));
  if (src.type === 'training' || src.type === 'competition') return SESSION_TYPE_IDS.filter(id => id !== src.type);
  return [];
}

// Gewählte Arten aus den Optionen (Reihenfolge wie RECORD_TYPES)
export const selectedRecordTypes = (opts) => SESSION_TYPE_IDS.filter(id => !(opts.excludedTypes || []).includes(id));

const pad = (n) => String(n).padStart(2, '0');
const parseIso = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12); };

/**
 * Zeitraum { from, to } (ISO, beide inklusive).
 * - 12m: die letzten 12 Monate bis heute (z. B. 09.12.2025 – 08.12.2026)
 * - year / lastYear: Kalenderjahr (laufendes Jahr bis heute)
 * - custom: freie Angabe; vertauschte Daten werden getauscht, Lücken mit heute bzw. 12 Monaten gefüllt
 */
export function resolveRecordPeriod(period, todayIso, custom = {}) {
  const today = parseIso(todayIso);
  const y = today.getFullYear();
  if (period === 'year') return { from: `${y}-01-01`, to: todayIso };
  if (period === 'lastYear') return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
  // Gleicher Tag vor einem Jahr (29.02. -> 28.02.), dann einen Tag weiter
  const day = Math.min(today.getDate(), new Date(y - 1, today.getMonth() + 1, 0).getDate());
  const yearAgo = new Date(y - 1, today.getMonth(), day + 1, 12);
  if (period === 'custom') {
    let from = isIsoDate(custom.from) ? custom.from : toIsoDate(yearAgo);
    let to = isIsoDate(custom.to) ? custom.to : todayIso;
    if (from > to) [from, to] = [to, from];
    return { from, to };
  }
  return { from: toIsoDate(yearAgo), to: todayIso };
}

const locationKey = (s) => String((s && s.location) || '').trim();

// Schießstände der Einträge (für den Standfilter): [{ name, count }] – '' = ohne Angabe, am Ende
export function listRecordLocations(sessions) {
  const counts = new Map();
  (sessions || []).forEach(s => {
    const key = locationKey(s);
    const existing = [...counts.keys()].find(k => k.toLowerCase() === key.toLowerCase());
    const k = existing === undefined ? key : existing;
    counts.set(k, (counts.get(k) || 0) + 1);
  });
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => (a.name === '') - (b.name === '') || a.name.localeCompare(b.name, 'de'));
}

/**
 * Einträge für den Nachweis, chronologisch.
 * filter: { from, to, types: null (alle) | ['training', 'ceremony', …], locations: null (alle) | ['Stand A', ''] }
 */
export function filterRecordSessions(sessions, { from, to, types = null, locations = null } = {}) {
  const wanted = Array.isArray(locations) ? new Set(locations.map(l => String(l).trim().toLowerCase())) : null;
  const wantedTypes = Array.isArray(types) ? new Set(types) : null;
  return (sessions || [])
    .filter(s => isIsoDate(s.date) && (!from || s.date >= from) && (!to || s.date <= to))
    .filter(s => !wantedTypes || wantedTypes.has(getSessionType(s)))
    .filter(s => !wanted || wanted.has(locationKey(s).toLowerCase()))
    .sort(chronological);
}

const norm = (v) => String(v || '').trim().toLowerCase();

/**
 * Schlüssel des Termins, zu dem ein Eintrag zählt (null = zählt nicht, Siegerehrung).
 * Mehrere Einträge am selben Tag ergeben nur dann eigene Termine, wenn sich die Art ändert oder
 * - beim Bewerb (und der Weiterbildung) der Name,
 * - beim Training (und DryFire) die Waffe (ohne Waffenname: die Waffenart).
 * Dieselbe Waffe mit anderer Distanz oder Disziplin ist kein eigenes Training.
 */
export function recordTerminKey(s) {
  if (!isCountedSession(s)) return null;
  const type = getSessionType(s);
  const what = type === 'competition' || type === 'course'
    ? norm(s.competitionName)
    : (norm(s.weaponName) || `art:${s.weaponIcon || ''}`);
  return `${s.date}|${type}|${what}`;
}

// Anzahl der Termine (verschiedene Termin-Schlüssel) in einer Liste von Einträgen
export const countTermine = (sessions) => new Set(sessions.map(recordTerminKey).filter(Boolean)).size;

// Kalendermonate des Zeitraums: [{ key: '2026-01', label: 'Jän', year: 2026, count }]
// Gezählt werden nur Termine (keine Siegerehrungen; mehrere Einträge eines Termins einmal).
export function buildMonthStrip(from, to, allSessions) {
  const sessions = allSessions.filter(isCountedSession);
  const out = [];
  if (!isIsoDate(from) || !isIsoDate(to)) return out;
  let [y, m] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  while ((y < ty || (y === ty && m <= tm)) && out.length < 120) {
    const key = `${y}-${pad(m)}`;
    out.push({ key, label: MONTHS[m - 1], year: y, count: countTermine(sessions.filter(s => s.date.startsWith(key))) });
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

// Kurzüberblick der letzten 12 Monate (Nachweis-Seite): { from, to, count, activeMonths, months }
// count = Termine ohne Siegerehrungen
export function summarizeRecentRecord(sessions, todayIso) {
  const { from, to } = resolveRecordPeriod('12m', todayIso);
  const list = filterRecordSessions(sessions, { from, to }).filter(isCountedSession);
  const months = buildMonthStrip(from, to, list);
  return { from, to, count: countTermine(list), activeMonths: months.filter(m => m.count > 0).length, months: months.length };
}

// Kennzahlen der Startseite. Schuss: ohne Siegerehrung (Cup-Runden sind Bewerbe) · Termine: ohne Siegerehrung
const ACTIVITY = {
  entries: (list) => list.length,
  shots: (list) => list.reduce((sum, s) => sum + getCountedShots(s, getSessionSummary(s).totalShots), 0),
  termine: countTermine
};

/**
 * Einträge, Schuss und Termine für die Startseite: { entries, shots, termine }, je
 * { recent (letzte 12 Monate), total (alle), months (die letzten 12 Kalendermonate, ältester zuerst) }
 */
export function summarizeActivity(sessions, todayIso) {
  const all = sessions || [];
  const { from, to } = resolveRecordPeriod('12m', todayIso);
  const recent = filterRecordSessions(all, { from, to });
  const months = new Map(buildMonthStrip(from, to, []).slice(-12).map(m => [m.key, []]));
  recent.forEach(s => months.get(s.date.slice(0, 7))?.push(s));
  return Object.fromEntries(Object.entries(ACTIVITY).map(([key, count]) => [key, {
    recent: count(recent), total: count(all), months: [...months.values()].map(count)
  }]));
}

// Kurz- oder Langwaffe aus der Waffenart des Eintrags
export const weaponCategory = (icon) => (isLongGun(icon) ? 'Langwaffe' : 'Kurzwaffe');

// Ohne erfasste Treffer kein Ergebnis (statt „0 / 500“); IPSC zeigt den Hit Factor (berechnet oder von Hand), Streuung den Ø Streukreis
const resultText = (ed, st) => {
  if (ed.scoringMode === 'ipsc') return st.hitFactor === null ? '' : `HF ${formatHitFactor(st.hitFactor)}`;
  if (ed.scoringMode === 'group') return formatAvgSpread(st);
  return st.totalShots ? `${st.totalScore} / ${st.maxTotal}` : '';
};

/**
 * Inhalt des Nachweises aus den (bereits gefilterten) Einträgen.
 * Liefert Zeilen, Summen, Monatsübersicht und Übersicht je Waffe.
 */
export function buildRecordData(sessions, { from, to }, { profiles = [], ranges = [] } = {}) {
  const terminNr = new Map(); // Termin-Schlüssel -> laufende Nummer
  const rows = sessions.map(s => {
    const ed = cloneSessionToEditor(s);
    const type = getSessionType(ed);
    const cfg = getSessionTypeConfig(ed); // Training/Bewerb ohne Ablauf: shooting = false, live = true
    const st = getSessionSummary(s); // gespeicherte Kennzahlen (siehe session.js)
    const range = findRangeForState(ranges, ed);
    const profile = findProfileForState(profiles, ed);
    const scoring = profile ? profile.name : describeScoring(ed);
    const key = recordTerminKey(ed);
    const repeat = Boolean(key) && terminNr.has(key); // weiterer Eintrag eines schon gezählten Termins
    if (key && !repeat) terminNr.set(key, terminNr.size + 1);
    return {
      date: ed.date,
      weekday: WEEKDAYS[parseIso(ed.date).getDay()],
      type,
      typeLabel: cfg.label,
      counted: cfg.counted, // Siegerehrung: nicht als Termin gezählt
      terminKey: key,
      nr: key ? terminNr.get(key) : 0, // laufende Nummer des Termins (0 = Siegerehrung)
      repeat,
      shooting: cfg.shooting,
      competition: isCompetition(ed),
      competitionName: getCompetitionName(ed),
      location: ed.location.trim(),
      locationPlace: range ? [range.zip, range.city].filter(Boolean).join(' ') : '',
      weapon: ed.weaponName.trim(),
      caliber: ed.weaponCaliber.trim(),
      weaponLabel: getWeaponLabel(ed),
      // Waffenart nur mit Waffe (ohne Schussdaten ist die Waffe oft leer)
      category: cfg.weapon && (cfg.live || ed.weaponName.trim()) ? weaponCategory(ed.weaponIcon) : '',
      // Ohne Schussdaten: keine Disziplin/Schusszahl; Siegerehrung mit Wertung und Gesamtergebnis.
      // Ohne Ablauf: Disziplin und Distanz, aber weder Ablauf noch Ergebnis
      discipline: cfg.live || cfg.result ? scoring : '',
      format: cfg.shooting ? describeFormat(ed) : '',
      distance: cfg.distance && ed.scoringMode !== 'ipsc' ? ed.distance.trim() : '',
      // Weiterbildung, ohne Ablauf: Schusszahl von Hand; Siegerehrung ohne Schuss (Cup-Runden sind als Bewerbe erfasst)
      shots: getCountedShots(ed, st.totalShots),
      shotsKnown: Boolean(cfg.counted && (usesStages(ed) ? getStages(ed).some(isShotCountKnown) : cfg.shooting || (cfg.shotCount && ed.shotCount !== ''))),
      // Siegerehrung wie Training ohne Einheit ("1124 / 1200"), IPSC mit "HF"
      result: cfg.shooting ? resultText(ed, st) : formatAwardResult(ed, { withUnit: ed.scoringMode === 'ipsc' }),
      placement: formatPlacement(ed)
    };
  });
  const counted = rows.filter(r => r.counted);

  // Je Waffe: Termine (ein Termin mit mehreren Einträgen derselben Waffe einmal) und Schuss
  const weapons = new Map();
  counted.filter(r => SESSION_TYPES[r.type].weapon).forEach(r => {
    const key = (r.weaponLabel || '').toLowerCase();
    const w = weapons.get(key) || { label: r.weaponLabel || 'Ohne Waffe', category: r.category, termine: new Set(), shots: 0 };
    w.termine.add(r.terminKey);
    w.shots += r.shots;
    weapons.set(key, w);
  });

  const months = buildMonthStrip(from, to, sessions);
  const termineOf = (list) => new Set(list.map(r => r.terminKey)).size;
  // Gezählte Arten: Termine; Siegerehrung: Anzahl der Einträge
  const byType = Object.fromEntries(SESSION_TYPE_IDS.map(id => {
    const list = rows.filter(r => r.type === id);
    return [id, SESSION_TYPES[id].counted ? termineOf(list) : list.length];
  }));
  return {
    from,
    to,
    rows,
    months,
    // Alphanumerisch nach Waffenname (Zahlen natürlich: „P2“ vor „P10“); „Ohne Waffe“ zuletzt
    weapons: [...weapons.values()].map(({ termine, ...w }) => ({ ...w, count: termine.size })).sort((a, b) => (a.label === 'Ohne Waffe') - (b.label === 'Ohne Waffe')
      || a.label.localeCompare(b.label, 'de', { numeric: true, sensitivity: 'base' })),
    totals: {
      count: termineOf(counted), // Termine (ohne Siegerehrungen)
      byType,
      ceremonies: rows.length - counted.length,
      shots: rows.reduce((acc, r) => acc + r.shots, 0),
      activeMonths: months.filter(m => m.count > 0).length,
      months: months.length
    }
  };
}

function sanitizeFilePart(str) {
  return String(str || '').trim()
    .replace(/ä/gi, 'ae').replace(/ö/gi, 'oe').replace(/ü/gi, 'ue').replace(/ß/gi, 'ss')
    .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Dokumenttitel = Vorschlag für den PDF-Dateinamen
export function buildRecordTitle(shooter, from, to) {
  const name = sanitizeFilePart(shooter && shooter.name);
  return ['Trainingsnachweis', name, from, to].filter(Boolean).join('_');
}

// Text für CSS-Zeichenketten (Seitenfuß): ohne Anführungszeichen, Backslashes und Zeilenumbrüche
const cssText = (s) => String(s || '').replace(/[\\"\n\r]/g, ' ');

const e = escapeHtml;
const blank = '<span class="tn-blank"></span>';

function shooterBlock(shooter, clubs) {
  const s = shooter || {};
  const address = [s.street, [s.zip, s.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const line = (label, value) => `<dt>${label}</dt><dd>${value ? e(value) : blank}</dd>`;
  const clubLines = clubs.map(c => {
    const sub = [describeMembership(c), describeFederation(c)].filter(Boolean).join(' · ');
    return `<dt>Verein</dt><dd>${e(c.name)}${sub ? `<div class="tn-sub">${e(sub)}</div>` : ''}</dd>`;
  }).join('');
  return `<div class="tn-box"><h2>Sportschütze</h2><dl>
    ${line('Name', s.name)}
    ${line('Geburtsdatum', s.birthDate ? formatShortDate(s.birthDate) : '')}
    ${line('Anschrift', address)}
    ${s.permitNo ? line('Waffendokument', s.permitNo) : ''}
    ${clubLines}
  </dl></div>`;
}

function summaryBlock(data) {
  const t = data.totals;
  const months = data.months.map(m => {
    const showYear = data.months.length > 13 && (m.label === 'Jän' || m === data.months[0]);
    return `<div class="tn-mo ${m.count ? 'tn-has' : 'tn-zero'}">${m.label}${showYear ? `<i>${String(m.year).slice(2)}</i>` : ''}<b>${m.count}</b></div>`;
  }).join('');
  const types = RECORD_TYPES.filter(x => x.counted && t.byType[x.id]);
  const shown = types.length ? types : RECORD_TYPES.filter(x => x.id === 'training');
  const breakdown = shown.map(x => `<div><b>${t.byType[x.id]}</b>${x.label}</div>`).join('');
  return `<div class="tn-box"><h2>Zusammenfassung</h2>
    <div class="tn-kpis">
      <div class="tn-kpi"><b>${t.count}</b><span>${t.count === 1 ? 'Termin' : 'Termine'}</span></div>
      <div class="tn-kpi"><b>${formatCount(t.shots)}</b><span>Schuss</span></div>
      <div class="tn-types">${breakdown}</div>
    </div>
    ${months ? `<div class="tn-months" style="grid-template-columns: repeat(${data.months.length === 13 ? 13 : Math.min(12, data.months.length)}, 1fr)">${months}</div>` : ''}
  </div>`;
}

function weaponBlock(data) {
  if (!data.weapons.length) return '';
  const rows = data.weapons.map(w => `<tr><td>${e(w.label)}</td><td>${w.category}</td><td class="tn-r">${plural(w.count, 'Termin', 'Termine')}</td><td class="tn-r">${w.shots} Schuss</td></tr>`).join('');
  return `<div class="tn-box tn-gap"><h2>Waffen im Zeitraum</h2><table class="tn-wtab">${rows}</table></div>`;
}

// Wörter mit Bindestrich ("IPSC-Production") nicht am Bindestrich umbrechen
const noHyphenBreak = (html) => html.replace(/[^\s<>]*\w-\w[^\s<>]*/g, w => `<span class="tn-nowrap">${w}</span>`);

function listTable(data, opts) {
  const head = [
    '<th class="tn-r">Nr.</th>', '<th>Datum</th>', '<th>Art</th>', '<th>Schießstand</th>', '<th>Waffe / Kaliber</th>',
    '<th>Disziplin</th>', // Kopf zweizeilig wie die Zelle (Schuss, darunter Ergebnis): hält die Spalte schmal
    `<th class="tn-r tn-score">${opts.showResults ? 'Schuss /<br>Ergebnis' : 'Schuss'}</th>`,
    opts.showSignatureColumn ? '<th class="tn-sign">Bestätigung Standaufsicht</th>' : ''
  ].join('');
  // Laufende Nummer je Termin (Siegerehrung ohne Nummer); weitere Einträge desselben Termins
  // tragen dessen Nummer gedämpft
  const body = data.rows.map(r => {
    const label = r.type === 'competition' || r.type === 'ceremony' ? `<b>${e(r.typeLabel)}</b>` : e(r.typeLabel);
    const sub = r.competitionName ? `<div class="tn-sub">${e(r.competitionName)}</div>` : '';
    // Schuss und Ergebnis in einer Spalte; ohne Schuss (0) bzw. ohne Ergebnis bleibt die Zeile leer
    const shots = r.shotsKnown && r.shots > 0 ? `${r.shots} Schuss` : '';
    const lines = [shots, ...(opts.showResults ? [r.result, r.placement] : [])].filter(Boolean);
    const score = lines.map((t, i) => (i ? `<div class="tn-sub">${e(t)}</div>` : e(t))).join('');
    return `<tr>
    <td class="tn-r${r.repeat ? ' tn-repeat' : ''}">${r.nr || '–'}</td>
    <td class="tn-nowrap">${formatShortDate(r.date)}<div class="tn-sub">${r.weekday}</div></td>
    <td>${label}${sub}</td>
    <td>${r.location ? e(r.location) : '–'}${r.locationPlace ? `<div class="tn-sub">${e(r.locationPlace)}</div>` : ''}</td>
    <td>${r.weapon ? `<span class="tn-nowrap">${e(r.weapon)}</span>` : '–'}<div class="tn-sub">${e([r.caliber, r.category].filter(Boolean).join(' · '))}</div></td>
    <td>${r.discipline ? noHyphenBreak(e(r.discipline)) : '–'}<div class="tn-sub">${e([r.format, r.distance].filter(Boolean).join(' · '))}</div></td>
    <td class="tn-r tn-nowrap tn-score">${score}</td>
    ${opts.showSignatureColumn ? '<td class="tn-sign"></td>' : ''}
  </tr>`;
  }).join('');
  // Keine Summenzeile: Termine, Arten und Schuss stehen in der Zusammenfassung oben
  const tail = opts.showSignatureColumn ? 1 : 0;
  const empty = data.rows.length ? '' : `<tr><td colspan="${7 + tail}" class="tn-empty">Keine Einträge im gewählten Zeitraum.</td></tr>`;
  return `<table class="tn-list"><thead><tr>${head}</tr></thead><tbody>${body}${empty}</tbody></table>`;
}

function confirmBlocks(opts, clubs) {
  const boxes = [];
  if (opts.showShooterDeclaration) {
    boxes.push(`<div class="tn-box tn-confirm"><h2>Erklärung des Schützen</h2>
      <p>Ich bestätige, dass die oben aufgeführten Termine von mir persönlich wahrgenommen wurden und die Angaben vollständig und richtig sind.</p>
      <div class="tn-line"><span>Ort, Datum</span><span>Unterschrift</span></div></div>`);
  }
  if (opts.showClubConfirmation) {
    const targets = clubs.length ? clubs : [null];
    targets.forEach(c => {
      boxes.push(`<div class="tn-box tn-confirm"><h2>Bestätigung ${c ? e(c.name) : 'Verein / Schießstand'}</h2>
        <p>Die regelmäßige Teilnahme am Schießbetrieb im angegebenen Zeitraum wird bestätigt.</p>
        <div class="tn-line"><span>Funktion, Name</span><span>Stempel / Unterschrift</span></div></div>`);
    });
  }
  return boxes.length ? `<div class="tn-confirms">${boxes.join('')}</div>` : '';
}

/**
 * Komplettes Dokument (ohne <html>): Kopf, Schütze & Vereine, Zusammenfassung, Waffen, Liste, Unterschriften.
 * opts: { periodLabel, showResults, showSignatureColumn, showShooterDeclaration, showClubConfirmation, filterNote }
 */
export function buildRecordHtml(data, opts, { shooter = null, clubs = [], createdIso = '' } = {}) {
  const period = `${formatShortDate(data.from)} – ${formatShortDate(data.to)}`;
  const footer = cssText(['Trainingsnachweis', shooter && shooter.name, period].filter(Boolean).join(' · '));
  const note = [opts.periodLabel, opts.filterNote].filter(Boolean).join(' · ');
  return `<style>@page { size: A4; margin: 14mm 12mm 16mm;
      @bottom-left { content: "${footer}"; font: 7pt Inter, sans-serif; color: #666; }
      @bottom-right { content: "Seite " counter(page) " von " counter(pages); font: 7pt Inter, sans-serif; color: #666; } }</style>
  <div class="tn-doc">
    <div class="tn-head">
      <div><h1>Trainingsnachweis Sportschießen</h1>
        <div class="tn-period">Zeitraum <b>${period}</b>${note ? ` (${e(note)})` : ''}</div></div>
      <div class="tn-meta">Erstellt am ${formatShortDate(createdIso)}<br>aus Schießtagebuch · ${plural(data.rows.length, 'Eintrag', 'Einträge')}</div>
    </div>
    <div class="tn-grid">${shooterBlock(shooter, clubs)}${summaryBlock(data)}</div>
    ${weaponBlock(data)}
    ${listTable(data, opts)}
    ${confirmBlocks(opts, clubs)}
  </div>`;
}

// Hinweis auf aktive Filter (für den Kopf des Dokuments)
export function describeRecordFilter({ types = null, locations = null } = {}, allLocations = []) {
  const parts = [];
  if (Array.isArray(types) && types.length < RECORD_TYPES.length) {
    parts.push(`nur ${RECORD_TYPES.filter(t => types.includes(t.id)).map(t => t.label).join(', ') || 'keine Art'}`);
  }
  if (Array.isArray(locations) && locations.length < allLocations.length) {
    const names = locations.map(l => l || 'ohne Stand');
    parts.push(names.length <= 2 ? names.join(', ') : `${names.length} Schießstände`);
  }
  return parts.join(' · ');
}
