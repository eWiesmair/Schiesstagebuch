// Gemeinsame Abläufe des Editors: Stand laden, Rückfrage bei ungespeicherten Änderungen,
// Rückfrage bei Treffer-Verlust und Änderung übernehmen (markieren, neu zeichnen, Hinweis).
import { store } from '../store.js';
import { openConfirm, showToast } from './dialogs.js';
import { markDirty, saveDraftToLocal } from './draft.js';
import { renderAllEditorUI } from './editor.js';
import { switchView } from './router.js';
import { openAllSetupCards } from './setupCards.js';

/**
 * Neuen Stand in den Editor laden: alle Setup-Karten offen, unverändert, erstes Feld aktiv, Entwurf sichern,
 * Editor zeigen und zeichnen. tab: Reiter ('setup' | 'hits' | …, sonst unverändert); toast: Hinweis danach.
 */
export function openInEditor(state, { tab = null, toast = '' } = {}) {
  store.state = state;
  openAllSetupCards();
  store.isDirty = false;
  store.activeStage = null;
  store.activeRound = 0;
  store.activeShot = 0;
  if (tab) store.activeTab = tab;
  saveDraftToLocal();
  switchView('editor');
  renderAllEditorUI();
  if (toast) showToast(toast);
}

/**
 * Ungespeicherte Änderungen im Editor: ohne Änderungen gleich action(), sonst erst nachfragen.
 * Bestätigt: Änderungen gelten als verworfen (isDirty = false), dann action(). Weitere Optionen gehen an openConfirm.
 */
export function confirmDiscard(action, {
  title = 'Ungespeicherte Änderungen',
  message = 'Das aktuelle Training enthält ungespeicherte Änderungen. Möchtest du diese verwerfen und fortfahren?',
  ...options
} = {}) {
  if (!store.isDirty) { action(); return; }
  openConfirm(title, message, () => { store.isDirty = false; action(); }, options);
}

/**
 * Änderung, bei der eingetragene Treffer verloren gehen können: lost > 0 → Anzeige zurücksetzen (revert),
 * nachfragen und erst nach Bestätigung apply(); sonst gleich apply().
 */
export function confirmHitLoss({ lost, title, message, okLabel = 'Treffer entfernen', revert = null }, apply) {
  if (!(lost > 0)) { apply(); return; }
  if (revert) revert();
  openConfirm(title, message, apply, { okLabel });
}

/** Änderung am Eintrag übernommen: als geändert markieren, Editor neu zeichnen, optional Hinweis. */
export function commitEditorChange(toast = '') {
  markDirty();
  renderAllEditorUI();
  if (toast) showToast(toast);
}
