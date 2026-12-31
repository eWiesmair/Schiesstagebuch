// Setup-Karten im Editor (Allgemein, Waffe & Munition, Anschlag & Auflage, Wertung, Ergebnis, MantisX/Laser Academy, Notiz/Bericht):
// per Kopf auf- und zuklappbar. Standard: alle offen – beim Öffnen/Neuanlegen eines Eintrags wieder alle offen;
// zugeklappte Karten bleiben zu, solange man zwischen Treffer und Setup wechselt.
// Zugeklappt zeigt der Kopf eine Kurzinfo (Pille wie in den Einstellungen), offen die Knöpfe (z. B. „Stammdaten“).
import { awardResultUnit, formatMatchPercent } from '../core/competition.js';
import { findProfileForState } from '../core/profiles.js';
import { getWeaponLabel } from '../core/model.js';
import { describeStance, getStance } from '../core/position.js';
import { findRangeForState } from '../core/ranges.js';
import { describeFormat, describeScoring } from '../core/scoring.js';
import { filledRuns } from '../core/sensor.js';
import { getSessionTypeConfig, getSessionTypeLabel } from '../core/sessionType.js';
import { store } from '../store.js';
import { isSectionOpen, setSectionOpen, setSectionSummary } from './collapsible.js';
import { byId } from './dom.js';
import { formatDayMonth, formatPlain, plural } from '../core/format.js';

const SETUP_CARD_IDS = ['generalCard', 'weaponCard', 'stanceCard', 'scoringCard', 'resultCard', 'sensorBlock', 'notesCard'];

function setSetupCardOpen(cardId, open) {
  if (!open) renderSetupCardSummaries();
  setSectionOpen(cardId, open);
  byId(cardId)?.classList.toggle('is-collapsed', !open);
}

function isSetupCardOpen(cardId) {
  return isSectionOpen(cardId);
}

export function openAllSetupCards() {
  SETUP_CARD_IDS.forEach(id => setSetupCardOpen(id, true));
}

export function bindSetupCards() {
  SETUP_CARD_IDS.forEach(id => {
    byId(id)?.querySelector('.collapse-toggle')?.addEventListener('click', () => setSetupCardOpen(id, !isSetupCardOpen(id)));
  });
}

const filled = (v) => v !== '' && v !== undefined && v !== null;


// Kurzinfos der Karten aus dem aktuellen Stand (nur Anzeige)
export function getSetupCardSummaries(st, { ranges = [], profiles = [] } = {}) {
  const cfg = getSessionTypeConfig(st);
  const isIpsc = st.scoringMode === 'ipsc';
  const range = findRangeForState(ranges, st);
  const general = [
    getSessionTypeLabel(st),
    formatDayMonth(st.date),
    range ? range.name : String(st.location || '').trim()
  ].filter(Boolean).join(' · ');

  const weaponLabel = getWeaponLabel(st);
  const ammo = cfg.live ? String(st.ammo || '').trim() : '';
  const weapon = [weaponLabel || 'Keine Waffe', ammo].filter(Boolean).join(' · ');

  const stance = [describeStance(st), getStance(st).movingTarget ? 'bewegt' : ''].filter(Boolean).join(' · ') || 'Keine Angabe';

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
      ? `HF ${formatPlain(st.awardResult)}`
      : `${formatPlain(st.awardResult)}${filled(st.awardMax) ? ` / ${formatPlain(st.awardMax)}` : ''} ${awardResultUnit(st)}`;
  }
  const manualHf = isIpsc && filled(st.manualHitFactor) ? `HF ${formatPlain(st.manualHitFactor)}` : '';
  const result = [placement, formatMatchPercent(st), award, manualHf].filter(Boolean).join(' · ');

  const sensor = st.sensor ? plural(filledRuns(st.sensorRuns).length, 'Durchgang', 'Durchgänge') : 'Aus';

  const len = String(st.competitionReport || '').length;
  const notes = len ? `${len} Zeichen` : 'Leer';

  return { generalCard: general, weaponCard: weapon, stanceCard: stance, scoringCard: scoring, resultCard: result, sensorBlock: sensor, notesCard: notes };
}

export function renderSetupCardSummaries() {
  const summaries = getSetupCardSummaries(store.state, { ranges: store.customRanges, profiles: store.scoringProfiles });
  SETUP_CARD_IDS.forEach(id => setSectionSummary(id, summaries[id]));
}
