// Live-Vorschau der Grafik und Kurzinfos rund um die Vorschau.
import { renderCanvasTo } from '../core/canvas.js';
import { formatAwardResult, formatPlacement } from '../core/competition.js';
import { formatDryfireScore, hasDryfireSensor, summarizeDryfire } from '../core/dryfire.js';
import { isShootingSession } from '../core/sessionType.js';
import { formatGermanDate, formatGermanDecimal, formatPercent } from '../core/format.js';
import { describeFormat, describeScoring, getSessionTypeLabel, getXLabel } from '../core/scoring.js';
import { findProfileForState } from '../core/masterdata.js';
import { getWeaponLabel } from '../core/model.js';
import { store } from '../store.js';
import { byId } from './dom.js';

export const canvas = byId('previewCanvas');
export const ctx = canvas.getContext('2d');

export function renderCanvas() {
  const stats = renderCanvasTo(ctx, store.state);

  // Ohne Schussdaten: Art (Siegerehrung: Platz bzw. Gesamtergebnis) statt Trefferwertung
  // DryFire mit MantisX: Ø Score
  const dryfire = hasDryfireSensor(store.state) ? summarizeDryfire(store.state) : null;
  byId('headerSummaryBadge').textContent = isShootingSession(store.state)
    ? `${stats.totalScore} / ${stats.maxTotal}`
    : (dryfire && dryfire.avgScore !== null ? `Ø Score ${formatDryfireScore(dryfire.avgScore)}`
      : (formatPlacement(store.state) || formatAwardResult(store.state) || getSessionTypeLabel(store.state)));

  const desktopHint = byId('desktopStatsHint');
  const xText = store.state.scoringMode === 'rings' && stats.xCount > 0 ? ` • ${stats.xCount}× ${getXLabel(store.state).short}` : '';
  desktopHint.textContent = store.state.scoringMode === 'plates'
    ? `${stats.totalShots ? formatPercent(stats.performancePct) : '–'} Trefferquote`
    : `Ø ${formatGermanDecimal(stats.avgPerSeriesExact)} / Serie${xText}`;

  byId('quickBarWeapon').textContent = getWeaponLabel(store.state) || 'Keine Waffe gewählt';
  byId('quickBarMeta').textContent = [
    store.state.distance || '–',
    formatGermanDate(store.state.date),
    getSessionTypeLabel(store.state),
    describeFormat(store.state),
    describeScoring(store.state)
  ].join(' • ');

  const profile = findProfileForState(store.scoringProfiles, store.state);
  byId('quickScoringLabel').textContent = `${profile ? profile.name : describeScoring(store.state)} • ${describeFormat(store.state)}`;

  renderCanvasMetaSummary();
}

export function renderCanvasMetaSummary() {
  const box = byId('canvasMetaSummary');
  const ammoEl = byId('metaSummaryAmmo');
  const locEl = byId('metaSummaryLocation');

  const hasAmmo = Boolean((store.state.ammo || '').trim());
  const hasLoc = Boolean((store.state.location || '').trim());

  box.classList.toggle('hidden', !hasAmmo && !hasLoc);
  ammoEl.classList.toggle('hidden', !hasAmmo);
  locEl.classList.toggle('hidden', !hasLoc);

  if (hasAmmo) ammoEl.querySelector('span').textContent = store.state.ammo.trim();
  if (hasLoc) locEl.querySelector('span').textContent = store.state.location.trim();
}
