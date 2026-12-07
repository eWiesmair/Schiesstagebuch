// Setup: Training/Bewerb (+ Bewerbsdaten), Runden × Schuss und Höchstwert.
import {
  MAX_RING_MAX, MAX_ROUNDS, MAX_TARGETS, MIN_RING_MAX, SESSION_TYPES
} from '../core/constants.js';
import { COMPETITION_REPORT_MAX, normalizePlacementNumber } from '../core/competition.js';
import { countHitsOutside, normalizeRounds, resolveFormat } from '../core/model.js';
import {
  clampInt, describeFormatLong, getRingMax, getRoundsCount, getSessionType, getShotsPerRound, isIpsc
} from '../core/scoring.js';
import { store } from '../store.js';
import { openConfirm, showToast } from './dialogs.js';
import { markDirty } from './draft.js';
import { renderAllEditorUI } from './editor.js';
import { renderCanvas } from './preview.js';


export function setSessionType(type) {
  const next = type === 'competition' ? 'competition' : 'training';
  if (getSessionType(store.state) === next) return;
  store.state.sessionType = next;
  markDirty();
  renderAllEditorUI();
  showToast(`${SESSION_TYPES[next].label} gewählt`);
}

// Ändert den Ablauf. Treffer, die nicht mehr hineinpassen, gehen erst nach Rückfrage verloren.
// Ändert den Ablauf (Runden × Schuss bzw. Anzahl Ziele). Treffer, die nicht mehr
// hineinpassen, gehen erst nach Rückfrage verloren.
export function applyFormat(roundsCount, shotsPerRound) {
  const st = store.state;
  const { roundsCount: rounds, shotsPerRound: shots } = resolveFormat({
    scoringMode: st.scoringMode,
    roundsCount: Number.isFinite(Number(roundsCount)) && String(roundsCount).trim() !== '' ? roundsCount : getRoundsCount(st),
    shotsPerRound: Number.isFinite(Number(shotsPerRound)) && String(shotsPerRound).trim() !== '' ? shotsPerRound : getShotsPerRound(st)
  });
  if (rounds === getRoundsCount(st) && shots === getShotsPerRound(st)) {
    renderDisciplineUI();
    return;
  }
  const label = isIpsc(st) ? `${rounds} ${rounds === 1 ? 'Ziel' : 'Ziele'}` : `${rounds} × ${shots}`;

  const apply = () => {
    st.roundsCount = rounds;
    st.shotsPerRound = shots;
    st.rounds = normalizeRounds(st.rounds, rounds, shots);
    store.activeRound = Math.min(store.activeRound, rounds - 1);
    store.activeShot = Math.min(store.activeShot, shots - 1);
    markDirty();
    renderAllEditorUI();
    showToast(`Ablauf: ${describeFormatLong(st)}`);
  };

  const lost = countHitsOutside(st.rounds, rounds, shots);
  if (lost > 0) {
    renderDisciplineUI(); // Eingabefelder bis zur Bestätigung auf den alten Stand
    openConfirm(
      'Ablauf verkleinern?',
      `${lost} ${lost === 1 ? 'eingetragener Treffer liegt' : 'eingetragene Treffer liegen'} außerhalb von ${label} und ${lost === 1 ? 'wird' : 'werden'} entfernt.`,
      apply
    );
  } else {
    apply();
  }
}

// Höchster Wert je Schuss in der Ringwertung (z. B. 10, 11 oder 5).
export function applyRingMax(value) {
  const st = store.state;
  const next = clampInt(value, MIN_RING_MAX, MAX_RING_MAX, getRingMax(st));
  if (next === getRingMax(st)) {
    renderDisciplineUI();
    return;
  }
  const tooHigh = (t) => /^\d+$/.test(t) && Number(t) > next;
  const lost = st.rounds.reduce((acc, row) => acc + row.filter(tooHigh).length, 0);

  const apply = () => {
    st.ringMax = next;
    st.rounds = st.rounds.map(row => row.map(t => (tooHigh(t) ? '' : t)));
    markDirty();
    renderAllEditorUI();
    showToast(`Wertung: 0 bis ${next}`);
  };

  if (lost > 0) {
    renderDisciplineUI();
    openConfirm(
      'Höchstwert verringern?',
      `${lost} ${lost === 1 ? 'Treffer ist' : 'Treffer sind'} höher als ${next} und ${lost === 1 ? 'wird' : 'werden'} entfernt.`,
      apply
    );
  } else {
    apply();
  }
}

// Eingaben zum Bewerb (Name, Platz, Teilnehmer, Bericht)
export function updateCompetitionField(field, value) {
  const st = store.state;
  if (field === 'placement' || field === 'participants') st[field] = normalizePlacementNumber(value);
  else st[field] = String(value || '');
  markDirty();
  if (field !== 'competitionReport') renderCanvas(); // Bericht ist nicht Teil der Standard-Grafik
  else updateReportCounter();
}

function updateReportCounter() {
  const len = String(store.state.competitionReport || '').length;
  document.getElementById('competitionReportCount').textContent = `${len} / ${COMPETITION_REPORT_MAX}`;
}

function setInputValue(id, value) {
  const el = document.getElementById(id);
  if (document.activeElement !== el) el.value = String(value);
}


export function renderDisciplineUI() {
  const st = store.state;
  const type = getSessionType(st);
  const rounds = getRoundsCount(st);
  const shots = getShotsPerRound(st);
  const ringMax = getRingMax(st);
  const isIpsc = st.scoringMode === 'ipsc';

  document.querySelectorAll('.session-type-btn').forEach(btn => {
    const active = btn.dataset.sessionType === type;
    btn.className = [
      'session-type-btn p-3 rounded-xl border text-left transition active:scale-95 touch-manipulation',
      active ? 'bg-gold-500/15 border-gold-400 text-white' : 'bg-tactical-950/70 border-white/10 text-slate-300 hover:bg-tactical-800'
    ].join(' ');
  });

  // Bewerbsdaten
  const isComp = type === 'competition';
  document.getElementById('competitionFields').classList.toggle('hidden', !isComp);
  setInputValue('inputCompetitionName', st.competitionName || '');
  setInputValue('inputPlacement', st.placement === '' || st.placement === undefined ? '' : st.placement);
  setInputValue('inputParticipants', st.participants === '' || st.participants === undefined ? '' : st.participants);
  setInputValue('inputCompetitionReport', st.competitionReport || '');
  updateReportCounter();

  document.getElementById('formatSummary').textContent = `${describeFormatLong(st)} = ${rounds * shots} ${isIpsc ? 'Treffer' : 'Schuss'}`;

  // Ringe/Punkte: Runden | Schuss/Runde | Höchstwert – IPSC: nur Ziele
  document.getElementById('roundsCountLabel').textContent = isIpsc ? 'Ziele' : 'Runden';
  document.getElementById('inputRoundsCount').max = isIpsc ? String(MAX_TARGETS) : String(MAX_ROUNDS);
  setInputValue('inputRoundsCount', rounds);
  setInputValue('inputShotsPerRound', shots);
  setInputValue('inputRingMax', ringMax);
  ['shotsPerRoundWrap', 'ringMaxWrap'].forEach(id => document.getElementById(id).classList.toggle('hidden', isIpsc));
  document.getElementById('formatGrid').className = `grid ${isIpsc ? 'grid-cols-1' : 'grid-cols-3'} gap-2`;
  document.getElementById('formatHint').textContent = isIpsc
    ? `Je Ziel ${shots} Treffer (A / C / D / M). Bis ${MAX_TARGETS} Ziele.`
    : 'Je 1–20. Höchstwert = bester Wert je Schuss (z. B. 10 oder 11); 0 = Fehlschuss, X zählt wie der Höchstwert.';

  // Distanz nur bei Ring-/Punktewertung
  document.getElementById('distanceWrap').classList.toggle('hidden', isIpsc);
}

// Für "Neue Aktivität" und "Als Vorlage": Einstellungen übernehmen, Treffer & Protokoll leeren
export function pickDiscipline(source) {
  const keys = [
    'sessionType', 'competitionName', 'weaponName', 'weaponIcon', 'ammo',
    'scoringProfileId', 'scoringMode', 'ipscFactor', 'targetType', 'sortRoundHitsDesc', 'showXCount',
    'distance', 'roundsCount', 'shotsPerRound', 'ringMax', 'location'
  ];
  return Object.fromEntries(keys.map(k => [k, source[k]]));
}
