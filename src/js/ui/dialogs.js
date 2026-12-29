// Toast-Meldungen und Bestätigungsdialog (ohne Abhängigkeiten zu Ansichten; Vollbild-Vorschau: ui/export.js).
import { store } from '../store.js';
import { byId } from './dom.js';
import { hideModal, showModal } from './modal.js';

/**
 * Kurzer Hinweis oben. Optional eine Aktion: { label, run } – dann bleibt der Hinweis länger stehen (ms) und der
 * Knopf ist antippbar (z. B. „Rückgängig“ nach einem Import).
 */
export function showToast(message, { action = null, ms = action ? 10000 : 2300 } = {}) {
  const toast = byId('toast');
  const btn = byId('toastAction');
  byId('toastText').textContent = message;
  btn.textContent = action ? action.label : '';
  btn.classList.toggle('hidden', !action);
  btn.onclick = action ? () => { hideToast(); action.run(); } : null;
  toast.classList.remove('opacity-0', '-translate-y-2');
  toast.classList.add('opacity-100', 'translate-y-0');
  clearTimeout(store.toastTimer);
  store.toastTimer = setTimeout(hideToast, ms);
}

function hideToast() {
  const toast = byId('toast');
  clearTimeout(store.toastTimer);
  toast.classList.add('opacity-0', '-translate-y-2');
  toast.classList.remove('opacity-100', 'translate-y-0');
  byId('toastAction').classList.add('hidden');
  byId('toastAction').onclick = null;
}

// Optionen: okLabel, cancelLabel, danger (false = goldener statt roter Knopf, nichts geht verloren), onCancel (bei „Abbrechen“, ✕, Zurück-Taste und Escape – Nutzer, 2026-12-19),
// alt: { label, run } – zweite Wahl; die Knöpfe stehen dann untereinander (OK, zweite Wahl, Abbrechen)
export function openConfirm(title, message, onConfirm, { okLabel = 'Bestätigen', cancelLabel = 'Abbrechen', danger = true, onCancel = null, alt = null } = {}) {
  byId('confirmTitle').textContent = title;
  byId('confirmMessage').textContent = message;
  const ok = byId('btnConfirmOk');
  ok.textContent = okLabel;
  for (const c of ['bg-red-500', 'hover:bg-red-400', 'text-white']) ok.classList.toggle(c, danger);
  for (const c of ['bg-gold-500', 'hover:bg-gold-400', 'text-black']) ok.classList.toggle(c, !danger);
  byId('btnConfirmCancel').textContent = cancelLabel;
  const altBtn = byId('btnConfirmAlt');
  altBtn.textContent = alt ? alt.label : '';
  altBtn.classList.toggle('hidden', !alt);
  const buttons = byId('confirmButtons');
  buttons.classList.toggle('grid-cols-2', !alt);
  buttons.classList.toggle('grid-cols-1', Boolean(alt));
  // Untereinander: OK oben, Abbrechen unten
  [ok, altBtn, byId('btnConfirmCancel')].forEach((btn, i) => { btn.style.order = alt ? String(i) : ''; });
  store.confirmCallback = onConfirm;
  store.confirmAltCallback = alt ? alt.run : null;
  store.confirmCancelCallback = onCancel;
  showModal('confirmModal', { dismiss: cancelConfirm });
}

// „Abbrechen“, ✕, Zurück-Taste, Escape: schließen und onCancel ausführen
function cancelConfirm() {
  const cb = store.confirmCancelCallback;
  closeConfirm();
  if (typeof cb === 'function') cb();
}

/**
 * Einheitliches Löschen (Stammdaten, Einträge, Messpunkte, Treffer, MantisX-Durchgang): Rückfrage mit Knopf „Löschen“,
 * danach Hinweis mit „Rückgängig“ (10 s). Ohne title ohne Rückfrage (z. B. ✕ an einem Durchgang).
 * remove(): löscht – false bzw. ein Fehler = nicht gelöscht (dann kein Hinweis bzw. failed). undo(): Stand davor
 * wiederherstellen (false = nichts zurückzuholen). done/undone: Texte der Hinweise.
 */
export function deleteWithUndo({ title = '', message = '', okLabel = 'Löschen', remove, undo, done, undone, failed = 'Löschen fehlgeschlagen.' }) {
  const runUndo = async () => {
    try {
      if ((await undo()) !== false) showToast(undone);
    } catch (err) {
      console.error('Rückgängig fehlgeschlagen:', err);
      showToast('Rückgängig fehlgeschlagen.');
    }
  };
  const run = async () => {
    try {
      if ((await remove()) === false) return;
    } catch (err) {
      console.error(failed, err);
      showToast(failed);
      return;
    }
    showToast(done, { action: { label: 'Rückgängig', run: runUndo } });
  };
  if (title) openConfirm(title, `${message} Du kannst dies danach kurz rückgängig machen.`.trim(), run, { okLabel });
  else run();
}

export function closeConfirm() {
  hideModal('confirmModal');
  store.confirmCallback = null;
  store.confirmAltCallback = null;
  store.confirmCancelCallback = null;
}

// Rückfrage-Fenster: Abbrechen / OK (/ zweite Wahl)
export function bindDialogEvents() {
  const runAndClose = (key) => () => {
    const cb = store[key];
    closeConfirm();
    if (typeof cb === 'function') cb();
  };
  byId('btnConfirmCancel').addEventListener('click', cancelConfirm);
  byId('btnConfirmClose').addEventListener('click', cancelConfirm);
  byId('btnConfirmOk').addEventListener('click', runAndClose('confirmCallback'));
  byId('btnConfirmAlt').addEventListener('click', runAndClose('confirmAltCallback'));
}
