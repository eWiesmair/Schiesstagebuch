// Editor → Karte MantisX → „Durchgang verschieben …“: einen Durchgang (Sensor-Daten) in einen anderen Eintrag
// (Training/DryFire) verschieben. Beide Einträge werden zusammen gespeichert (Journal → Cloud-Abgleich).
import { dbPutSessions } from '../core/db.js';
import { formatShortDate, plural } from '../core/format.js';
import { cloneSessionToEditor, getWeaponLabel } from '../core/model.js';
import { canMoveRunsFrom, listMoveTargets, MOVE_RUN_REASONS, planMoveSensorRun } from '../core/moveRun.js';
import { describeSensorRun, filledRuns, isLaserRun } from '../core/sensor.js';
import { getSessionTypeLabel } from '../core/sessionType.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { hideModal, showModal } from './modal.js';
import { saveDraftToLocal } from './draft.js';
import { refreshView } from './router.js';
import { prepareSessionForStore, upsertStoreSessions } from './sessionStore.js';

let currentId = null; // Eintrag, aus dem verschoben wird

const findSession = (id) => store.sessions.find(s => s.id === id) || null;
const runsText = (n) => `${plural(n, 'Durchgang', 'Durchgänge')}`;

function describeMoveTarget({ session, runs, full }) {
  const weapon = getWeaponLabel(session);
  return [formatShortDate(session.date), getSessionTypeLabel(session), weapon, runs ? runsText(runs) : 'ohne Durchgänge']
    .filter(Boolean).join(' · ') + (full ? ' – nicht möglich' : '');
}

export function canMoveRunsFromEntry(id) {
  return canMoveRunsFrom(findSession(id));
}

// Eintrag mit ungespeicherten Änderungen im Editor: nicht verändern (sonst überschreibt das Speichern den Stand)
const openInEditor = (...ids) => store.isDirty && ids.includes(store.state && store.state.id);

function renderTargets() {
  const source = findSession(currentId);
  const select = byId('selectMoveRunTarget');
  const runIndex = Number(byId('selectMoveRun').value) || 0;
  const previous = select.value;
  const targets = listMoveTargets(store.sessions, source, runIndex);
  select.replaceChildren(...targets.map(t => {
    const opt = new Option(describeMoveTarget(t), t.session.id);
    opt.disabled = t.full;
    return opt;
  }));
  if (!targets.length) select.append(Object.assign(new Option('Kein passender Trainings- oder DryFire-Eintrag', ''), { disabled: true }));
  const firstFree = targets.find(t => !t.full);
  select.value = targets.some(t => t.session.id === previous && !t.full) ? previous : (firstFree ? firstFree.session.id : '');
  renderState();
}

function renderState() {
  const targetId = byId('selectMoveRunTarget').value;
  const blocked = Boolean(targetId) && openInEditor(currentId, targetId);
  const source = findSession(currentId);
  const run = source && filledRuns(source.sensorRuns)[Number(byId('selectMoveRun').value) || 0];
  byId('moveRunHint').textContent = blocked
    ? 'Einer der Einträge ist mit ungespeicherten Änderungen geöffnet. Bitte speichere oder verwirf sie zuerst.'
    : `Nur Training und DryFire${isLaserRun(run) ? ', nicht mit MantisX-Durchgängen' : ''}. Beide Einträge werden gespeichert (auch im Cloud-Abgleich).`;
  byId('moveRunHint').classList.toggle('text-amber-300', blocked);
  byId('btnMoveRunOk').disabled = !targetId || blocked;
}

export function openMoveRunModal(sourceId) {
  const source = findSession(sourceId);
  if (!canMoveRunsFrom(source)) return;
  currentId = sourceId;
  const runs = filledRuns(cloneSessionToEditor(source).sensorRuns);
  byId('selectMoveRun').replaceChildren(...runs.map((r, i) => new Option(`${i + 1}. ${describeSensorRun(r)}`, String(i))));
  byId('selectMoveRun').value = '0';
  renderTargets();
  showModal('moveRunModal', { dismiss: closeMoveRunModal });
}

function closeMoveRunModal() {
  hideModal('moveRunModal');
  currentId = null;
}

async function runMove() {
  const source = findSession(currentId);
  const target = findSession(byId('selectMoveRunTarget').value);
  if (!source || !target || openInEditor(source.id, target.id)) return;
  const plan = planMoveSensorRun(source, target, Number(byId('selectMoveRun').value) || 0);
  if (!plan.ok) { showToast(MOVE_RUN_REASONS[plan.reason] || 'Verschieben nicht möglich'); return; }
  const written = [prepareSessionForStore(plan.source), prepareSessionForStore(plan.target)];
  try {
    await dbPutSessions(written); // beide oder keiner
  } catch (err) {
    console.error('Durchgang verschieben fehlgeschlagen:', err);
    showToast('Verschieben fehlgeschlagen. Es wurde nichts geändert.');
    return;
  }
  upsertStoreSessions(written);
  // Im Editor ohne Änderungen geöffnet: auf den neuen Stand bringen
  const inEditor = written.find(s => store.state && s.id === store.state.id);
  if (inEditor) {
    store.state = cloneSessionToEditor(inEditor);
    saveDraftToLocal();
    refreshView('editor');
  }
  closeMoveRunModal();
  const left = plan.source.sensorRuns.length;
  showToast(`Verschoben nach ${formatShortDate(target.date)} · ${getSessionTypeLabel(target)}${left ? '' : '. Hier sind keine Durchgänge mehr vorhanden.'}`);
}

export function bindMoveRunEvents() {
  byId('selectMoveRun').addEventListener('change', renderTargets);
  byId('selectMoveRunTarget').addEventListener('change', renderState);
  byId('btnMoveRunOk').addEventListener('click', runMove);
  byId('btnMoveRunCancel').addEventListener('click', closeMoveRunModal);
  byId('btnMoveRunClose').addEventListener('click', closeMoveRunModal);
}
