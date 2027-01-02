// Setup eines Eintrags im Editor: Waffe (mit Kaliber), Anschlag, Schießstand, Distanz-Chips, Wertungsmodus;
// Art, Ablauf und Ergebnis zeichnet discipline.js (renderDisciplineUI), die Munition ammo.js.
import { plural, sortByName } from '../core/format.js';
import { applyProfileToState, findProfileForState, ringMaxForProfile } from '../core/profiles.js';
import { applyWeaponToState, findWeaponForState, getActiveCaliber, groupWeaponsByType } from '../core/weapons.js';
import { countHits } from '../core/model.js';
import { FRONT_SUPPORT_GROUPS, getStance, offersPosition, offersRearSupport, POSITIONS, REAR_SUPPORTS } from '../core/position.js';
import { findRangeForState, getRangeMeterDistances } from '../core/ranges.js';
import { countFilledStages, stageWords } from '../core/stages.js';
import { store } from '../store.js';
import { clearMismatchedAmmo, renderAmmoPresetsUI } from './ammo.js';
import { renderDisciplineUI } from './discipline.js';
import { addCurrentOption, addOption, byId, fillSelect, setChipOn } from './dom.js';
import { commitEditorChange, confirmHitLoss } from './editorChange.js';
import { renderSetupCardSummaries } from './setupCards.js';

const DEFAULT_DISTANCES = ['10m', '15m', '25m', '50m', '100m', '200m'];

export function selectWeaponById(id) {
  const weapon = store.customWeapons.find(w => w.id === id) || null;
  if (id && !weapon) return;
  applyWeaponToState(store.state, weapon);
  clearMismatchedAmmo(); // Munition eines anderen Kalibers passt nicht mehr
  commitEditorChange();
}

// Waffe mit mehreren Kalibern: Kaliber wählen
export function selectWeaponCaliber(caliber) {
  if (store.state.weaponCaliber === caliber) return;
  store.state.weaponCaliber = caliber;
  clearMismatchedAmmo();
  commitEditorChange();
}

export function selectScoringProfileById(id) {
  const profile = store.scoringProfiles.find(p => p.id === id);
  if (!profile) return;
  const apply = () => {
    applyProfileToState(store.state, profile, store.targets);
    store.activeStage = null;
    store.activeRound = 0;
    store.activeShot = 0;
    commitEditorChange();
  };
  // Auswahl bis zur Bestätigung zurücksetzen
  const revert = renderSetupUI;
  // Wechsel zwischen Ringen, IPSC, Fallscheiben und Streuung: Treffer passen nicht mehr zusammen
  if (profile.mode !== store.state.scoringMode) {
    const hits = countHits(store.state.rounds);
    const stages = countFilledStages(store.state);
    const lost = stages ? `${plural(stages, `${stageWords(store.state).one} mit Ergebnis wird`, `${stageWords(store.state).many} mit Ergebnis werden`)} dabei entfernt.`
      : `Die ${hits} eingetragenen Treffer werden dabei entfernt.`;
    confirmHitLoss({
      lost: hits + stages,
      title: 'Wertungsart wechseln?',
      message: `„${profile.name}“ nutzt ${{ ipsc: 'IPSC (Stages)', plates: 'Fallscheiben (Treffer/Fehler)', group: 'Streuung (Streukreis je Runde)' }[profile.mode] || 'Ringe/Punkte (Runden)'}. ${lost}`,
      okLabel: stages ? 'Entfernen' : 'Treffer entfernen',
      revert
    }, apply);
    return;
  }
  // Wertungsmodus mit kleinerem Höchstwert (z. B. Präzision 1–11 -> 1–10 + X)
  const { ringMax, lost } = ringMaxForProfile(store.state, profile, store.targets);
  confirmHitLoss({
    lost,
    title: 'Wertungsmodus wechseln?',
    message: `„${profile.name}“ wertet bis ${ringMax}. ${plural(lost, 'Treffer ist', 'Treffer sind')} höher und ${lost === 1 ? 'wird' : 'werden'} entfernt.`,
    revert
  }, apply);
}

function renderWeaponSelect() {
  const select = byId('selectWeapon');
  const current = findWeaponForState(store.customWeapons, store.state);
  const currentName = (store.state.weaponName || '').trim();
  fillSelect(select, [], { first: ['', store.customWeapons.length ? '— Waffe wählen —' : '— Noch keine Waffen in den Stammdaten —'] });
  groupWeaponsByType(store.customWeapons).forEach(g => {
    const og = document.createElement('optgroup');
    og.label = g.label;
    g.items.forEach(w => addOption(og, w.id, w.calibers.length ? `${w.name} (${w.calibers.join(', ')})` : w.name));
    select.appendChild(og);
  });
  select.value = current ? current.id : (currentName ? addCurrentOption(select, currentName) : '');

  // Kaliber-Schnellauswahl nur bei mehreren Kalibern
  const multi = Boolean(current && current.calibers.length > 1);
  byId('weaponCaliberWrap').classList.toggle('hidden', !multi);
  const chips = byId('weaponCaliberChips');
  chips.innerHTML = '';
  if (multi) {
    const active = getActiveCaliber(store.customWeapons, store.state);
    current.calibers.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.caliber = c;
      btn.textContent = c;
      btn.className = 'weapon-caliber-chip chip px-3.5 py-2 text-sm';
      setChipOn(btn, c === active);
      chips.appendChild(btn);
    });
  }
}

// Karte „Anschlag & Auflage“: Feld setzen; leer bzw. false = keine Angabe (das Feld fehlt dann)
export function setStanceField(field, value) {
  if (value) store.state[field] = value;
  else delete store.state[field];
  commitEditorChange();
}

const NO_STANCE = ['', '— Keine Angabe —'];

function renderStanceCard() {
  const st = store.state;
  byId('stanceCard').classList.toggle('hidden', !offersPosition(st));
  const stance = getStance(st);
  const options = (list) => list.map(x => [x.id, x.label]);
  fillSelect(byId('selectPosition'), options(POSITIONS), { first: NO_STANCE });
  byId('selectPosition').value = stance.position || '';
  const front = byId('selectSupportFront');
  fillSelect(front, [], { first: NO_STANCE });
  FRONT_SUPPORT_GROUPS.forEach(g => {
    const og = document.createElement('optgroup');
    og.label = g.label;
    options(g.items).forEach(([id, label]) => addOption(og, id, label));
    front.appendChild(og);
  });
  front.value = stance.supportFront || '';
  byId('supportRearWrap').classList.toggle('hidden', !offersRearSupport(st));
  fillSelect(byId('selectSupportRear'), options(REAR_SUPPORTS), { first: NO_STANCE });
  byId('selectSupportRear').value = stance.supportRear || '';
  byId('inputMovingTarget').checked = Boolean(stance.movingTarget);
}

export function selectRangeById(id) {
  const range = store.customRanges.find(r => r.id === id) || null;
  if (id && !range) return;
  store.state.rangeId = range ? range.id : '';
  store.state.location = range ? range.name : '';
  commitEditorChange();
}

function renderRangeSelect() {
  const select = byId('selectRange');
  const current = findRangeForState(store.customRanges, store.state);
  const currentName = (store.state.location || '').trim();
  fillSelect(select, sortByName(store.customRanges).map(r => [r.id, r.city ? `${r.name} (${r.city})` : r.name]),
    { first: ['', store.customRanges.length ? '— Kein Schießstand —' : '— Noch keine Schießstände in den Stammdaten —'] });
  select.value = current ? current.id : (currentName ? addCurrentOption(select, currentName) : '');
}

// Schnellauswahl Distanz: Distanzen des gewählten Stands, sonst Standardwerte
function renderDistanceChips() {
  const range = findRangeForState(store.customRanges, store.state);
  const rangeDistances = getRangeMeterDistances(range);
  const fromRange = rangeDistances.length > 0;
  const list = fromRange ? rangeDistances : DEFAULT_DISTANCES;
  const wrap = byId('distChips');
  const current = (store.state.distance || '').trim();
  wrap.innerHTML = '';
  list.forEach(d => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.dist = d;
    btn.textContent = d;
    btn.className = 'dist-chip chip py-2 px-1 text-xs truncate';
    setChipOn(btn, d === current);
    wrap.appendChild(btn);
  });
}

function renderProfileSelect() {
  const select = byId('selectScoringProfile');
  const current = findProfileForState(store.scoringProfiles, store.state);
  const empty = store.scoringProfiles.length ? '— Wertungsmodus wählen —' : '— Noch keine Wertungsmodi in den Stammdaten —';
  fillSelect(select, sortByName(store.scoringProfiles).map(p => [p.id, p.name]), { first: current ? null : ['', empty] });
  select.value = current ? current.id : '';
}

export function renderSetupUI() {
  const distInput = byId('inputDistance');
  if (document.activeElement !== distInput) distInput.value = store.state.distance;

  const dateInput = byId('inputDate');
  if (document.activeElement !== dateInput) dateInput.value = store.state.date;

  renderDistanceChips();
  renderRangeSelect();
  renderWeaponSelect();
  renderAmmoPresetsUI();
  renderStanceCard();
  renderProfileSelect();
  renderDisciplineUI();
  renderSetupCardSummaries();
}
