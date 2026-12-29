// Treffer per Link („#treffer?…“, z. B. aus einer Fotoauswertung in einer KI-App): Link übernehmen,
// eingefügten Text öffnen und der Auftrag für die KI-App (Einstellungen → Funktionen).
import { PAGES_URL } from '../core/appinfo.js';
import { isCardLink } from '../core/cards.js';
import { getTodayIso } from '../core/model.js';
import {
  acceptsLinkShots, buildPhotoInstructions, describeLinkFormat, extractShotLink, getLinkDay, isShotLink, parseShotLink, planLinkFormat,
  prepareStateForLink
} from '../core/shotLink.js';
import { isWatchLink } from '../core/watchLink.js';
import { store } from '../store.js';
import { openCardLink, openCardShots } from './cardLink.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { saveDraftToLocal } from './draft.js';
import { renderAllEditorUI } from './editor.js';
import { confirmDiscard } from './editorChange.js';
import { switchView } from './router.js';
import { openShotPlot } from './shotPlot.js';
import { openWatchLink } from './watchLink.js';

// Eintrag vorbereiten (offenen fortsetzen oder neuen anlegen), Editor öffnen und Trefferbild mit den Treffern zeigen.
// Mehr Treffer als Schuss je Runde (Eintrag ohne Treffer): erst fragen, wie viele Schuss eine Runde haben soll.
// on: { day, note } aus getLinkDay
function openLinkShots(link, on) {
  const next = prepareStateForLink(store.state, link, {
    targets: store.targets, profiles: store.scoringProfiles, sensor: store.mantisEnabled, today: on.day
  });
  if (next !== store.state) Object.assign(store, { state: next, isDirty: false, activeRound: 0, activeShot: 0 });
  saveDraftToLocal();
  store.activeTab = 'hits';
  if (store.activeView !== 'editor') switchView('editor'); // im Editor bleiben, ohne nach oben zu springen
  renderAllEditorUI();
  const plan = planLinkFormat(store.state, link);
  if (!plan) return openShotPlot(link, { intro: on.note });
  const { title, message, choices: [first, second] } = describeLinkFormat(plan);
  const open = (format) => () => openShotPlot(link, { intro: on.note, format });
  openConfirm(title, message, open(first.format), {
    okLabel: first.label, danger: false, ...(second ? { alt: { label: second.label, run: open(second.format) } } : {})
  });
}

/** Treffer-Link, Karten-Link (QR-Code) oder Link von der Uhr übernehmen; bei ungespeichertem Eintrag, in den die Treffer nicht passen, erst nachfragen. */
export function importShotLink(hash) {
  if (isCardLink(hash)) return openCardLink(hash);
  if (isWatchLink(hash)) return openWatchLink(hash);
  const link = parseShotLink(hash);
  if (!link.ok) return showToast(link.error);
  const on = getLinkDay(link, getTodayIso());
  if (link.card) return openCardShots(link, on, () => importWithoutCard(link, on));
  importWithoutCard(link, on);
}

function importWithoutCard(link, on) {
  if (link.code && !store.targets.some(t => t.code === link.code)) {
    showToast(`Scheibe „${link.code}“ fehlt unter Stammdaten → Scheiben. Die Treffer werden auf der Scheibe des Eintrags angezeigt.`);
    link.code = '';
  }
  if (acceptsLinkShots(store.state, on.day)) return openLinkShots(link, on);
  confirmDiscard(() => openLinkShots(link, on), {
    title: 'Ungespeicherter Eintrag',
    message: 'Ein ungespeicherter Eintrag ist geöffnet, zu dem die Treffer nicht passen. Möchtest du ihn verwerfen und einen neuen Eintrag für die Treffer anlegen?',
    okLabel: 'Verwerfen & neu',
    cancelLabel: 'Abbrechen'
  });
}

/** Treffer-, Karten- oder Uhr-Link aus der Adresse nehmen (danach entfernt, damit er beim Neuladen nicht erneut übernommen wird) oder null. */
export function takeShotLinkFromAddress() {
  if (![isShotLink, isCardLink, isWatchLink].some(is => is(location.hash))) return null;
  const hash = location.hash;
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch { /* Verlauf nicht verfügbar */ }
  return hash;
}

// Adresse dieser App für Treffer- und Karten-Links (als lokale Datei: die veröffentlichte Seite)
export function getAppUrl() {
  if (/^https?:$/.test(location.protocol)) return `${location.origin}${location.pathname}`;
  return `${PAGES_URL}Schiesstagebuch.html`;
}

// Einstellungen → Funktionen: Auftrag für die KI, Antwort einfügen
export function bindShotLinkEvents() {
  const textEl = byId('photoInstructionsText');
  const fillText = () => { textEl.value = buildPhotoInstructions(getAppUrl(), store.targets, store.targetCards, store.scoringProfiles); };
  byId('btnShowPhotoInstructions').addEventListener('click', () => {
    fillText();
    textEl.classList.toggle('hidden');
  });
  byId('btnCopyPhotoInstructions').addEventListener('click', async () => {
    fillText();
    try {
      await navigator.clipboard.writeText(textEl.value);
      showToast('Auftrag kopiert. Hinterlege ihn in deiner KI-App als feste Anweisung.');
    } catch {
      textEl.classList.remove('hidden');
      textEl.select();
      showToast('Kopieren nicht möglich. Bitte markiere und kopiere den Text.');
    }
  });
  // Rückfallweg: Link bzw. ganze KI-Antwort einfügen
  const linkInput = byId('inputShotLink');
  const openPasted = () => {
    const hash = extractShotLink(linkInput.value);
    if (!hash) return showToast('Kein Treffer-Link gefunden. Kopiere die vollständige Antwort der KI und füge sie erneut ein.');
    linkInput.value = '';
    importShotLink(hash);
  };
  byId('btnOpenShotLink').addEventListener('click', openPasted);
  linkInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); openPasted(); } });
}
