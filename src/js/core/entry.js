// Gespeicherter Eintrag: Kurzfassung für die Tagebuch-Liste und Eckdaten für die Ansicht (reine Funktionen).
import { formatPlacement, getCompetitionName, isCompetition } from './competition.js';
import { formatGermanDecimal, formatHitFactor, formatSeconds, formatShortDate } from './format.js';
import { findProfileForState } from './masterdata.js';
import { getWeaponLabel } from './model.js';
import { describeFormatLong, describeScoring, getSessionTypeLabel } from './scoring.js';
import { computeStatistics } from './stats.js';

// Name des Wertungsmodus, sonst technische Beschreibung ("Ringe 0–10", "IPSC Minor")
export function getScoringLabel(entry, profiles = []) {
  const p = findProfileForState(profiles, entry);
  return p ? p.name : describeScoring(entry);
}

// Listenkarte: 3 Zeilen – Datum · Art | Hauptwert, Waffe · Distanz · Wertung | Zweitwert, Stand · Bewerb · Platz
export function summarizeEntry(entry, profiles = []) {
  const st = computeStatistics(entry);
  const ipsc = entry.scoringMode === 'ipsc';
  return {
    date: formatShortDate(entry.date),
    type: getSessionTypeLabel(entry),
    competition: isCompetition(entry),
    primary: ipsc ? `HF ${formatHitFactor(st.hitFactor)}` : `${st.totalScore} / ${st.maxTotal}`,
    secondary: ipsc ? `${st.totalScore} Pkt.` : `Ø ${formatGermanDecimal(st.avgPerShotExact)}`,
    title: [getWeaponLabel(entry) || 'Ohne Waffe', ipsc ? '' : entry.distance, getScoringLabel(entry, profiles)]
      .filter(Boolean).join(' · '),
    subtitle: [entry.location, getCompetitionName(entry), formatPlacement(entry)].filter(Boolean).join(' · ')
  };
}

// Eckdaten für die schreibgeschützte Ansicht: [{ label, value }] (leere Werte entfallen)
export function describeEntryDetails(entry, profiles = []) {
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
      ['Punkte', `${st.totalScore} (Treffer ${st.hitPoints} − Strafen ${st.penalties})`],
      ['Strafen', st.penalties ? `${st.misses} M • ${st.noShoots} NS • ${st.procedurals} VF` : ''],
      ['Zeit', st.time ? `${formatSeconds(st.time)} s` : ''],
      ['Hit Factor', formatHitFactor(st.hitFactor)]
    );
  } else {
    rows.push(
      ['Ergebnis', `${st.totalScore} / ${st.maxTotal}`],
      ['Ø je Serie', st.activeRoundsCount ? formatGermanDecimal(st.avgPerSeriesExact) : ''],
      ['Ø je Schuss', st.totalShots ? formatGermanDecimal(st.avgPerShotExact) : ''],
      ['Innenzehner', st.xCount ? `${st.xCount}× X` : '']
    );
  }
  return rows
    .map(([label, value]) => ({ label, value: String(value === null || value === undefined ? '' : value).trim() }))
    .filter(r => r.value);
}
