// Gespeicherter Eintrag: Kurzfassung für die Tagebuch-Liste und Eckdaten für die Ansicht (reine Funktionen).
import { formatAwardResult, formatMatchPercent, formatPlacement, getCompetitionName, getPlacementParts, isCompetition } from './competition.js';
import { describeSensorProblems, describeSensorRun, formatSensorScore, formatSensorSeconds, getSensorName, hasSensor, isDryfire, summarizeSensor } from './sensor.js';
import { feelingLabel, getFeeling } from './feeling.js';
import { formatGermanDecimal, formatHitFactor, formatPercent, formatSeconds, formatShortDate, formatUpTo } from './format.js';
import { describeStance, frontSupportLabel, getStance, positionLabel, rearSupportLabel } from './position.js';
import { findProfileForState } from './profiles.js';
import { getShotsFired, getWeaponLabel } from './model.js';
import { describeFormatLong, describeScoring, getXLabel } from './scoring.js';
import { getSessionTypeConfig, getSessionTypeLabel } from './sessionType.js';
import { computeGroupStats, describeOffset, missText } from './shotPlot.js';
import { formatAvgSpread, formatSpread, formatSpreadMoa, spreadAngles } from './spread.js';
import { formatDuration, getDuration } from './stages.js';
import { computeStatistics } from './stats.js';

// Name des Wertungsmodus, sonst technische Beschreibung ("Ringe 0–10", "IPSC Minor")
export function getScoringLabel(entry, profiles = []) {
  const p = findProfileForState(profiles, entry);
  return p ? p.name : describeScoring(entry);
}

// Listenkarte – für alle Arten gleich aufgebaut:
//   Zeile 1: Datum · Art            | Hauptwert (Platz, sonst Ergebnis)
//   Zeile 2: Titel (Name; Training/Bewerb ohne Name: Wertung · Distanz; sonst Waffe)
//            | Zweitwert (bei Platz das Ergebnis, sonst Ø bzw. Punkte)
//   eigene Zeile: Körperhaltung und Auflage vorne („Liegend · Zweibein“), nur bei Langwaffen mit Angabe (Tagebuch)
//   Zeile 3: übrige Angaben in fester Reihenfolge: Waffe · Distanz · Sensor · Schießstand
//            (ohne Wertung – wie beim Training, wo sie im Titel steht; Distanz nur, wenn nicht im Titel)
export function summarizeEntry(entry, profiles = []) {
  const type = getSessionTypeConfig(entry);
  const ipsc = entry.scoringMode === 'ipsc';
  const name = getCompetitionName(entry);
  const weapon = type.weapon ? (getWeaponLabel(entry) || (type.live ? 'Ohne Waffe' : '')) : '';
  const distance = type.distance && !ipsc ? entry.distance : '';
  // Training (und Bewerb ohne Name): Disziplin wie „Fallscheibe · 200m“ als Titel, Waffe darunter
  const discipline = !name && type.live ? [getScoringLabel(entry, profiles), distance].filter(Boolean).join(' · ') : '';
  const sensor = type.result ? '' : sensorLabel(entry); // DryFire "MantisX", Training "MantisX Ø 85,3"
  const details = [
    name || discipline ? weapon : '',
    discipline ? '' : distance,
    sensor.toLowerCase() === name.toLowerCase() ? '' : sensor, // nicht doppelt, wenn der Name die Quelle ist
    entry.location
  ];
  const { result, extra } = summarizeResult(entry, type, ipsc);
  const parts = getPlacementParts(entry);
  return {
    date: formatShortDate(entry.date),
    type: getSessionTypeLabel(entry),
    competition: isCompetition(entry),
    highlight: type.placement, // Bewerb, Siegerehrung: Art hervorgehoben
    primary: parts ? `${parts.rank}${parts.of}` : result,
    secondary: parts ? result : extra,
    title: name || discipline || weapon || type.label,
    stance: describeStance(entry),
    subtitle: details.filter(Boolean).join(' · ')
  };
}

/** „von heute“ bzw. „vom 28.12.2026“ */
export const getEntryDayLabel = (day, today) => (day === today ? 'von heute' : `vom ${formatShortDate(day)}`);

// Titel natürlich sortiert: „Runde 3“ vor „Runde 10“, Groß-/Kleinschreibung egal
const TITLE_COLLATOR = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

/**
 * Tagebuch nach Datum: { date, ceremony, title, updatedAt } – am selben Tag zählt die Siegerehrung als zuletzt
 * (nach den Bewerben), dann nach Titel (natürlich sortiert), danach nach Bearbeitungsstand – alles in derselben
 * Richtung wie das Datum (neu → alt: Siegerehrung oben, „Runde 4“ über „Runde 3“).
 */
export function compareEntriesByDate(a, b, ascending = false) {
  const dir = ascending ? 1 : -1;
  return dir * ((a.date || '').localeCompare(b.date || '')
    || Number(Boolean(a.ceremony)) - Number(Boolean(b.ceremony))
    || TITLE_COLLATOR.compare(a.title || '', b.title || '')
    || (a.updatedAt || '').localeCompare(b.updatedAt || ''));
}

// Ergebnis und Zusatzwert je Art: Treffer (Training, Bewerb), Gesamtergebnis (Siegerehrung, Bewerb ohne Ablauf),
// Schusszahl (Weiterbildung, Training/Bewerb ohne Ablauf)
function summarizeResult(entry, type, ipsc) {
  // DryFire mit Sensor-Wertung: Ø Score, dazu die Trockenschüsse (Training: Treffer bleiben das Ergebnis)
  if (hasSensor(entry) && isDryfire(entry)) {
    const d = summarizeSensor(entry);
    // Nur Laser-Durchgänge (ohne Score 0–100): Ø Ring der Laser-Schüsse
    const laserRing = d.avgScore === null && d.laser && d.laser.ringAvg !== null ? `Ø Ring ${formatSensorScore(d.laser.ringAvg)}` : '';
    return { result: d.avgScore === null ? laserRing : `Ø ${formatSensorScore(d.avgScore)}`, extra: d.shots ? `${d.shots} Schuss` : '' };
  }
  if (!type.shooting) {
    const award = formatAwardResult(entry);
    const shots = shotCountText(entry, type);
    // Bewerb ohne Ablauf: Gesamtergebnis, daneben die Schusszahl
    return award ? { result: award, extra: type.noFormat ? shots : '' } : { result: shots, extra: '' };
  }
  const st = computeStatistics(entry);
  // Streuung: Ø Streukreis, dazu der Winkel (nur mit lesbarer Distanz); ohne Streukreis die Schusszahl
  if (entry.scoringMode === 'group') {
    return { result: formatAvgSpread(st) || (st.totalShots ? `${st.totalShots} Schuss` : ''), extra: formatSpreadMoa(entry, st.avgSpread) };
  }
  // Fallscheiben: Trefferquote statt Ø je Schuss
  if (entry.scoringMode === 'plates') return { result: `${st.totalScore} / ${st.maxTotal}`, extra: st.totalShots ? formatPercent(st.performancePct) : '' };
  if (!ipsc) return { result: `${st.totalScore} / ${st.maxTotal}`, extra: `Ø ${formatGermanDecimal(st.avgPerShotExact)}` };
  // IPSC: Hit Factor und Punkte; ohne Treffer (nur Schuss und Zeit erfasst) die Schusszahl statt der Punkte
  const shots = st.totalShots ? `${st.totalShots} Schuss` : '';
  if (hasIpscPoints(st)) return { result: `HF ${formatHitFactor(st.hitFactor)}`, extra: `${st.totalScore} Pkt.` };
  return st.hitFactor === null ? { result: shots, extra: st.time ? `${formatSeconds(st.time)} s` : '' } : { result: `HF ${formatHitFactor(st.hitFactor)}`, extra: shots };
}

// IPSC: Treffer oder Strafen erfasst (sonst gibt es keine Punkte)
const hasIpscPoints = (st) => st.stages.some(stage => stage.scored);

// Weiterbildung, ohne Ablauf: "120 Schuss" (nur wenn eingetragen)
// Sensor-Daten: DryFire "MantisX", Training "MantisX Ø 85,3" (mit Score); ohne Sensor ''
function sensorLabel(entry) {
  if (!hasSensor(entry)) return '';
  const name = getSensorName(entry);
  if (isDryfire(entry)) return name;
  const { avgScore } = summarizeSensor(entry);
  return avgScore === null ? name : `${name} Ø ${formatSensorScore(avgScore)}`;
}

const shotCountText = (entry, type) => (type.shotCount && entry.shotCount !== '' && entry.shotCount !== undefined
  ? `${getShotsFired(entry, 0)} Schuss` : '');

// Eckdaten für die schreibgeschützte Ansicht: [{ label, value }] (leere Werte entfallen); beim Gefühl zusätzlich feeling (1–5) für das Gesicht.
// Für alle Arten dieselbe Reihenfolge wie auf der Karte: Datum, Art, Platzierung, Waffe, Munition, Distanz, Körperhaltung und Auflage,
// Wertung, Ablauf, Dauer (IPSC), Schießstand, Gefühl – danach das Ergebnis.
export function describeEntryDetails(entry, profiles = []) {
  const type = getSessionTypeConfig(entry);
  const ipsc = entry.scoringMode === 'ipsc';
  const stance = getStance(entry);
  const rows = [
    ['Datum', formatShortDate(entry.date)],
    ['Art', [getSessionTypeLabel(entry), getCompetitionName(entry)].filter(Boolean).join(' – ')],
    ['Platzierung', formatPlacement(entry)],
    ['Match-Prozent', formatMatchPercent(entry)],
    ['Waffe', type.weapon ? getWeaponLabel(entry) : ''],
    ['Munition', type.live ? entry.ammo : ''],
    ['Distanz', type.distance && !ipsc ? entry.distance : ''],
    ['Körperhaltung', positionLabel(stance.position)],
    ['Auflage vorne', frontSupportLabel(stance.supportFront)],
    ['Auflage hinten', rearSupportLabel(stance.supportRear)],
    ['Ziel', stance.movingTarget ? 'Bewegt' : ''],
    ['Wertung', type.live || type.result ? getScoringLabel(entry, profiles) : sensorLabel(entry)],
    ['Ablauf', type.shooting ? describeFormatLong(entry) : ''],
    ['Dauer', formatDuration(getDuration(entry))],
    ['Schießstand', entry.location],
    ['Gefühl', feelingLabel(getFeeling(entry)), { feeling: getFeeling(entry) }],
    ...describeResultRows(entry, type, ipsc)
  ];
  return toDetailRows(rows);
}

function describeResultRows(entry, type, ipsc) {
  const sensor = sensorRows(entry);
  if (isDryfire(entry)) return sensor.length ? sensor : [];
  return [...describeHitRows(entry, type, ipsc), ...sensor];
}

// MantisX-Daten: DryFire als Ergebnis (Trockenschüsse), Training mit „MantisX“ vor den Bezeichnungen
function sensorRows(entry) {
  if (!hasSensor(entry)) return [];
  const d = summarizeSensor(entry);
  const dry = isDryfire(entry);
  const label = (text) => (dry ? text : `${getSensorName(entry)} ${text}`);
  return [
    [label('Ø Score'), d.avgScore === null ? '' : formatSensorScore(d.avgScore)],
    [label('Schuss'), d.shots ? (dry ? `${d.shots} (trocken)` : String(d.shots)) : ''],
    [label(dry ? 'Beste Ziehzeit' : 'beste Ziehzeit'), d.bestDraw === null ? '' : formatSensorSeconds(d.bestDraw)],
    [label('Ø Ziehzeit'), d.avgDraw === null ? '' : formatSensorSeconds(d.avgDraw)],
    [label(dry ? 'Bester Split' : 'bester Split'), d.bestSplit === null ? '' : formatSensorSeconds(d.bestSplit)],
    [label('Dauer'), d.duration === null ? '' : formatSensorSeconds(d.duration)],
    [label('Fehlerbilder'), describeSensorProblems(d.problems)],
    // Laser Academy: Punkte und Ringtreffer der Laser-Schüsse
    [label('Laser-Punkte'), d.laser ? String(d.laser.points) : ''],
    [label('Laser Ø Ring'), d.laser && d.laser.ringAvg !== null ? `${formatSensorScore(d.laser.ringAvg)} (${d.laser.ringHits} Ringtreffer)` : ''],
    ...d.runs.map((r, i) => [`Durchgang ${i + 1}`, describeSensorRun(r)])
  ];
}

// Rechnung hinter den Punkten; bei mehreren Stages nur, wenn sie aufgeht (jede Stage endet bei mindestens 0)
const pointsNote = (st) => (st.stages.length === 1 || st.hitPoints - st.penalties === st.totalScore
  ? ` (Treffer ${st.hitPoints} − Strafen ${st.penalties})` : '');

// Streuung: Streukreis in mm, MOA und mrad, Treffpunkt aller Runden
function spreadRows(entry, st) {
  const text = (mm) => {
    if (mm === null) return '';
    const angles = spreadAngles(entry, mm);
    return [formatSpread(mm), ...(angles ? [`${angles.moa} MOA`, `${angles.mrad} mrad`] : [])].join(' · ');
  };
  const group = computeGroupStats(entry.shotPlots);
  return [
    ['Schuss', st.totalShots || ''],
    ['Ø Streukreis', text(st.avgSpread)],
    ['Beste Runde', text(st.bestSpread)],
    ['Ø Abstand', st.avgRadius === null ? '' : `${formatUpTo(st.avgRadius, 1)} mm zum Treffpunkt der Runde`],
    ['Treffpunkt', group && group.count >= 2 ? describeOffset(group.meanX, group.meanY) : ''],
    ['Fehlschüsse', missText(st.misses)]
  ];
}

function describeHitRows(entry, type, ipsc) {
  if (!type.shooting) return [['Ergebnis', formatAwardResult(entry)], ['Schuss', shotCountText(entry, type)]];
  const st = computeStatistics(entry);
  if (ipsc) {
    return [
      ['Schuss', st.totalShots || ''],
      ['Punkte', hasIpscPoints(st) ? `${st.totalScore}${pointsNote(st)}` : ''],
      ['Strafen', st.penalties ? `${st.misses} M • ${st.noShoots} NS • ${st.procedurals} VF` : ''],
      ['Zeit', st.time ? `${formatSeconds(st.time)} s` : ''],
      ['Hit Factor', st.hitFactorManual ? `${formatHitFactor(st.hitFactor)} (manuell)` : formatHitFactor(st.hitFactor)]
    ];
  }
  if (entry.scoringMode === 'group') return spreadRows(entry, st);
  if (entry.scoringMode === 'plates') {
    return [
      ['Ergebnis', `${st.totalScore} / ${st.maxTotal} Treffer`],
      ['Fehler', st.totalShots ? String(st.misses) : ''],
      ['Trefferquote', st.totalShots ? formatPercent(st.performancePct) : ''],
      ['Ø je Runde', st.activeRoundsCount ? formatGermanDecimal(st.avgPerSeriesExact) : '']
    ];
  }
  return [
    ['Ergebnis', `${st.totalScore} / ${st.maxTotal}`],
    ['Ø je Serie', st.activeRoundsCount ? formatGermanDecimal(st.avgPerSeriesExact) : ''],
    ['Ø je Schuss', st.totalShots ? formatGermanDecimal(st.avgPerShotExact) : ''],
    [getXLabel(entry).long, st.xCount ? `${st.xCount}× ${getXLabel(entry).short}` : '']
  ];
}

const toDetailRows = (rows) => rows
  .map(([label, value, extra]) => ({ label, value: String(value === null || value === undefined ? '' : value).trim(), ...extra }))
  .filter(r => r.value);
