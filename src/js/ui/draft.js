// Entwurf im localStorage und Kennzeichnung ungespeicherter Änderungen.
import { DRAFT_STORAGE_KEY } from '../core/constants.js';
import { store } from '../store.js';

export function saveDraftToLocal() {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ state: store.state, isDirty: store.isDirty }));
  } catch (err) {
    // Ignorieren falls voll/gesperrt
  }
}

export function clearDraft() {
  try { localStorage.removeItem(DRAFT_STORAGE_KEY); } catch { /* gesperrt */ }
}

export function loadDraftFromLocal() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    return null;
  }
}

// Status-Pille des Editors (meldet ui/editorEvents.js an; draft.js importiert den Editor nicht)
let dirtyChanged = () => {};
export function onDirtyChange(render) { dirtyChanged = render; }

/** Eintrag als geändert kennzeichnen (false: wieder wie gespeichert, nach „Rückgängig“) */
export function markDirty(dirty = true) {
  store.isDirty = dirty;
  saveDraftToLocal();
  dirtyChanged();
}
