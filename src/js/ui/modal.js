// Fenster (Dialoge) an einer Stelle: öffnen, schließen, Zurück-Taste/Escape, Fokus zurück.
// Regeln (Nutzer, 2026-12-19, Code-Analyse 3.4):
// - Tippen auf den Hintergrund schließt kein Fenster (Eingaben und Häkchen gehen nie durch einen Fehltipp verloren).
//   Geschlossen wird nur über ✕ (oben rechts, Klasse „modal-close“), Abbrechen, Zurück-Taste oder Escape.
// - Zurück-Taste/Escape schließen das oberste Fenster und tun dasselbe wie dessen ✕/Abbrechen (`dismiss`).
// - Nach dem Schließen bekommt der Knopf, der das Fenster geöffnet hat, den Fokus zurück (wenn noch sichtbar).
import { byId } from './dom.js';
import { guardModal, releaseModalGuard } from './navHistory.js';

// Offene Fenster, oberstes zuletzt: { id, dismiss, opener }
let stack = [];

const isShown = (id) => !byId(id).classList.contains('hidden');
const isVisible = (el) => el.isConnected && el.getClientRects().length > 0;

/**
 * Fenster zeigen. dismiss(): was Zurück-Taste/Escape tun (wie ✕/Abbrechen; ruft am Ende hideModal auf).
 * Ein schon offenes Fenster wandert nach oben und behält seinen Öffner.
 */
export function showModal(id, { dismiss }) {
  const prev = stack.find(m => m.id === id);
  const active = document.activeElement;
  const opener = prev ? prev.opener : (active instanceof HTMLButtonElement ? active : null);
  stack = [...stack.filter(m => m.id !== id), { id, dismiss, opener }];
  byId(id).classList.remove('hidden');
  guardModal(); // nur auf der Startseite (navHistory.js)
}

// Fenster verbergen (auch wenn es schon zu ist); Fokus zurück auf den Öffner
export function hideModal(id) {
  const entry = stack.find(m => m.id === id);
  stack = stack.filter(m => m.id !== id);
  byId(id).classList.add('hidden');
  if (!hasOpenModal()) releaseModalGuard();
  if (entry && entry.opener && isVisible(entry.opener) && !entry.opener.closest('.hidden')) {
    entry.opener.focus({ preventScroll: true });
  }
}

export const isModalOpen = (id) => stack.some(m => m.id === id) && isShown(id);

export function hasOpenModal() {
  stack = stack.filter(m => isShown(m.id));
  return stack.length > 0;
}

// Oberstes Fenster wie mit ✕/Abbrechen schließen (Zurück-Taste, Escape); false = keines offen
export function dismissTopModal() {
  if (!hasOpenModal()) return false;
  const top = stack[stack.length - 1];
  top.dismiss();
  if (isShown(top.id) && stack.includes(top)) hideModal(top.id); // dismiss hat das Fenster nicht geschlossen
  return true;
}
