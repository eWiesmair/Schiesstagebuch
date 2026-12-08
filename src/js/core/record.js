// Trainingsnachweis (Druck / PDF): Zeitraum, Filter, Kennzahlen und HTML-Dokument – reine Funktionen.
import { formatPlacement, getCompetitionName, isCompetition } from './competition.js';
import { escapeHtml, formatHitFactor, formatShortDate } from './format.js';
import { findProfileForState } from './masterdata.js';
import { cloneSessionToEditor, getWeaponLabel } from './model.js';
import { describeFederation, describeMembership } from './people.js';
import { findRangeForState } from './ranges.js';
import { describeFormat, describeScoring } from './scoring.js';
import { chronological } from './session.js';
import { computeStatistics } from './stats.js';

export const RECORD_PERIODS = [
  { id: '12m', label: 'Letzte 12 Monate' },
  { id: 'year', label: 'Dieses Jahr' },
  { id: 'lastYear', label: 'Vorjahr' },
  { id: 'custom', label: 'Frei wählen' }
];
export const RECORD_TYPES = [
  { id: 'all', label: 'Alle' },
  { id: 'training', label: 'Nur Training' },
  { id: 'competition', label: 'Nur Bewerb' }
];

export const DEFAULT_RECORD_OPTIONS = {
  period: '12m',
  from: '',
  to: '',
  type: 'all',
  showResults: true,
  showSignatureColumn: true,
  showShooterDeclaration: true,
  showClubConfirmation: true,
  excludedClubIds: [] // abgewählte Vereine (neue Vereine sind damit automatisch ausgewählt)
};

const MONTHS = ['Jän', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Gespeicherte Optionen in gültige Form bringen (unbekannte Werte -> Standard)
export function sanitizeRecordOptions(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const bool = (k) => (typeof src[k] === 'boolean' ? src[k] : DEFAULT_RECORD_OPTIONS[k]);
  return {
    period: RECORD_PERIODS.some(p => p.id === src.period) ? src.period : DEFAULT_RECORD_OPTIONS.period,
    from: ISO.test(src.from || '') ? src.from : '',
    to: ISO.test(src.to || '') ? src.to : '',
    type: RECORD_TYPES.some(t => t.id === src.type) ? src.type : DEFAULT_RECORD_OPTIONS.type,
    showResults: bool('showResults'),
    showSignatureColumn: bool('showSignatureColumn'),
    showShooterDeclaration: bool('showShooterDeclaration'),
    showClubConfirmation: bool('showClubConfirmation'),
    excludedClubIds: Array.isArray(src.excludedClubIds) ? src.excludedClubIds.filter(id => typeof id === 'string') : []
  };
}

const pad = (n) => String(n).padStart(2, '0');
const toIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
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
    let from = ISO.test(custom.from || '') ? custom.from : toIso(yearAgo);
    let to = ISO.test(custom.to || '') ? custom.to : todayIso;
    if (from > to) [from, to] = [to, from];
    return { from, to };
  }
  return { from: toIso(yearAgo), to: todayIso };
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
 * filter: { from, to, type: 'all' | 'training' | 'competition', locations: null (alle) | ['Stand A', ''] }
 */
export function filterRecordSessions(sessions, { from, to, type = 'all', locations = null } = {}) {
  const wanted = Array.isArray(locations) ? new Set(locations.map(l => String(l).trim().toLowerCase())) : null;
  return (sessions || [])
    .filter(s => ISO.test(s.date || '') && (!from || s.date >= from) && (!to || s.date <= to))
    .filter(s => type === 'all' || (type === 'competition') === isCompetition(s))
    .filter(s => !wanted || wanted.has(locationKey(s).toLowerCase()))
    .sort(chronological);
}

// Kalendermonate des Zeitraums: [{ key: '2026-01', label: 'Jän', year: 2026, count }]
export function buildMonthStrip(from, to, sessions) {
  const out = [];
  if (!ISO.test(from || '') || !ISO.test(to || '')) return out;
  let [y, m] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  while ((y < ty || (y === ty && m <= tm)) && out.length < 120) {
    const key = `${y}-${pad(m)}`;
    out.push({ key, label: MONTHS[m - 1], year: y, count: sessions.filter(s => s.date.startsWith(key)).length });
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

// Kurzüberblick der letzten 12 Monate (Nachweis-Seite, Startseite): { from, to, count, activeMonths, months }
export function summarizeRecentRecord(sessions, todayIso) {
  const { from, to } = resolveRecordPeriod('12m', todayIso);
  const list = filterRecordSessions(sessions, { from, to });
  const months = buildMonthStrip(from, to, list);
  return { from, to, count: list.length, activeMonths: months.filter(m => m.count > 0).length, months: months.length };
}

// Kurz- oder Langwaffe aus der Waffenart der Aktivität
export const weaponCategory = (icon) => (icon === 'ar' || icon === 'precision' ? 'Langwaffe' : 'Kurzwaffe');

const resultText = (ed, st) => (ed.scoringMode === 'ipsc' ? `HF ${formatHitFactor(st.hitFactor)}` : `${st.totalScore} / ${st.maxTotal}`);

/**
 * Inhalt des Nachweises aus den (bereits gefilterten) Einträgen.
 * Liefert Zeilen, Summen, Monatsübersicht und Übersicht je Waffe.
 */
export function buildRecordData(sessions, { from, to }, { profiles = [], ranges = [] } = {}) {
  const rows = sessions.map(s => {
    const ed = cloneSessionToEditor(s);
    const st = computeStatistics(ed);
    const range = findRangeForState(ranges, ed);
    const profile = findProfileForState(profiles, ed);
    return {
      date: ed.date,
      weekday: WEEKDAYS[parseIso(ed.date).getDay()],
      competition: isCompetition(ed),
      competitionName: getCompetitionName(ed),
      location: ed.location.trim(),
      locationPlace: range ? [range.zip, range.city].filter(Boolean).join(' ') : '',
      weapon: ed.weaponName.trim(),
      caliber: ed.weaponCaliber.trim(),
      weaponLabel: getWeaponLabel(ed),
      category: weaponCategory(ed.weaponIcon),
      discipline: profile ? profile.name : describeScoring(ed),
      format: describeFormat(ed),
      distance: ed.scoringMode === 'ipsc' ? '' : ed.distance.trim(),
      shots: st.totalShots,
      result: resultText(ed, st),
      placement: formatPlacement(ed)
    };
  });

  const weapons = new Map();
  rows.forEach(r => {
    const key = (r.weaponLabel || '').toLowerCase();
    const w = weapons.get(key) || { label: r.weaponLabel || 'Ohne Waffe', category: r.category, count: 0, shots: 0 };
    w.count += 1;
    w.shots += r.shots;
    weapons.set(key, w);
  });

  const months = buildMonthStrip(from, to, sessions);
  const competitions = rows.filter(r => r.competition).length;
  return {
    from,
    to,
    rows,
    months,
    // Alphanumerisch nach Waffenname (Zahlen natürlich: „P2“ vor „P10“); „Ohne Waffe“ zuletzt
    weapons: [...weapons.values()].sort((a, b) => (a.label === 'Ohne Waffe') - (b.label === 'Ohne Waffe')
      || a.label.localeCompare(b.label, 'de', { numeric: true, sensitivity: 'base' })),
    totals: {
      count: rows.length,
      training: rows.length - competitions,
      competition: competitions,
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
  return `<div class="tn-box"><h2>Zusammenfassung</h2>
    <div class="tn-kpis">
      <div><b>${t.count}</b><span>Termine</span></div>
      <div><b>${t.training} / ${t.competition}</b><span>Training / Bewerb</span></div>
      <div><b>${t.activeMonths}/${t.months}</b><span>Monate aktiv</span></div>
      <div><b>${t.shots.toLocaleString('de-AT')}</b><span>Schuss</span></div>
    </div>
    ${months ? `<div class="tn-months" style="grid-template-columns: repeat(${data.months.length === 13 ? 13 : Math.min(12, data.months.length)}, 1fr)">${months}</div>` : ''}
  </div>`;
}

function weaponBlock(data) {
  if (!data.weapons.length) return '';
  const rows = data.weapons.map(w => `<tr><td>${e(w.label)}</td><td>${w.category}</td><td class="tn-r">${w.count} ${w.count === 1 ? 'Termin' : 'Termine'}</td><td class="tn-r">${w.shots} Schuss</td></tr>`).join('');
  return `<div class="tn-box tn-gap"><h2>Waffen im Zeitraum</h2><table class="tn-wtab">${rows}</table></div>`;
}

function listTable(data, opts) {
  const head = [
    '<th class="tn-r">Nr.</th>', '<th>Datum</th>', '<th>Art</th>', '<th>Schießstand</th>', '<th>Waffe / Kaliber</th>',
    '<th>Disziplin</th>', '<th class="tn-r">Schuss</th>',
    opts.showResults ? '<th>Ergebnis</th>' : '',
    opts.showSignatureColumn ? '<th class="tn-sign">Bestätigung Standaufsicht</th>' : ''
  ].join('');
  const body = data.rows.map((r, i) => `<tr>
    <td class="tn-r">${i + 1}</td>
    <td class="tn-nowrap">${r.weekday} ${formatShortDate(r.date)}</td>
    <td>${r.competition ? `<b>Bewerb</b>${r.competitionName ? `<div class="tn-sub">${e(r.competitionName)}</div>` : ''}` : 'Training'}</td>
    <td>${r.location ? e(r.location) : '–'}${r.locationPlace ? `<div class="tn-sub">${e(r.locationPlace)}</div>` : ''}</td>
    <td>${r.weapon ? e(r.weapon) : '–'}<div class="tn-sub">${e([r.caliber, r.category].filter(Boolean).join(' · '))}</div></td>
    <td>${e(r.discipline)}<div class="tn-sub">${e([r.format, r.distance].filter(Boolean).join(' · '))}</div></td>
    <td class="tn-r">${r.shots}</td>
    ${opts.showResults ? `<td class="tn-res tn-nowrap">${e(r.result)}${r.placement ? `<div class="tn-sub">${e(r.placement)}</div>` : ''}</td>` : ''}
    ${opts.showSignatureColumn ? '<td class="tn-sign"></td>' : ''}
  </tr>`).join('');
  const t = data.totals;
  const tail = (opts.showResults ? 1 : 0) + (opts.showSignatureColumn ? 1 : 0);
  const sum = `<tr class="tn-sum"><td></td><td colspan="5">Summe: ${t.count} ${t.count === 1 ? 'Termin' : 'Termine'} (${t.training} Training, ${t.competition} Bewerb)</td><td class="tn-r">${t.shots}</td>${tail ? `<td colspan="${tail}"></td>` : ''}</tr>`;
  const empty = data.rows.length ? '' : `<tr><td colspan="${7 + tail}" class="tn-empty">Keine Einträge im gewählten Zeitraum.</td></tr>`;
  return `<table class="tn-list"><thead><tr>${head}</tr></thead><tbody>${body}${empty}${sum}</tbody></table>`;
}

function confirmBlocks(opts, clubs) {
  const boxes = [];
  if (opts.showShooterDeclaration) {
    boxes.push(`<div class="tn-box tn-confirm"><h2>Erklärung des Schützen</h2>
      <p>Ich bestätige, dass die oben aufgeführten Trainings und Bewerbe von mir persönlich durchgeführt wurden und die Angaben vollständig und richtig sind.</p>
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
      <div class="tn-meta">Erstellt am ${formatShortDate(createdIso)}<br>aus Schießtagebuch · ${data.totals.count} ${data.totals.count === 1 ? 'Eintrag' : 'Einträge'}</div>
    </div>
    <div class="tn-grid">${shooterBlock(shooter, clubs)}${summaryBlock(data)}</div>
    ${weaponBlock(data)}
    ${listTable(data, opts)}
    ${confirmBlocks(opts, clubs)}
    ${opts.showResults ? '<p class="tn-note">Ergebnisse dienen nur der Information.</p>' : ''}
  </div>`;
}

// Hinweis auf aktive Filter (für den Kopf des Dokuments)
export function describeRecordFilter({ type = 'all', locations = null } = {}, allLocations = []) {
  const parts = [];
  if (type === 'training') parts.push('nur Training');
  if (type === 'competition') parts.push('nur Bewerbe');
  if (Array.isArray(locations) && locations.length < allLocations.length) {
    const names = locations.map(l => l || 'ohne Stand');
    parts.push(names.length <= 2 ? names.join(', ') : `${names.length} Schießstände`);
  }
  return parts.join(' · ');
}
