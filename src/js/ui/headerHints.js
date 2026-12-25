// Hinweis-Symbole rechts oben im App-Kopf (neben dem Cloud-Status): erscheinen nur, solange etwas ansteht
// (Nutzer 2026-12-25), bewusst nur das Symbol ohne Zahlen. Jeder Bereich meldet seinen Hinweis selbst an (registerHeaderHint in seinem bind…Events); gezeichnet
// wird beim Öffnen der Startseite, nach Änderungen am Tagebuch und nach dem Speichern im jeweiligen Bereich.
import { byId } from './dom.js';
import { confirmLeaveRecord } from './itemPage.js';

const HINTS = new Map();
let started = false;
const CLS = 'header-icon bg-amber-500/15 border-amber-500/45 text-amber-300';

/**
 * Hinweis anmelden.
 * - id: Kennung (Knopf: #headerHint-<id>) · icon: SVG-Inhalt (24 × 24, Linien)
 * - check() → Text für Titel und Vorlesehilfe oder '' (nichts steht an)
 * - open(): Tippen auf das Symbol (ein geändertes, ungespeichertes Stammdaten-Formular fragt vorher nach)
 */
export function registerHeaderHint({ id, icon, check, open }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = `headerHint-${id}`;
  btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`;
  btn.addEventListener('click', () => confirmLeaveRecord(open));
  btn.className = `${CLS} hidden`;
  byId('headerHints').appendChild(btn);
  HINTS.set(id, { btn, check });
}

/** App fertig gestartet (main.js): erst jetzt erscheinen Symbole – der Start schaltet zum Schluss selbst auf die Startseite */
export function startHeaderHints() {
  started = true;
  renderHeaderHints();
}

export function renderHeaderHints() {
  if (!started) return;
  let any = false;
  HINTS.forEach(({ btn, check }) => {
    const label = check();
    btn.classList.toggle('hidden', !label);
    if (!label) return;
    any = true;
    btn.title = label;
    btn.setAttribute('aria-label', label);
  });
  byId('headerHints').classList.toggle('hidden', !any);
}
