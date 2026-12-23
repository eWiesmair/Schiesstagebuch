// Treffer per Link („#treffer?…“, z. B. aus einer Fotoauswertung in der Claude- oder Gemini-App): Link übernehmen,
// eingefügten Text öffnen und der Auftrag für die KI-App (Einstellungen → Funktionen).
import { PAGES_URL } from '../core/appinfo.js';
import { getTodayIso } from '../core/model.js';
import { acceptsLinkShots, buildPhotoInstructions, extractShotLink, isShotLink, parseShotLink, prepareStateForLink } from '../core/shotLink.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { saveDraftToLocal } from './draft.js';
import { renderAllEditorUI } from './editor.js';
import { confirmDiscard } from './editorChange.js';
import { switchView } from './router.js';
import { openShotPlot } from './shotPlot.js';

// Eintrag vorbereiten (offenen fortsetzen oder neuen anlegen), Editor öffnen und Trefferbild mit den Treffern zeigen
function openLinkShots(link) {
  const next = prepareStateForLink(store.state, link, {
    targets: store.targets, profiles: store.scoringProfiles, sensor: store.mantisEnabled, today: getTodayIso()
  });
  if (next !== store.state) Object.assign(store, { state: next, isDirty: false, activeRound: 0, activeShot: 0 });
  saveDraftToLocal();
  store.activeTab = 'hits';
  if (store.activeView !== 'editor') switchView('editor'); // im Editor bleiben, ohne nach oben zu springen
  renderAllEditorUI();
  openShotPlot(link);
}

/** Treffer-Link übernehmen; bei ungespeichertem Eintrag, in den die Treffer nicht passen, erst nachfragen. */
export function importShotLink(hash) {
  const link = parseShotLink(hash);
  if (!link.ok) return showToast(link.error);
  if (link.code && !store.targets.some(t => t.scaled && t.code === link.code)) {
    showToast(`Scheibe „${link.code}“ fehlt unter Stammdaten → Scheiben – Treffer kommen auf die Scheibe des Eintrags.`);
    link.code = '';
  }
  if (acceptsLinkShots(store.state, getTodayIso())) return openLinkShots(link);
  confirmDiscard(() => openLinkShots(link), {
    title: 'Ungespeicherter Eintrag',
    message: 'Im Editor ist noch ein ungespeicherter Eintrag offen, in den die Treffer nicht passen. Verwerfen und einen neuen Eintrag für die Treffer anlegen?',
    okLabel: 'Verwerfen & neu',
    cancelLabel: 'Abbrechen'
  });
}

/** Treffer-Link aus der Adresse nehmen (danach entfernt, damit er beim Neuladen nicht erneut übernommen wird) oder null. */
export function takeShotLinkFromAddress() {
  if (!isShotLink(location.hash)) return null;
  const hash = location.hash;
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch { /* Verlauf nicht verfügbar */ }
  return hash;
}

// Adresse dieser App für Treffer-Links (als lokale Datei: die veröffentlichte Seite)
function getAppUrl() {
  if (/^https?:$/.test(location.protocol)) return `${location.origin}${location.pathname}`;
  return `${PAGES_URL}Schiesstagebuch.html`;
}

// Einstellungen → Funktionen: Auftrag für das Claude-Projekt bzw. den Gemini-Skill, Link einfügen
export function bindShotLinkEvents() {
  const textEl = byId('photoInstructionsText');
  const fillText = () => { textEl.value = buildPhotoInstructions(getAppUrl(), store.targets); };
  byId('btnShowPhotoInstructions').addEventListener('click', () => {
    fillText();
    textEl.classList.toggle('hidden');
  });
  byId('btnCopyPhotoInstructions').addEventListener('click', async () => {
    fillText();
    try {
      await navigator.clipboard.writeText(textEl.value);
      showToast('Auftrag kopiert – als Anweisung im Claude-Projekt bzw. Gemini-Skill einfügen');
    } catch {
      textEl.classList.remove('hidden');
      textEl.select();
      showToast('Kopieren nicht erlaubt – Text markieren und kopieren');
    }
  });
  // Rückfallweg: Link bzw. ganze KI-Antwort einfügen
  const linkInput = byId('inputShotLink');
  const openPasted = () => {
    const hash = extractShotLink(linkInput.value);
    if (!hash) return showToast('Kein Treffer-Link gefunden – er enthält „#treffer?…“.');
    linkInput.value = '';
    importShotLink(hash);
  };
  byId('btnOpenShotLink').addEventListener('click', openPasted);
  linkInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); openPasted(); } });
}
