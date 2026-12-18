// Editor → Karte MantisX → „Durchgang verschieben …“: einen Durchgang (Sensor-Daten) in eine andere Aktivität
// (Training/DryFire) verschieben. Beide Einträge werden zusammen gespeichert (Journal → Cloud-Abgleich).
import { dbPutSessions } from '../core/db.js';
import { formatShortDate, plural } from '../core/format.js';
import { cloneSessionToEditor, getWeaponLabel } from '../core/model.js';
import { canMoveRunsFrom, listMoveTargets, MOVE_RUN_REASONS, planMoveSensorRun } from '../core/moveRun.js';
import { describeSensorRun, isEmptySensorRun } from '../core/sensor.js';
import { getSessionTypeLabel } from '../core/sessionType.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { saveDraftToLocal } from './draft.js';
import { renderAllEditorUI } from './editor.js';
import { prepareSessionForStore, upsertStoreSessions } from './sessions.js';

const modal = () => byId('moveRunModal');
let current = { sourceId: null, onMoved: null };

const findSession = (id) => store.sessions.find(s => s.id === id) || null;
const runsText = (n) => `${plural(n, 'Durchgang', 'Durchgänge')}`;

export function describeMoveTarget({ session, runs, full }) {
  const weapon = getWeaponLabel(session);
  return [formatShortDate(session.date), getSessionTypeLabel(session), weapon, runs ? runsText(runs) : 'ohne Durchgänge']
    .filter(Boolean).join(' · ') + (full ? ' – nicht möglich' : '');
}

export function canMoveRunsFromEntry(id) {
  return canMoveRunsFrom(findSession(id));
}

// Aktivität mit ungespeicherten Änderungen im Editor: nicht verändern (sonst überschreibt das Speichern den Stand)
const openInEditor = (...ids) => store.isDirty && ids.includes(store.state && store.state.id);

function renderTargets() {
  const source = findSession(current.sourceId);
  const select = byId('selectMoveRunTarget');
  const runIndex = Number(byId('selectMoveRun').value) || 0;
  const previous = select.value;
  const targets = listMoveTargets(store.sessions, source, runIndex);
  select.replaceChildren(...targets.map(t => {
    const opt = new Option(describeMoveTarget(t), t.session.id);
    opt.disabled = t.full;
    return opt;
  }));
  if (!targets.length) select.append(Object.assign(new Option('Keine andere Training- oder DryFire-Aktivität', ''), { disabled: true }));
  const firstFree = targets.find(t => !t.full);
  select.value = targets.some(t => t.session.id === previous && !t.full) ? previous : (firstFree ? firstFree.session.id : '');
  renderState();
}

function renderState() {
  const targetId = byId('selectMoveRunTarget').value;
  const blocked = Boolean(targetId) && openInEditor(current.sourceId, targetId);
  byId('moveRunHint').textContent = blocked
    ? 'Eine der Aktivitäten ist im Editor mit ungespeicherten Änderungen offen – erst speichern oder verwerfen.'
    : 'Nur Training und DryFire. Beide Aktivitäten werden gespeichert (auch im Cloud-Abgleich).';
  byId('moveRunHint').classList.toggle('text-amber-300', blocked);
  byId('btnMoveRunOk').disabled = !targetId || blocked;
}

export function openMoveRunModal(sourceId, onMoved) {
  const source = findSession(sourceId);
  if (!canMoveRunsFrom(source)) return;
  current = { sourceId, onMoved };
  const runs = cloneSessionToEditor(source).sensorRuns.filter(r => !isEmptySensorRun(r));
  byId('selectMoveRun').replaceChildren(...runs.map((r, i) => new Option(`${i + 1}. ${describeSensorRun(r)}`, String(i))));
  byId('selectMoveRun').value = '0';
  renderTargets();
  modal().classList.remove('hidden');
}

export function closeMoveRunModal() {
  modal().classList.add('hidden');
  current = { sourceId: null, onMoved: null };
}

async function runMove() {
  const source = findSession(current.sourceId);
  const target = findSession(byId('selectMoveRunTarget').value);
  if (!source || !target || openInEditor(source.id, target.id)) return;
  const plan = planMoveSensorRun(source, target, Number(byId('selectMoveRun').value) || 0);
  if (!plan.ok) { showToast(MOVE_RUN_REASONS[plan.reason] || 'Verschieben nicht möglich'); return; }
  const written = [prepareSessionForStore(plan.source), prepareSessionForStore(plan.target)];
  try {
    await dbPutSessions(written); // beide oder keiner
  } catch (err) {
    console.error('Durchgang verschieben fehlgeschlagen:', err);
    showToast('Verschieben fehlgeschlagen – es wurde nichts geändert.');
    return;
  }
  upsertStoreSessions(written);
  // Im Editor ohne Änderungen geöffnet: auf den neuen Stand bringen
  const inEditor = written.find(s => store.state && s.id === store.state.id);
  if (inEditor) {
    store.state = cloneSessionToEditor(inEditor);
    saveDraftToLocal();
    renderAllEditorUI();
  }
  const onMoved = current.onMoved;
  closeMoveRunModal();
  const left = plan.source.sensorRuns.length;
  showToast(`Verschoben nach ${formatShortDate(target.date)} · ${getSessionTypeLabel(target)}${left ? '' : ' – hier keine Durchgänge mehr'}`);
  if (onMoved) onMoved(plan.source.id);
}

export function bindMoveRunEvents() {
  byId('selectMoveRun').addEventListener('change', renderTargets);
  byId('selectMoveRunTarget').addEventListener('change', renderState);
  byId('btnMoveRunOk').addEventListener('click', runMove);
  byId('btnMoveRunCancel').addEventListener('click', closeMoveRunModal);
  byId('btnMoveRunClose').addEventListener('click', closeMoveRunModal);
  modal().addEventListener('click', (e) => { if (e.target.id === 'moveRunModal') closeMoveRunModal(); });
}
