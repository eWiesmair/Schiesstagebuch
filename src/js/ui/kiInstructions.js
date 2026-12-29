// Karte „KI-Auftrag“ (gleich auf jeder Seite, Nutzer 2026-12-29): „Auftrag kopieren“ und „Anzeigen“.
// Kann der Browser nicht kopieren, steht der Text markiert zum Kopieren da.
import { showToast } from './dialogs.js';
import { byId } from './dom.js';

/** ids: { copy, show, text } der Knöpfe und des Textfelds; build() liefert den aktuellen Auftrag; copied: Hinweis nach dem Kopieren */
export function bindInstructionsCard({ copy, show, text }, build, copied = 'Auftrag kopiert. Hinterlege ihn in deiner KI-App als feste Anweisung.') {
  const textEl = byId(text);
  const fill = () => { textEl.value = build(); };
  byId(show).addEventListener('click', () => {
    fill();
    textEl.classList.toggle('hidden');
  });
  byId(copy).addEventListener('click', async () => {
    fill();
    try {
      await navigator.clipboard.writeText(textEl.value);
      showToast(copied);
    } catch {
      textEl.classList.remove('hidden');
      textEl.select();
      showToast('Kopieren nicht möglich. Bitte markiere und kopiere den Text.');
    }
  });
}
