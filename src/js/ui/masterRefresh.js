// Ansichten nachführen, wenn Stammdaten von außen kommen: Backup-Import, Stammdaten-Datei, Vorlage, Cloud-Abgleich,
// Import rückgängig. Eigenes Modul, damit diese Abläufe sich nicht gegenseitig importieren.
import { renderAmmoPresetsUI } from './ammo.js';
import { renderAllEditorUI } from './editor.js';
import { renderBallisticsUI } from './master.js';
import { refreshView } from './router.js';
import { applyMasterDataChange } from './sessionStore.js';

// Nach einem Import von Stammdaten bzw. einem Cloud-Abgleich: Einträge verknüpfen (Umbenennungen nachführen) und Ansichten neu zeichnen
export async function refreshAfterMasterImport() {
  await applyMasterDataChange();
  renderAllEditorUI();
  refreshView('master', 'proof', 'home'); // Startseite: Hinweis „Noch kein Wertungsmodus“
  renderAmmoPresetsUI();
  renderBallisticsUI(); // Einstellung „Ballistik“ kann mitgekommen sein
}
