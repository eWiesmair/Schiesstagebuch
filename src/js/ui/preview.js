// Live-Vorschau der Grafik und Kurzinfos rund um die Vorschau.
import { renderCanvasTo } from '../core/canvas.js';
import { formatGermanDate, formatGermanDecimal } from '../core/format.js';
import { describeFormat, describeScoring, getSessionTypeLabel } from '../core/scoring.js';
import { findProfileForState } from '../core/masterdata.js';
import { store } from '../store.js';

export const canvas = document.getElementById('previewCanvas');
export const ctx = canvas.getContext('2d');

export function renderCanvas() {
  const stats = renderCanvasTo(ctx, store.state);

  document.getElementById('headerSummaryBadge').textContent = `${stats.totalScore} / ${stats.maxTotal}`;

  const desktopHint = document.getElementById('desktopStatsHint');
  const xText = store.state.scoringMode === 'rings' && stats.xCount > 0 ? ` • ${stats.xCount}× X` : '';
  desktopHint.textContent = `Ø ${formatGermanDecimal(stats.avgPerSeriesExact)} / Serie${xText}`;

  document.getElementById('quickBarWeapon').textContent = (store.state.weaponName || '').trim() || 'Keine Waffe gewählt';
  document.getElementById('quickBarMeta').textContent = [
    store.state.distance || '–',
    formatGermanDate(store.state.date),
    getSessionTypeLabel(store.state),
    describeFormat(store.state),
    describeScoring(store.state)
  ].join(' • ');

  const profile = findProfileForState(store.scoringProfiles, store.state);
  document.getElementById('quickScoringLabel').textContent = `${profile ? profile.name : describeScoring(store.state)} • ${describeFormat(store.state)}`;

  renderCanvasMetaSummary();
}

export function renderCanvasMetaSummary() {
  const box = document.getElementById('canvasMetaSummary');
  const ammoEl = document.getElementById('metaSummaryAmmo');
  const locEl = document.getElementById('metaSummaryLocation');
  const notesEl = document.getElementById('metaSummaryNotes');

  const hasAmmo = Boolean((store.state.ammo || '').trim());
  const hasLoc = Boolean((store.state.location || '').trim());
  const hasNotes = Boolean((store.state.notes || '').trim());

  box.classList.toggle('hidden', !hasAmmo && !hasLoc && !hasNotes);
  ammoEl.classList.toggle('hidden', !hasAmmo);
  locEl.classList.toggle('hidden', !hasLoc);
  notesEl.classList.toggle('hidden', !hasNotes);

  if (hasAmmo) ammoEl.querySelector('span').textContent = store.state.ammo.trim();
  if (hasLoc) locEl.querySelector('span').textContent = store.state.location.trim();
  if (hasNotes) notesEl.textContent = store.state.notes.trim();
}
