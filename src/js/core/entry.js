// Gespeicherter Eintrag: Kurzfassung für die Tagebuch-Liste und Eckdaten für die Ansicht (reine Funktionen).
import { formatAwardResult, formatPlacement, getCompetitionName, getPlacementParts, isCompetition } from './competition.js';
import { formatGermanDecimal, formatHitFactor, formatSeconds, formatShortDate } from './format.js';
import { findProfileForState } from './masterdata.js';
import { getShotsFired, getWeaponLabel } from './model.js';
import { describeFormatLong, describeScoring, getSessionTypeLabel, getXLabel } from './scoring.js';
import { getSessionTypeConfig } from './sessionType.js';
import { computeStatistics } from './stats.js';

// Name des Wertungsmodus, sonst technische Beschreibung ("Ringe 0–10", "IPSC Minor")
export function getScoringLabel(entry, profiles = []) {
  const p = findProfileForState(profiles, entry);
  return p ? p.name : describeScoring(entry);
}

// Listenkarte: 3 Zeilen – Datum · Art | Hauptwert, Waffe · Distanz · Wertung | Zweitwert, Stand · Bewerb · Platz
export function summarizeEntry(entry, profiles = []) {
  const type = getSessionTypeConfig(entry);
  const base = {
    date: formatShortDate(entry.date),
    type: getSessionTypeLabel(entry),
    competition: isCompetition(entry),
    highlight: type.placement // Bewerb, Siegerehrung: Art hervorgehoben
  };
  if (!type.shooting) return { ...base, ...summarizeWithoutShots(entry, type, profiles) };
  const st = computeStatistics(entry);
  const ipsc = entry.scoringMode === 'ipsc';
  return {
    ...base,
    primary: ipsc ? `HF ${formatHitFactor(st.hitFactor)}` : `${st.totalScore} / ${st.maxTotal}`,
    // IPSC-Bewerb nur mit Hit Factor von Hand (ohne Treffer): keine Punkte
    secondary: ipsc ? (onlyManualHf(st) ? '' : `${st.totalScore} Pkt.`) : `Ø ${formatGermanDecimal(st.avgPerShotExact)}`,
    title: [getWeaponLabel(entry) || 'Ohne Waffe', ipsc ? '' : entry.distance, getScoringLabel(entry, profiles)]
      .filter(Boolean).join(' · '),
    subtitle: [entry.location, getCompetitionName(entry), formatPlacement(entry)].filter(Boolean).join(' · ')
  };
}

// IPSC-Bewerb: Hit Factor von Hand, aber weder Treffer noch Strafen erfasst
const onlyManualHf = (st) => st.hitFactorManual && st.totalShots === 0 && st.penalties === 0;

// DryFire, Weiterbildung, Siegerehrung: Name statt Waffe/Wertung, Platz und Gesamtergebnis statt Treffern
function summarizeWithoutShots(entry, type, profiles) {
  const name = getCompetitionName(entry);
  const weapon = type.weapon ? getWeaponLabel(entry) : '';
  const parts = getPlacementParts(entry);
  const award = formatAwardResult(entry);
  const shots = shotCountText(entry, type);
  return {
    primary: parts ? `${parts.rank}${parts.of}` : (award || shots),
    secondary: parts ? award : '',
    title: name || weapon || type.label,
    subtitle: [name ? weapon : '', type.result ? getScoringLabel(entry, profiles) : '', entry.location].filter(Boolean).join(' · ')
  };
}

// Weiterbildung: "120 Schuss" (nur wenn eingetragen)
const shotCountText = (entry, type) => (type.shotCount && entry.shotCount !== '' && entry.shotCount !== undefined
  ? `${getShotsFired(entry, 0)} Schuss` : '');

// Eckdaten für die schreibgeschützte Ansicht: [{ label, value }] (leere Werte entfallen)
export function describeEntryDetails(entry, profiles = []) {
  const type = getSessionTypeConfig(entry);
  if (!type.shooting) {
    return toDetailRows([
      ['Datum', formatShortDate(entry.date)],
      ['Art', [getSessionTypeLabel(entry), getCompetitionName(entry)].filter(Boolean).join(' – ')],
      ['Platzierung', formatPlacement(entry)],
      ['Ergebnis', formatAwardResult(entry)],
      ['Wertung', type.result ? getScoringLabel(entry, profiles) : ''],
      ['Waffe', type.weapon ? getWeaponLabel(entry) : ''],
      ['Schuss', shotCountText(entry, type)],
      ['Schießstand', entry.location]
    ]);
  }
  const st = computeStatistics(entry);
  const ipsc = entry.scoringMode === 'ipsc';
  const competitionName = getCompetitionName(entry);
  const rows = [
    ['Datum', formatShortDate(entry.date)],
    ['Art', [getSessionTypeLabel(entry), competitionName].filter(Boolean).join(' – ')],
    ['Platzierung', formatPlacement(entry)],
    ['Waffe', getWeaponLabel(entry)],
    ['Munition', entry.ammo],
    ['Schießstand', entry.location],
    ['Wertung', getScoringLabel(entry, profiles)],
    ['Distanz', ipsc ? '' : entry.distance],
    ['Ablauf', describeFormatLong(entry)]
  ];
  if (ipsc) {
    rows.push(
      ['Punkte', onlyManualHf(st) ? '' : `${st.totalScore} (Treffer ${st.hitPoints} − Strafen ${st.penalties})`],
      ['Strafen', st.penalties ? `${st.misses} M • ${st.noShoots} NS • ${st.procedurals} VF` : ''],
      ['Zeit', st.time ? `${formatSeconds(st.time)} s` : ''],
      ['Hit Factor', st.hitFactorManual ? `${formatHitFactor(st.hitFactor)} (von Hand)` : formatHitFactor(st.hitFactor)]
    );
  } else {
    rows.push(
      ['Ergebnis', `${st.totalScore} / ${st.maxTotal}`],
      ['Ø je Serie', st.activeRoundsCount ? formatGermanDecimal(st.avgPerSeriesExact) : ''],
      ['Ø je Schuss', st.totalShots ? formatGermanDecimal(st.avgPerShotExact) : ''],
      [getXLabel(entry).long, st.xCount ? `${st.xCount}× ${getXLabel(entry).short}` : '']
    );
  }
  return toDetailRows(rows);
}

const toDetailRows = (rows) => rows
  .map(([label, value]) => ({ label, value: String(value === null || value === undefined ? '' : value).trim() }))
  .filter(r => r.value);
