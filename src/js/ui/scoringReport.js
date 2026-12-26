// Übersicht nach der Umstellung „Scheibe und Wertung trennen“ (E2 A, Nutzer 2026-12-26): einmal je Gerät zeigen, was zusammengelegt
// und angelegt wurde. Bleibt gemerkt, bis sie bestätigt ist (core/scoringSplit.js, ui/storeLoad.js).
import { SCORING_REPORT_META_KEY } from '../core/constants.js';
import { dbDeleteMeta, dbGetMeta } from '../core/db.js';
import { describeSplitReport } from '../core/scoringSplit.js';
import { openConfirm } from './dialogs.js';
import { expandMasterSection } from './master/common.js';
import { hasOpenModal } from './modal.js';
import { switchView } from './router.js';

export async function showScoringReport() {
  const lines = describeSplitReport(await dbGetMeta(SCORING_REPORT_META_KEY, null));
  if (!lines.length || hasOpenModal()) return; // anderes Fenster offen: beim nächsten Start
  const done = () => dbDeleteMeta(SCORING_REPORT_META_KEY);
  openConfirm('Scheiben und Wertung getrennt',
    ['Eine Scheibe beschreibt jetzt nur noch die Maße, die Punkte legt der Wertungsmodus fest. Ergebnisse und Trefferbilder sind unverändert.',
      ...lines.map(l => `• ${l}`)].join('\n\n'),
    async () => {
      await done();
      switchView('master');
      expandMasterSection('masterProfiles');
    }, { okLabel: 'Ansehen', cancelLabel: 'OK', danger: false, onCancel: done });
}
