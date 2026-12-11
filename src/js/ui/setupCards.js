// Setup-Karten im Editor (Allgemein, Waffe & Munition, Wertung, Ergebnis, MantisX, Notiz/Bericht):
// per Kopf auf- und zuklappbar. Standard: alle offen – beim Öffnen/Neuanlegen einer Aktivität wieder alle offen;
// zugeklappte Karten bleiben zu, solange man zwischen Treffer und Setup wechselt.
// Zugeklappt zeigt der Kopf eine Kurzinfo (Pille wie in den Einstellungen), offen die Knöpfe (z. B. „Stammdaten“).
import { awardResultUnit } from '../core/competition.js';
import { findProfileForState } from '../core/masterdata.js';
import { getWeaponLabel } from '../core/model.js';
import { findRangeForState } from '../core/ranges.js';
import { describeFormat, describeScoring } from '../core/scoring.js';
import { getSessionTypeConfig, getSessionTypeLabel } from '../core/sessionType.js';
import { store } from '../store.js';
import { isSectionOpen, setSectionOpen, setSectionSummary } from './collapsible.js';
import { byId } from './dom.js';

export const SETUP_CARD_IDS = ['generalCard', 'weaponCard', 'scoringCard', 'resultCard', 'sensorBlock', 'notesCard'];

export function setSetupCardOpen(cardId, open) {
  if (!open) renderSetupCardSummaries();
  setSectionOpen(cardId, open);
  byId(cardId)?.classList.toggle('is-collapsed', !open);
}

export function isSetupCardOpen(cardId) {
  return isSectionOpen(cardId);
}

export function openAllSetupCards() {
  SETUP_CARD_IDS.forEach(id => setSetupCardOpen(id, true));
}

export function bindSetupCards() {
  SETUP_CARD_IDS.forEach(id => {
    byId(id)?.querySelector('.master-toggle')?.addEventListener('click', () => setSetupCardOpen(id, !isSetupCardOpen(id)));
  });
}

const decimal = (v) => (v === '' || v === undefined || v === null ? '' : String(v).replace('.', ','));
const filled = (v) => v !== '' && v !== undefined && v !== null;

// "2026-12-11" → "11.12."
function shortDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  return m ? `${m[3]}.${m[2]}.` : '';
}

// Kurzinfos der Karten aus dem aktuellen Stand (nur Anzeige)
export function getSetupCardSummaries(st, { ranges = [], profiles = [] } = {}) {
  const cfg = getSessionTypeConfig(st);
  const isIpsc = st.scoringMode === 'ipsc';
  const range = findRangeForState(ranges, st);
  const general = [
    getSessionTypeLabel(st),
    shortDate(st.date),
    range ? range.name : String(st.location || '').trim()
  ].filter(Boolean).join(' · ');

  const weaponLabel = getWeaponLabel(st);
  const ammo = cfg.live ? String(st.ammo || '').trim() : '';
  const weapon = [weaponLabel || 'Keine Waffe', ammo].filter(Boolean).join(' · ');

  const withProfile = cfg.live || cfg.result;
  const profile = findProfileForState(profiles, st);
  const shotCount = cfg.shotCount && filled(st.shotCount) ? `${st.shotCount} Schuss` : '';
  const scoring = [
    withProfile ? (profile ? profile.name : describeScoring(st)) : '',
    withProfile && cfg.distance && !isIpsc ? String(st.distance || '').trim() : '',
    cfg.live && !cfg.noFormat ? describeFormat(st) : '',
    shotCount
  ].filter(Boolean).join(' · ');

  const placement = cfg.placement && filled(st.placement)
    ? `Platz ${st.placement}${filled(st.participants) ? ` / ${st.participants}` : ''}` : '';
  let award = '';
  if (cfg.result && filled(st.awardResult)) {
    award = isIpsc
      ? `HF ${decimal(st.awardResult)}`
      : `${decimal(st.awardResult)}${filled(st.awardMax) ? ` / ${decimal(st.awardMax)}` : ''} ${awardResultUnit(st)}`;
  }
  const manualHf = isIpsc && filled(st.manualHitFactor) ? `HF ${decimal(st.manualHitFactor)}` : '';
  const result = [placement, award, manualHf].filter(Boolean).join(' · ');

  const runs = Array.isArray(st.sensorRuns) ? st.sensorRuns.length : 0;
  const sensor = st.sensor ? `${runs} ${runs === 1 ? 'Durchgang' : 'Durchgänge'}` : 'Aus';

  const len = String(st.competitionReport || '').length;
  const notes = len ? `${len} Zeichen` : 'Leer';

  return { generalCard: general, weaponCard: weapon, scoringCard: scoring, resultCard: result, sensorBlock: sensor, notesCard: notes };
}

export function renderSetupCardSummaries() {
  const summaries = getSetupCardSummaries(store.state, { ranges: store.customRanges, profiles: store.scoringProfiles });
  SETUP_CARD_IDS.forEach(id => setSectionSummary(id, summaries[id]));
}
