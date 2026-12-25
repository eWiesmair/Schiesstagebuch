// Hinweis-Symbole rechts oben im App-Kopf (neben dem Cloud-Status): erscheinen nur, solange etwas ansteht
// (Nutzer 2026-12-25). Jeder Bereich meldet seinen Hinweis selbst an (registerHeaderHint in seinem bind…Events); gezeichnet
// wird beim Öffnen der Startseite, nach Änderungen am Tagebuch und nach dem Speichern im jeweiligen Bereich.
import { byId } from './dom.js';

const HINTS = new Map();
const CLS = 'shrink-0 min-w-[2.25rem] h-9 px-2 rounded-xl border bg-amber-500/15 border-amber-500/45 text-amber-300 text-xs font-bold tabular-nums flex items-center justify-center gap-1 transition active:scale-95';

/**
 * Hinweis anmelden.
 * - id: Kennung (Knopf: #headerHint-<id>) · icon: SVG-Inhalt (24 × 24, Linien)
 * - check() → { count, label } oder null (nichts steht an); ab 2 steht die Anzahl neben dem Symbol
 * - open(): Tippen auf das Symbol
 */
export function registerHeaderHint({ id, icon, check, open }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = `headerHint-${id}`;
  btn.innerHTML = `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg><span></span>`;
  btn.addEventListener('click', open);
  btn.className = `${CLS} hidden`;
  byId('headerHints').appendChild(btn);
  HINTS.set(id, { btn, check });
}

export function renderHeaderHints() {
  let any = false;
  HINTS.forEach(({ btn, check }) => {
    const hint = check();
    btn.classList.toggle('hidden', !hint);
    if (!hint) return;
    any = true;
    btn.lastElementChild.textContent = hint.count > 1 ? String(hint.count) : '';
    btn.title = hint.label;
    btn.setAttribute('aria-label', hint.label);
  });
  byId('headerHints').classList.toggle('hidden', !any);
}
