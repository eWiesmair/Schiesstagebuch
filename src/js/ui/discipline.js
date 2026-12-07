// Setup: Training/Bewerb (+ Bewerbsdaten), Runden × Schuss und Höchstwert.
import {
  MAX_RING_MAX, MIN_RING_MAX, SESSION_TYPES
} from '../core/constants.js';
import { COMPETITION_REPORT_MAX, normalizePlacementNumber } from '../core/competition.js';
import { countHitsOutside, getTargetPlan, normalizeRounds, reshapeIpscRows, resolveFormat } from '../core/model.js';
import {
  clampInt, describeFormatLong, getRingMax, getRoundsCount, getSessionType, getShotsPerRound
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
// Ringe/Punkte: Ablauf (Runden × Schuss) ändern. Treffer, die nicht mehr
// hineinpassen, gehen erst nach Rückfrage verloren.
export function applyFormat(roundsCount, shotsPerRound) {
  const st = store.state;
  const { roundsCount: rounds, shotsPerRound: shots } = resolveFormat({
    scoringMode: 'rings',
    roundsCount: Number.isFinite(Number(roundsCount)) && String(roundsCount).trim() !== '' ? roundsCount : getRoundsCount(st),
    shotsPerRound: Number.isFinite(Number(shotsPerRound)) && String(shotsPerRound).trim() !== '' ? shotsPerRound : getShotsPerRound(st)
  });
  if (rounds === getRoundsCount(st) && shots === getShotsPerRound(st)) {
    renderDisciplineUI();
    return;
  }
  const label = `${rounds} × ${shots}`;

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

// IPSC: Papierziele, Treffer je Papierziel und Stahlziele ändern
export function applyIpscFormat(changes) {
  const st = store.state;
  const old = resolveFormat(st);
  const num = (v, fallback) => (String(v ?? '').trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : fallback);
  const next = resolveFormat({
    scoringMode: 'ipsc',
    paperTargets: num(changes.paperTargets, old.paperTargets),
    hitsPerPaper: num(changes.hitsPerPaper, old.hitsPerPaper),
    steelTargets: num(changes.steelTargets, old.steelTargets)
  });
  if (next.paperTargets === old.paperTargets && next.hitsPerPaper === old.hitsPerPaper && next.steelTargets === old.steelTargets) {
    renderDisciplineUI();
    return;
  }
  const { rows, lost } = reshapeIpscRows(st.rounds, old, next);
  const apply = () => {
    Object.assign(st, next, { rounds: rows });
    store.activeRound = Math.min(store.activeRound, rows.length - 1);
    store.activeShot = Math.min(store.activeShot, rows[store.activeRound].length - 1);
    markDirty();
    renderAllEditorUI();
    showToast(`Ablauf: ${describeFormatLong(st)}`);
  };
  if (lost > 0) {
    renderDisciplineUI();
    openConfirm(
      'Ziele verringern?',
      `${lost} ${lost === 1 ? 'eingetragener Treffer passt' : 'eingetragene Treffer passen'} nicht mehr in den neuen Ablauf und ${lost === 1 ? 'wird' : 'werden'} entfernt.`,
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

  const slots = getTargetPlan(st).reduce((acc, row) => acc + row.slots, 0);
  document.getElementById('formatSummary').textContent = `${describeFormatLong(st)} = ${slots} ${isIpsc ? 'Treffer' : 'Schuss'}`;

  // Ringe/Punkte: Runden | Schuss/Runde | Höchstwert – IPSC: Papierziele | Treffer/Papier | Stahlziele
  document.getElementById('formatGrid').classList.toggle('hidden', isIpsc);
  document.getElementById('ipscFormatGrid').classList.toggle('hidden', !isIpsc);
  setInputValue('inputRoundsCount', rounds);
  setInputValue('inputShotsPerRound', shots);
  setInputValue('inputRingMax', ringMax);
  setInputValue('inputPaperTargets', st.paperTargets);
  setInputValue('inputHitsPerPaper', st.hitsPerPaper);
  setInputValue('inputSteelTargets', st.steelTargets);
  document.getElementById('formatHint').textContent = isIpsc
    ? 'Papierziele: A / C / D / M, N/A = Treffer nicht gewertet (z. B. nur 1 Treffer gefordert). Stahlziele (Popper, Platten): S = fällt (5 Pkt.), M = Fehler.'
    : 'Je 1–20. Höchstwert = bester Wert je Schuss (z. B. 10 oder 11); 0 = Fehlschuss, X zählt wie der Höchstwert.';

  // Distanz nur bei Ring-/Punktewertung
  document.getElementById('distanceWrap').classList.toggle('hidden', isIpsc);
}

// Für "Neue Aktivität" und "Als Vorlage": Einstellungen übernehmen, Treffer leeren
export function pickDiscipline(source) {
  const keys = [
    'sessionType', 'competitionName', 'weaponName', 'weaponCaliber', 'weaponIcon', 'ammo',
    'scoringProfileId', 'scoringMode', 'ipscFactor', 'targetType', 'sortRoundHitsDesc', 'showXCount',
    'distance', 'roundsCount', 'shotsPerRound', 'ringMax', 'paperTargets', 'hitsPerPaper', 'steelTargets', 'location'
  ];
  return Object.fromEntries(keys.map(k => [k, source[k]]));
}
