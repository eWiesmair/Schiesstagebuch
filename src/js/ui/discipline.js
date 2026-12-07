// Setup "Art & Ablauf": Training/Bewerb, Runden × Schuss und höchster Ringwert.
import {
  DEFAULT_RING_MAX, DEFAULT_ROUNDS_COUNT, DEFAULT_SHOTS_PER_ROUND, FORMAT_PRESETS, MAX_RING_MAX, MAX_ROUNDS,
  MAX_SHOTS_PER_ROUND, MIN_RING_MAX, MIN_ROUNDS, MIN_SHOTS_PER_ROUND, RING_MAX_PRESETS, SESSION_TYPES
} from '../core/constants.js';
import { COMPETITION_REPORT_MAX, normalizePlacementNumber } from '../core/competition.js';
import { countHitsOutside, normalizeRounds } from '../core/model.js';
import {
  clampInt, getRingMax, getRoundsCount, getSessionType, getShotsPerRound
} from '../core/scoring.js';
import { store } from '../store.js';
import { openConfirm, showToast } from './dialogs.js';
import { markDirty } from './draft.js';
import { renderAllEditorUI } from './editor.js';
import { renderCanvas } from './preview.js';

const CHIP_BASE = 'px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition active:scale-95 touch-manipulation';
const CHIP_ACTIVE = 'bg-gold-500/20 border-gold-400 text-gold-300';
const CHIP_IDLE = 'bg-tactical-850 hover:bg-tactical-800 border-white/10 text-slate-200';

export function setSessionType(type) {
  const next = type === 'competition' ? 'competition' : 'training';
  if (getSessionType(store.state) === next) return;
  store.state.sessionType = next;
  markDirty();
  renderAllEditorUI();
  showToast(`${SESSION_TYPES[next].label} gewählt`);
}

// Ändert den Ablauf. Treffer, die nicht mehr hineinpassen, gehen erst nach Rückfrage verloren.
export function applyFormat(roundsCount, shotsPerRound) {
  const st = store.state;
  const rounds = clampInt(roundsCount, MIN_ROUNDS, MAX_ROUNDS, getRoundsCount(st));
  const shots = clampInt(shotsPerRound, MIN_SHOTS_PER_ROUND, MAX_SHOTS_PER_ROUND, getShotsPerRound(st));
  if (rounds === getRoundsCount(st) && shots === getShotsPerRound(st)) {
    renderDisciplineUI();
    return;
  }

  const apply = () => {
    st.roundsCount = rounds;
    st.shotsPerRound = shots;
    st.ringRounds = normalizeRounds(st.ringRounds, rounds, shots);
    st.ipscRounds = normalizeRounds(st.ipscRounds, rounds, shots);
    store.activeRound = Math.min(store.activeRound, rounds - 1);
    store.activeShot = Math.min(store.activeShot, shots - 1);
    markDirty();
    renderAllEditorUI();
    showToast(`Ablauf: ${rounds} Runden × ${shots} Schuss`);
  };

  const lost = countHitsOutside(st.ringRounds, rounds, shots) + countHitsOutside(st.ipscRounds, rounds, shots);
  if (lost > 0) {
    renderDisciplineUI(); // Eingabefelder bis zur Bestätigung auf den alten Stand
    openConfirm(
      'Ablauf verkleinern?',
      `${lost} ${lost === 1 ? 'eingetragener Treffer liegt' : 'eingetragene Treffer liegen'} außerhalb von ${rounds} × ${shots} und ${lost === 1 ? 'wird' : 'werden'} entfernt.`,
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
  const lost = st.ringRounds.reduce((acc, row) => acc + row.filter(tooHigh).length, 0);

  const apply = () => {
    st.ringMax = next;
    st.ringRounds = st.ringRounds.map(row => row.map(t => (tooHigh(t) ? '' : t)));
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

function renderChips(containerId, items) {
  const wrap = document.getElementById(containerId);
  wrap.innerHTML = '';
  items.forEach(({ label, active, onClick, title }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `${CHIP_BASE} ${active ? CHIP_ACTIVE : CHIP_IDLE}`;
    btn.textContent = label;
    if (title) btn.title = title;
    btn.addEventListener('click', onClick);
    wrap.appendChild(btn);
  });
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
  document.getElementById('btnReportPng').classList.toggle('hidden', !isComp);
  setInputValue('inputCompetitionName', st.competitionName || '');
  setInputValue('inputPlacement', st.placement === '' || st.placement === undefined ? '' : st.placement);
  setInputValue('inputParticipants', st.participants === '' || st.participants === undefined ? '' : st.participants);
  setInputValue('inputCompetitionReport', st.competitionReport || '');
  updateReportCounter();

  document.getElementById('formatSummary').textContent =
    `${rounds} ${rounds === 1 ? 'Runde' : 'Runden'} × ${shots} Schuss = ${rounds * shots} Schuss`;

  renderChips('formatPresetChips', FORMAT_PRESETS.map(p => ({
    label: `${p.rounds} × ${p.shots}`,
    title: `${p.rounds} Runden je ${p.shots} Schuss`,
    active: p.rounds === rounds && p.shots === shots,
    onClick: () => applyFormat(p.rounds, p.shots)
  })));
  setInputValue('inputRoundsCount', rounds);
  setInputValue('inputShotsPerRound', shots);

  // Ringwertung
  document.getElementById('ringMaxWrap').classList.toggle('hidden', isIpsc);
  renderChips('ringMaxChips', RING_MAX_PRESETS.map(v => ({
    label: `0–${v}`,
    active: v === ringMax,
    onClick: () => applyRingMax(v)
  })));
  setInputValue('inputRingMax', ringMax);

  const slots = rounds * shots;
  const ringWord = ringMax === DEFAULT_RING_MAX ? 'Ringe' : 'Punkte';
  document.getElementById('modeRingsTitle').textContent = `${ringWord} (0–${ringMax} + X)`;
  document.getElementById('modeRingsSub').textContent = `Max. ${slots * ringMax} ${ringWord} • X = ${ringMax}`;
  document.getElementById('modeIpscSub').textContent = `Max. ${slots * 5} Punkte • Minor/Major`;
  document.getElementById('quickModeRings').textContent = `${ringWord} (0–${ringMax}/X)`;
}

// Für "Neues Training" und "Als Vorlage": Art & Ablauf übernehmen
export function pickDiscipline(source) {
  return {
    sessionType: getSessionType(source),
    roundsCount: source.roundsCount || DEFAULT_ROUNDS_COUNT,
    shotsPerRound: source.shotsPerRound || DEFAULT_SHOTS_PER_ROUND,
    ringMax: getRingMax(source),
    competitionName: source.competitionName || ''
  };
}
