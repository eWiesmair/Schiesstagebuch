// Setup: Art (Training, Bewerb, DryFire, Weiterbildung, Siegerehrung) mit ihren Feldern, Runden × Schuss und Höchstwert.
import {
  MAX_RING_MAX, MIN_RING_MAX, SESSION_TYPE_IDS, SESSION_TYPES
} from '../core/constants.js';
import { awardResultUnit, COMPETITION_REPORT_MAX, normalizeAwardResult, normalizePlacementNumber } from '../core/competition.js';
import { createSensorRun, isEmptySensorRun } from '../core/sensor.js';
import { countHitsOutside, getTargetPlan, normalizeRounds, normalizeShotCount, reshapeIpscRows, resolveFormat } from '../core/model.js';
import {
  clampInt, describeFormatLong, getRingMax, getRoundsCount, getSessionType, getShotsPerRound, isPlates
} from '../core/scoring.js';
import { canDefineFormat, getSessionTypeConfig, normalizeSessionType } from '../core/sessionType.js';
import { store } from '../store.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { markDirty } from './draft.js';
import { renderSensorUI } from './sensor.js';
import { renderAllEditorUI } from './editor.js';
import { renderIpscScoreCard } from './hits.js';
import { renderCanvas } from './preview.js';


// Wechsel der Art. DryFire, Weiterbildung und Siegerehrung haben keine Treffer, nur DryFire und Training
// MantisX-Daten: eingetragene Treffer bzw. Durchgänge gehen erst nach Rückfrage verloren.
export function setSessionType(type) {
  const next = normalizeSessionType(type);
  const st = store.state;
  if (getSessionType(st) === next) return;
  const t = SESSION_TYPES[next];
  const apply = () => {
    st.sessionType = next;
    if (!t.shooting) {
      st.rounds = st.rounds.map(row => row.map(() => ''));
      store.activeRound = 0;
      store.activeShot = 0;
    }
    if (!t.sensor) Object.assign(st, { sensor: '', sensorRuns: [] });
    markDirty();
    renderAllEditorUI();
    showToast(`${t.label} gewählt`);
  };
  const hits = t.shooting ? 0 : st.rounds.reduce((acc, row) => acc + row.filter(Boolean).length, 0);
  const runs = t.sensor || !st.sensor ? 0 : (st.sensorRuns || []).filter(r => !isEmptySensorRun(createSensorRun(r))).length;
  const lost = [
    hits ? `${hits} ${hits === 1 ? 'eingetragener Treffer wird' : 'eingetragene Treffer werden'} entfernt.` : '',
    runs ? `${runs} ${runs === 1 ? 'MantisX-Durchgang wird' : 'MantisX-Durchgänge werden'} entfernt.` : ''
  ].filter(Boolean);
  if (lost.length) {
    const why = hits && runs ? 'hat weder Treffer noch MantisX-Daten' : (hits ? 'hat keine Treffer' : 'hat keine MantisX-Daten');
    openConfirm(
      `${t.label} wählen?`,
      `${t.label} ${why}. ${lost.join(' ')}`,
      apply,
      { okLabel: hits ? 'Treffer entfernen' : 'Durchgänge entfernen' }
    );
  } else {
    apply();
  }
}

// Häkchen „Ablauf festlegen“ (Training, Bewerb). Ohne Ablauf keine Treffer (Schusszahl von Hand):
// eingetragene Treffer gehen erst nach Rückfrage verloren.
export function setWithFormat(on) {
  const st = store.state;
  const next = Boolean(on);
  if (!canDefineFormat(st) || (st.withFormat !== false) === next) {
    renderDisciplineUI();
    return;
  }
  const apply = () => {
    st.withFormat = next;
    if (next) {
      Object.assign(st, { shotCount: '', awardResult: '', awardMax: '' }); // Ergebnis kommt wieder aus den Treffern
    } else {
      st.rounds = st.rounds.map(row => row.map(() => ''));
      Object.assign(st, { ipscTime: '', ipscNoShoots: 0, ipscProcedurals: 0, manualHitFactor: '' });
      store.activeRound = 0;
      store.activeShot = 0;
    }
    markDirty();
    renderAllEditorUI();
    showToast(next ? `Ablauf: ${describeFormatLong(st)}` : 'Ohne Ablauf – keine Treffererfassung');
  };
  const hits = st.rounds.reduce((acc, row) => acc + row.filter(Boolean).length, 0);
  if (!next && hits > 0) {
    renderDisciplineUI(); // Häkchen bis zur Bestätigung gesetzt lassen
    openConfirm(
      'Ohne Ablauf erfassen?',
      `Ohne Ablauf gibt es keine Treffer. ${hits} ${hits === 1 ? 'eingetragener Treffer wird' : 'eingetragene Treffer werden'} entfernt.`,
      apply,
      { okLabel: 'Treffer entfernen' }
    );
  } else {
    apply();
  }
}

// Buttons der Arten (einmalig aus SESSION_TYPES)
function ensureSessionTypeButtons() {
  const wrap = byId('sessionTypeButtons');
  if (wrap.childElementCount) return;
  SESSION_TYPE_IDS.forEach((id, i) => {
    const t = SESSION_TYPES[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.sessionType = id;
    btn.dataset.span = String(i === SESSION_TYPE_IDS.length - 1 && SESSION_TYPE_IDS.length % 2 === 1);
    const title = document.createElement('div');
    title.className = 'text-sm font-bold';
    title.textContent = t.label;
    const hint = document.createElement('div');
    hint.className = 'text-[11px] text-slate-400 mt-0.5';
    hint.textContent = t.hint;
    btn.append(title, hint);
    btn.addEventListener('click', () => setSessionType(id));
    wrap.appendChild(btn);
  });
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

// Eingaben zum Bewerb (Name, Platz, Teilnehmer, Bericht, IPSC: Hit Factor von Hand) bzw. zur Siegerehrung (Gesamtergebnis, Höchstwert)
export function updateCompetitionField(field, value) {
  const st = store.state;
  if (field === 'placement' || field === 'participants') st[field] = normalizePlacementNumber(value);
  else if (field === 'awardResult' || field === 'awardMax' || field === 'manualHitFactor') st[field] = normalizeAwardResult(value);
  else if (field === 'shotCount') st[field] = normalizeShotCount(value);
  else st[field] = String(value || '');
  markDirty();
  // Bewerbsbericht ist nicht Teil der Standard-Grafik – die Notiz ohne Schussdaten schon
  if (field !== 'competitionReport' || !getSessionTypeConfig(st).shooting) renderCanvas();
  if (field === 'competitionReport') updateReportCounter();
  if (field === 'manualHitFactor') renderIpscScoreCard();
}

function updateReportCounter() {
  const len = String(store.state.competitionReport || '').length;
  byId('competitionReportCount').textContent = `${len} / ${COMPETITION_REPORT_MAX}`;
}

function setInputValue(id, value) {
  const el = byId(id);
  if (document.activeElement !== el) el.value = String(value);
}


export function renderDisciplineUI() {
  const st = store.state;
  const type = getSessionType(st);
  const rounds = getRoundsCount(st);
  const shots = getShotsPerRound(st);
  const ringMax = getRingMax(st);
  const isIpsc = st.scoringMode === 'ipsc';
  const plates = isPlates(st);

  ensureSessionTypeButtons();
  document.querySelectorAll('.session-type-btn, #sessionTypeButtons > button').forEach(btn => {
    const active = btn.dataset.sessionType === type;
    btn.setAttribute('aria-pressed', String(active));
    btn.className = [
      'session-type-btn p-3 rounded-xl border text-left transition active:scale-95 touch-manipulation',
      btn.dataset.span === 'true' ? 'col-span-2' : '',
      active ? 'bg-gold-500/15 border-gold-400 text-white' : 'bg-tactical-950/70 border-white/10 text-slate-300 hover:bg-tactical-800'
    ].join(' ');
  });

  // Felder je Art: Name/Titel, Platz, Gesamtergebnis, Bericht/Notiz
  const cfg = getSessionTypeConfig(st);
  byId('competitionFields').classList.toggle('hidden', !cfg.named);
  if (cfg.named) {
    byId('competitionNameLabel').textContent = cfg.nameLabel;
    byId('inputCompetitionName').placeholder = cfg.namePlaceholder;
    byId('competitionReportLabel').textContent = cfg.notesLabel;
    byId('inputCompetitionReport').placeholder = cfg.notesPlaceholder;
  }
  byId('placementFields').classList.toggle('hidden', !cfg.placement);
  byId('awardResultWrap').classList.toggle('hidden', !cfg.result);
  // Schusszahl von Hand: Weiterbildung und Siegerehrung hier, ohne Ablauf beim Ablauf (Karte Wertung)
  byId('shotCountWrap').classList.toggle('hidden', !cfg.shotCount || Boolean(cfg.noFormat));
  byId('shotCountHint').classList.toggle('hidden', cfg.counted); // Siegerehrung: zählt nicht in die Summen
  const shotCount = st.shotCount === '' || st.shotCount === undefined ? '' : st.shotCount;
  setInputValue('inputShotCount', shotCount);
  setInputValue('inputFormatShotCount', shotCount);
  byId('awardResultLabel').textContent = isIpsc ? 'Hit Factor (Gesamtwertung)' : `Gesamt${awardResultUnit(st).toLowerCase()}`;
  byId('inputAwardResult').placeholder = isIpsc ? 'z. B. 5,1234' : 'z. B. 1124';
  // Höchstwert der Gesamtwertung nur bei Ringen/Punkten; Hit Factor von Hand nur beim IPSC-Bewerb
  byId('awardMaxField').classList.toggle('hidden', isIpsc);
  byId('awardResultField').classList.toggle('col-span-2', isIpsc);
  byId('awardMaxLabel').textContent = `von max. ${awardResultUnit(st)} (optional)`;
  byId('manualHitFactorWrap').classList.toggle('hidden', !(type === 'competition' && isIpsc && cfg.shooting));
  // Bewerb ohne Ablauf: Grafik ohne Treffer, der Bericht steht darin wie eine Notiz
  byId('competitionReportHint').textContent = type === 'competition' && cfg.shooting
    ? 'Nicht in der Standard-Grafik – eigener Export „Bewerbsbericht“ (PNG im gleichen Design).'
    : 'Erscheint in der Grafik (gekürzt, wenn sie zu lang ist).';
  setInputValue('inputCompetitionName', st.competitionName || '');
  setInputValue('inputPlacement', st.placement === '' || st.placement === undefined ? '' : st.placement);
  setInputValue('inputParticipants', st.participants === '' || st.participants === undefined ? '' : st.participants);
  const decimal = (v) => (v === '' || v === undefined ? '' : String(v).replace('.', ','));
  setInputValue('inputAwardResult', decimal(st.awardResult));
  setInputValue('inputAwardMax', decimal(st.awardMax));
  setInputValue('inputManualHitFactor', decimal(st.manualHitFactor));
  setInputValue('inputCompetitionReport', st.competitionReport || '');
  updateReportCounter();

  // Ohne Schussdaten: keine Munition, kein Ablauf/keine Distanz (Weiterbildung: Schusszahl von Hand);
  // Wertungsmodus nur bei der Siegerehrung (Punkte oder Hit Factor).
  // Training/Bewerb ohne Ablauf: Munition, Wertungsmodus und Distanz bleiben, Schusszahl von Hand
  byId('weaponCard').classList.toggle('hidden', !cfg.weapon);
  byId('ammoBlock').classList.toggle('hidden', !cfg.live);
  byId('weaponCardTitle').textContent = cfg.live ? 'Waffe & Munition' : 'Waffe';
  // DryFire: Karte Wertung nur mit der Auswahl „Ohne Wertung“ / „MantisX“ und den Durchgängen;
  // Training: Wertungsmodus, Distanz, Ablauf und darunter das Häkchen „MantisX-Daten“
  const dryfire = type === 'dryfire';
  byId('scoringCard').classList.toggle('hidden', !cfg.live && !cfg.result && !cfg.sensor);
  byId('scoringProfileWrap').classList.toggle('hidden', dryfire);
  byId('scoringMasterBtn').classList.toggle('hidden', dryfire);
  byId('sensorBlock').classList.toggle('hidden', !cfg.sensor);
  if (cfg.sensor) renderSensorUI();
  byId('formatBlock').classList.toggle('hidden', !cfg.live);
  byId('inputWithFormat').checked = !cfg.noFormat;
  byId('formatDetails').classList.toggle('hidden', Boolean(cfg.noFormat));
  byId('formatSummary').classList.toggle('hidden', Boolean(cfg.noFormat));
  byId('formatShotCountWrap').classList.toggle('hidden', !cfg.noFormat);

  const slots = getTargetPlan(st).reduce((acc, row) => acc + row.slots, 0);
  byId('formatSummary').textContent = `${describeFormatLong(st)} = ${slots} ${isIpsc ? 'Treffer' : (plates ? 'Scheiben' : 'Schuss')}`;

  // Ringe/Punkte: Runden | Schuss/Runde | Höchstwert – IPSC: Papierziele | Treffer/Papier | Stahlziele
  // Fallscheiben: Runden | Scheiben/Runde (ohne Höchstwert)
  byId('formatGrid').classList.toggle('hidden', isIpsc);
  byId('formatGrid').classList.toggle('grid-cols-3', !plates);
  byId('formatGrid').classList.toggle('grid-cols-2', plates);
  byId('ringMaxWrap').classList.toggle('hidden', plates);
  byId('shotsPerRoundLabel').textContent = plates ? 'Scheiben / Runde' : 'Schuss / Runde';
  byId('ipscFormatGrid').classList.toggle('hidden', !isIpsc);
  setInputValue('inputRoundsCount', rounds);
  setInputValue('inputShotsPerRound', shots);
  setInputValue('inputRingMax', ringMax);
  setInputValue('inputPaperTargets', st.paperTargets);
  setInputValue('inputHitsPerPaper', st.hitsPerPaper);
  setInputValue('inputSteelTargets', st.steelTargets);
  byId('formatHint').textContent = isIpsc
    ? 'Papierziele: A / C / D / M, N/A = Treffer nicht gewertet (z. B. nur 1 Treffer gefordert). Stahlziele (Popper, Platten): S = fällt (5 Pkt.), M = Fehler.'
    : plates
      ? 'Je 1–20. Je Fallscheibe ein Feld: S = getroffen (fällt, 1 Treffer), M = Fehler (0).'
      : 'Je 1–20. Höchstwert = bester Wert je Schuss (z. B. 10 oder 11); 0 = Fehlschuss, X zählt wie der Höchstwert, N/A = Schuss nicht gewertet.';

  // Distanz bei Ringen/Punkten und Fallscheiben – auch ohne Ablauf (nicht bei IPSC)
  byId('distanceWrap').classList.toggle('hidden', isIpsc || !cfg.live);
}

// Für "Neue Aktivität" und "Als Vorlage": Einstellungen übernehmen, Treffer leeren
export function pickDiscipline(source) {
  const keys = [
    'sessionType', 'competitionName', 'weaponId', 'weaponName', 'weaponCaliber', 'weaponIcon', 'ammoId', 'ammo',
    'scoringProfileId', 'scoringMode', 'ipscFactor', 'targetType', 'targetFace', 'sortRoundHitsDesc', 'showXCount',
    'distance', 'withFormat', 'sensor', 'roundsCount', 'shotsPerRound', 'ringMax', 'paperTargets', 'hitsPerPaper', 'steelTargets', 'rangeId', 'location'
  ];
  return Object.fromEntries(keys.map(k => [k, source[k]]));
}
