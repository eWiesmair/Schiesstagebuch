// Live-Vorschau der Grafik und Kurzinfos rund um die Vorschau.
import { renderCanvasTo } from '../core/canvas.js';
import { formatAwardResult, formatPlacement } from '../core/competition.js';
import { formatSensorScore, hasSensor, summarizeSensor } from '../core/sensor.js';
import { isShootingSession } from '../core/sessionType.js';
import { formatGermanDecimal, formatPercent } from '../core/format.js';
import { describeScoring, getSessionTypeLabel, getXLabel } from '../core/scoring.js';
import { findProfileForState } from '../core/masterdata.js';
import { store } from '../store.js';
import { byId } from './dom.js';

export const canvas = byId('previewCanvas');
export const ctx = canvas.getContext('2d');

export function renderCanvas() {
  const stats = renderCanvasTo(ctx, store.state);

  // Ohne Schussdaten: Art (Siegerehrung: Platz bzw. Gesamtergebnis) statt Trefferwertung
  // DryFire mit MantisX: Ø Score
  const dryfire = hasSensor(store.state) ? summarizeSensor(store.state) : null;
  byId('headerSummaryBadge').textContent = isShootingSession(store.state)
    ? `${stats.totalScore} / ${stats.maxTotal}`
    : (dryfire && dryfire.avgScore !== null ? `Ø Score ${formatSensorScore(dryfire.avgScore)}`
      : (formatPlacement(store.state) || formatAwardResult(store.state) || getSessionTypeLabel(store.state)));

  const desktopHint = byId('desktopStatsHint');
  const xText = store.state.scoringMode === 'rings' && stats.xCount > 0 ? ` • ${stats.xCount}× ${getXLabel(store.state).short}` : '';
  desktopHint.textContent = store.state.scoringMode === 'plates'
    ? `${stats.totalShots ? formatPercent(stats.performancePct) : '–'} Trefferquote`
    : `Ø ${formatGermanDecimal(stats.avgPerSeriesExact)} / Serie${xText}`;

  const profile = findProfileForState(store.scoringProfiles, store.state);
  // Nur der Wertungsmodus – der Ablauf steht im Setup (sonst bricht die Zeile am Handy um)
  byId('quickScoringLabel').textContent = profile ? profile.name : describeScoring(store.state);
}

