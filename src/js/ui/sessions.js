// Tagebuch-Operationen: speichern, laden, löschen, Vorlage, Migration, Beispiele.
import { LEGACY_STORAGE_KEY } from '../core/constants.js';
import { dbDeleteSession, dbGetAllSessions, dbGetMeta, dbPutSession, dbSetMeta } from '../core/db.js';
import { formatShortDate } from '../core/format.js';
import { cloneSessionToEditor, createId, createNewEditorState, getTodayIso } from '../core/model.js';
import { normalizePlacementNumber } from '../core/competition.js';
import { getRingMax, getRoundsCount, getSessionType, getShotsPerRound } from '../core/scoring.js';
import { toStoredSession } from '../core/session.js';
import { computeStatistics } from '../core/stats.js';
import { store } from '../store.js';
import { renderBackupView, writeBackupToLinkedFile } from './backup.js';
import { openConfirm, showToast } from './dialogs.js';
import { pickDiscipline } from './discipline.js';
import { saveDraftToLocal } from './draft.js';
import { renderAllEditorUI, renderDatalists, renderDetailsUI, renderQuickSessionSelect, renderSessionStatusUI, renderTabsUI, switchView, updateGlobalCounters } from './editor.js';
import { renderLogbookView } from './logbook.js';
import { renderStatsView } from './statsView.js';

export function buildSessionPayload(forceNewId = false) {
  const nowIso = new Date().toISOString();
  const id = (!forceNewId && store.state.id) ? store.state.id : createId();
  const createdAt = (!forceNewId && store.state.createdAt) ? store.state.createdAt : nowIso;

  return toStoredSession({
    weaponName: (store.state.weaponName || 'Unbenannt').trim(),
    distance: (store.state.distance || '–').trim(),
    date: store.state.date || getTodayIso(),
    weaponIcon: store.state.weaponIcon || 'pistol',
    targetType: store.state.targetType || 'target',
    scoringMode: store.state.scoringMode || 'rings',
    ipscFactor: store.state.ipscFactor || 'minor',
    sessionType: getSessionType(store.state),
    competitionName: (store.state.competitionName || '').trim(),
    placement: normalizePlacementNumber(store.state.placement),
    participants: normalizePlacementNumber(store.state.participants),
    competitionReport: (store.state.competitionReport || '').trim(),
    roundsCount: getRoundsCount(store.state),
    shotsPerRound: getShotsPerRound(store.state),
    ringMax: getRingMax(store.state),
    sortRoundHitsDesc: Boolean(store.state.sortRoundHitsDesc),
    showXCount: Boolean(store.state.showXCount),
    ringRounds: store.state.ringRounds.map(r => [...r]),
    ipscRounds: store.state.ipscRounds.map(r => [...r]),
    ammo: (store.state.ammo || '').trim(),
    location: (store.state.location || '').trim(),
    position: (store.state.position || '').trim(),
    notes: (store.state.notes || '').trim()
  }, { id, createdAt, updatedAt: nowIso });
}

export async function refreshSessionsFromDb() {
  store.sessions = await dbGetAllSessions();
  store.sessions.sort((a, b) => {
    const d = (b.date || '').localeCompare(a.date || '');
    if (d !== 0) return d;
    return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
  });
  updateGlobalCounters();
  renderQuickSessionSelect();
  renderDatalists();
  if (store.activeView === 'logbook') renderLogbookView();
  if (store.activeView === 'stats') renderStatsView();
  if (store.activeView === 'backup') renderBackupView();
}

export async function saveCurrentSession(asCopy = false) {
  try {
    const payload = buildSessionPayload(asCopy);
    await dbPutSession(payload);
    store.state.id = payload.id;
    store.state.createdAt = payload.createdAt;
    store.state.updatedAt = payload.updatedAt;
    store.isDirty = false;
    saveDraftToLocal();

    await refreshSessionsFromDb();
    renderSessionStatusUI();
    renderDetailsUI();

    if (store.backupFileHandle) {
      await writeBackupToLinkedFile(true);
    }

    showToast(asCopy ? 'Als neuer Eintrag gespeichert' : 'Training im Tagebuch gespeichert');
  } catch (err) {
    console.error('Fehler beim Speichern:', err);
    showToast('Speichern fehlgeschlagen.');
  }
}

export function guardUnsavedChanges(action) {
  if (!store.isDirty) {
    action();
    return;
  }
  openConfirm(
    'Ungespeicherte Änderungen',
    'Das aktuelle Training enthält ungespeicherte Änderungen. Möchtest du diese verwerfen und fortfahren?',
    () => {
      store.isDirty = false;
      action();
    }
  );
}

export function loadSessionIntoEditor(id) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  guardUnsavedChanges(() => {
    store.state = cloneSessionToEditor(found);
    store.isDirty = false;
    store.activeRound = 0;
    store.activeShot = 0;
    saveDraftToLocal();
    switchView('editor');
    renderAllEditorUI();
    showToast(`Geladen: ${formatShortDate(found.date)} • ${found.weaponName}`);
  });
}

export function duplicateSessionAsTemplate(id) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  guardUnsavedChanges(() => {
    store.state = createNewEditorState({
      weaponName: found.weaponName,
      distance: found.distance,
      date: getTodayIso(),
      weaponIcon: found.weaponIcon,
      targetType: found.targetType,
      scoringMode: found.scoringMode,
      ipscFactor: found.ipscFactor,
      sortRoundHitsDesc: found.sortRoundHitsDesc,
      showXCount: found.showXCount,
      ...pickDiscipline(cloneSessionToEditor(found)),
      ammo: found.ammo,
      location: found.location,
      position: found.position
    });
    store.isDirty = false;
    store.activeRound = 0;
    store.activeShot = 0;
    saveDraftToLocal();
    switchView('editor');
    store.activeTab = 'hits';
    renderTabsUI();
    renderAllEditorUI();
    showToast('Vorlage übernommen – bereit für neue Treffer');
  });
}

export function startNewSession() {
  guardUnsavedChanges(() => {
    // Waffe, Distanz & Modus als sinnvollen Ausgangspunkt behalten, Treffer & Notizen leeren
    store.state = createNewEditorState({
      weaponName: store.state.weaponName,
      distance: store.state.distance,
      date: getTodayIso(),
      weaponIcon: store.state.weaponIcon,
      targetType: store.state.targetType,
      scoringMode: store.state.scoringMode,
      ipscFactor: store.state.ipscFactor,
      sortRoundHitsDesc: store.state.sortRoundHitsDesc,
      showXCount: store.state.showXCount,
      ...pickDiscipline(store.state),
      ammo: store.state.ammo,
      location: store.state.location
    });
    store.isDirty = false;
    store.activeRound = 0;
    store.activeShot = 0;
    saveDraftToLocal();
    switchView('editor');
    store.activeTab = 'hits';
    renderTabsUI();
    renderAllEditorUI();
    showToast('Neues Training gestartet');
  });
}

export function confirmDeleteSession(id) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  openConfirm(
    'Training löschen?',
    `Möchtest du das Training vom ${formatShortDate(found.date)} (${found.weaponName}) unwiderruflich aus dem Tagebuch löschen?`,
    async () => {
      await dbDeleteSession(id);
      if (store.state.id === id) {
        store.state.id = null;
        store.state.createdAt = null;
        store.state.updatedAt = null;
        store.isDirty = true;
        saveDraftToLocal();
      }
      await refreshSessionsFromDb();
      renderSessionStatusUI();
      renderDetailsUI();
      if (store.backupFileHandle) await writeBackupToLinkedFile(true);
      showToast('Eintrag gelöscht');
    }
  );
}

export async function migrateLegacyStorageIfNeeded() {
  const migrated = await dbGetMeta('legacy_v2_migrated', false);
  if (migrated) return;

  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const legacy = JSON.parse(raw);
      if (Array.isArray(legacy.customWeapons) && legacy.customWeapons.length > 0) {
        store.customWeapons = legacy.customWeapons.filter(w => w && w.name);
        await dbSetMeta('customWeapons', store.customWeapons);
      }
      const migratedState = cloneSessionToEditor(legacy);
      const stats = computeStatistics(migratedState);
      if (stats.totalShots > 0) {
        const nowIso = new Date().toISOString();
        const session = toStoredSession(
          { ...migratedState, notes: 'Automatisch aus Vorversion übernommen.' },
          { id: createId(), createdAt: nowIso, updatedAt: nowIso }
        );
        await dbPutSession(session);
      }
    }
  } catch (err) {
    console.warn('Legacy-Migration übersprungen:', err);
  }
  await dbSetMeta('legacy_v2_migrated', true);
}

export async function seedSampleSessions() {
  const samples = [
    {
      date: '2026-10-12',
      weaponName: 'CZ SHADOW 2 - 9×19',
      distance: '15m',
      weaponIcon: 'pistol',
      targetType: 'target',
      scoringMode: 'rings',
      ammo: 'S&B 124gr FMJ',
      location: 'Vereinsstand 15m',
      position: 'Stehend frei beidhändig',
      notes: 'Konstante Gruppen, ab Serie 8 leichte Ermüdung.',
      ringRounds: [
        ['10','9','9','8','8'], ['9','9','9','8','8'], ['10','9','8','8','7'],
        ['10','10','9','8','8'], ['9','9','9','8','7'], ['10','9','9','9','8'],
        ['9','8','8','8','7'], ['10','9','9','8','7'], ['9','9','8','8','7'],
        ['9','8','8','7','7']
      ]
    },
    {
      date: '2026-11-02',
      weaponName: 'CZ SHADOW 2 - 9×19',
      distance: '15m',
      weaponIcon: 'pistol',
      targetType: 'target',
      scoringMode: 'rings',
      ammo: 'Geco 124gr FMJ',
      location: 'Vereinsstand 15m',
      position: 'Stehend frei beidhändig',
      notes: 'Besserer Nachzug, weniger Ausreißer nach links unten.',
      ringRounds: [
        ['10','10','9','8','8'], ['10','9','9','9','8'], ['9','9','9','8','8'],
        ['10','10','9','9','8'], ['10','9','9','8','8'], ['9','9','8','8','8'],
        ['10','10','9','9','7'], ['9','9','9','8','7'], ['10','9','9','9','8'],
        ['10','9','8','8','8']
      ]
    },
    {
      date: '2026-11-25',
      weaponName: 'CZ SHADOW 2 - 9×19',
      distance: '15m',
      weaponIcon: 'pistol',
      targetType: 'target',
      scoringMode: 'rings',
      ammo: 'S&B 124gr FMJ',
      location: 'Vereinsstand 15m',
      position: 'Stehend frei beidhändig',
      notes: 'Sehr starke Serie 4 (49 Ringe).',
      ringRounds: [
        ['10','10','9','9','8'], ['9','9','9','9','7'], ['9','9','8','8','7'],
        ['10','10','10','10','9'], ['10','10','9','9','9'], ['10','10','9','8','7'],
        ['10','10','9','9','7'], ['9','9','8','7','7'], ['10','9','9','8','8'],
        ['10','9','8','8','7']
      ]
    },
    {
      date: '2026-11-18',
      weaponName: 'Steyr Arms RMS - .308',
      distance: '100m',
      weaponIcon: 'precision',
      targetType: 'target',
      scoringMode: 'rings',
      ammo: 'GGG 168gr Sierra MatchKing',
      location: '100m Bahn 2',
      position: 'Liegend Zweibein + Sandsack',
      notes: 'ZF auf 12x, +0.1 MIL Korrektur nach Serie 2.',
      ringRounds: [
        ['X','10','10','9','9'], ['10','10','10','9','9'], ['X','X','10','10','9'],
        ['X','10','10','10','9'], ['10','10','9','9','9'], ['X','10','10','10','10'],
        ['X','10','10','9','9'], ['10','10','10','9','9'], ['X','X','10','9','9'],
        ['X','10','10','10','9']
      ]
    },
    {
      date: '2026-11-29',
      sessionType: 'competition',
      weaponName: 'Ruger Precision - .22lr',
      distance: '50m',
      weaponIcon: 'precision',
      targetType: 'target',
      scoringMode: 'rings',
      roundsCount: 4,
      shotsPerRound: 3,
      ringMax: 11,
      competitionName: 'Vereinsmeisterschaft KK liegend',
      placement: 3,
      participants: 18,
      competitionReport: 'Start um 9:30 bei leichtem Seitenwind von links (ca. 2–3 m/s). Probeschüsse lagen sauber, ' +
        'Runde 1 und 2 sehr ruhig. In Runde 3 nach einer Böe zu früh abgezogen – die 8 hat einen Podestplatz gekostet.\n\n' +
        'Erkenntnis: Bei wechselndem Wind lieber die Fahnen länger beobachten und den Schuss abbrechen. ' +
        'Nächstes Ziel: Konstanz über alle vier Runden.',
      ammo: 'Lapua Center-X',
      location: 'Vereinsmeisterschaft',
      position: 'Liegend aufgelegt',
      notes: 'Bewerb: 4 Runden je 3 Schuss, Wertung 1–11.',
      ringRounds: [
        ['11','10','10'], ['11','11','9'], ['10','10','8'], ['11','10','9']
      ]
    }
  ];

  const nowIso = new Date().toISOString();
  for (const s of samples) {
    const st = createNewEditorState(s);
    await dbPutSession(toStoredSession(st, { id: createId(), createdAt: nowIso, updatedAt: nowIso }));
  }
  await refreshSessionsFromDb();
  showToast(`${samples.length} Beispiel-Trainings im Tagebuch angelegt`);
}

// Einmalig nach dem Update: Die Standard-Waffenliste gibt es nicht mehr. Waffen, die in
// gespeicherten Einträgen vorkommen, werden deshalb als eigene Waffen übernommen.
export async function adoptWeaponsFromSessions() {
  if (await dbGetMeta('weaponsAdoptedFromSessions', false)) return;
  const known = new Set(store.customWeapons.map(w => w.name.toLowerCase()));
  let added = 0;
  store.sessions.forEach(s => {
    const name = String(s.weaponName || '').trim();
    if (!name || name === 'Unbenannt' || known.has(name.toLowerCase())) return;
    store.customWeapons.push({ name, icon: s.weaponIcon || 'pistol' });
    known.add(name.toLowerCase());
    added += 1;
  });
  if (added > 0) await dbSetMeta('customWeapons', store.customWeapons);
  await dbSetMeta('weaponsAdoptedFromSessions', true);
}
