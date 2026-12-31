// Gemeinsames der KI-Links, die ein Stammdaten-Formular vorausfüllen (ui/ammoLink.js, ui/opticLink.js): Hinweis über dem
// Formular, goldener Rand für die Werte der KI und das Feld „Antwort einfügen“.
import { store } from '../store.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { enableFeature } from './storage.js';

/** Hinweis über dem Formular aus dem gelesenen Link ({ source, dropped }), mit Quelle und den weggelassenen Werten */
export function kiNote({ source, dropped }) {
  const from = source ? ` (Quelle: ${source})` : '';
  const left = dropped.length ? ` Nicht übernommen, weil ungültig: ${dropped.join(', ')}.` : '';
  return `Von der KI vorgeschlagen${from}. Bitte prüfe die markierten Werte und speichere.${left}`;
}

// Bei Häkchen wird die ganze Kachel markiert
const markTarget = (el) => el.closest('.check-tile') || el;

/** Markierung eines Felds entfernen (erste Änderung durch den Nutzer) */
export const clearKiMark = (el) => markTarget(el).classList.remove('field-ki');

/** Werte der KI gold umranden (fieldIds) und den Hinweis zeigen; ohne Angaben beides entfernen */
export function markKiFields(formId, noteId, fieldIds = [], note = '') {
  byId(formId).querySelectorAll('.field-ki').forEach(el => el.classList.remove('field-ki'));
  fieldIds.forEach(id => markTarget(byId(id)).classList.add('field-ki'));
  byId(noteId).textContent = note;
  byId(noteId).classList.toggle('hidden', !note);
}

/** „Antwort einfügen“: Link aus dem eingefügten Text holen (extract, leer = keiner) und öffnen (open); label: „Munitions-Link“ */
export function bindPastedLink({ input: inputId, button, label, extract, open }) {
  const input = byId(inputId);
  const run = () => {
    const hash = extract(input.value);
    if (!hash) return showToast(`Kein ${label} gefunden. Kopiere die vollständige Antwort der KI und füge sie erneut ein.`);
    input.value = '';
    open(hash);
  };
  byId(button).addEventListener('click', run);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
}

// Optiken und Absehen gibt es nur mit der Funktion Ballistik: ausgeschaltet erst fragen, sonst wäre der Datensatz nach dem Speichern nicht zu sehen
export function withBallistics(next) {
  if (store.ballisticsEnabled) return next();
  openConfirm('Ballistik einschalten?', 'Optiken und Absehen gehören zur Funktion Ballistik, die ausgeschaltet ist. Zum Anlegen wird sie eingeschaltet.',
    async () => { await enableFeature('ballisticsEnabled'); next(); }, { okLabel: 'Einschalten', danger: false });
}
