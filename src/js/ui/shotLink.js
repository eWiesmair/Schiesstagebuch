// Treffer per Link („#treffer?…“, z. B. aus einer Fotoauswertung in einer KI-App): Link übernehmen,
// eingefügten Text öffnen und der Auftrag für die KI-App (Einstellungen → Funktionen).
import { isAmmoLink } from '../core/ammoLink.js';
import { PAGES_URL } from '../core/appinfo.js';
import { isCardLink } from '../core/cards.js';
import { getTodayIso } from '../core/model.js';
import {
  acceptsLinkShots, buildPhotoInstructions, describeLinkFormat, extractShotLink, getLinkDay, isGridLink, isShotLink, parseShotLink,
  planLinkFormat, prepareStateForLink
} from '../core/shotLink.js';
import { isOpticLink } from '../core/opticLink.js';
import { isReticleLink } from '../core/reticleLink.js';
import { isWatchLink } from '../core/watchLink.js';
import { ringTargets } from '../core/targets.js';
import { store } from '../store.js';
import { openAmmoLink } from './ammoLink.js';
import { openCardLink, openCardShots } from './cardLink.js';
import { openConfirm, showToast } from './dialogs.js';
import { saveDraftToLocal } from './draft.js';
import { renderAllEditorUI } from './editor.js';
import { confirmDiscard } from './editorChange.js';
import { switchView } from './router.js';
import { bindInstructionsCard } from './kiInstructions.js';
import { bindPastedLink } from './kiLink.js';
import { openOpticLink } from './opticLink.js';
import { openReticleLink } from './reticleLink.js';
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

/**
 * Treffer-Link, Karten-Link (QR-Code), Link von der Uhr, Munitions-, Optik- oder Absehen-Link übernehmen; bei ungespeichertem Eintrag, in den die
 * Treffer nicht passen, erst nachfragen.
 */
export function importShotLink(hash) {
  if (isAmmoLink(hash)) return openAmmoLink(hash);
  if (isOpticLink(hash)) return openOpticLink(hash);
  if (isReticleLink(hash)) return openReticleLink(hash);
  if (isCardLink(hash)) return openCardLink(hash);
  if (isWatchLink(hash)) return openWatchLink(hash);
  const link = parseShotLink(hash);
  if (!link.ok) return showToast(link.error);
  // Rasterscheibe (E5 A): Treffer gehören in den Fleck-Assistenten, nicht ins Tagebuch
  if (isGridLink(link, store.targets)) return showToast(GRID_LINK_HINT, { ms: 9000 });
  const on = getLinkDay(link, getTodayIso());
  if (link.card) return openCardShots(link, on, () => importWithoutCard(link, on));
  importWithoutCard(link, on);
}

function importWithoutCard(link, on) {
  if (link.code && !ringTargets(store.targets).some(t => t.code === link.code)) {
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

export const GRID_LINK_HINT = 'Dieser Link ist für eine Rasterscheibe. Kopiere ihn und füge ihn im Fleck-Assistenten ein (Ballistik, goldenes Symbol neben „Kombination“, „Link einfügen“).';

/** Treffer-, Karten-, Uhr-, Munitions-, Optik- oder Absehen-Link aus der Adresse nehmen (danach entfernt, damit er beim Neuladen nicht erneut übernommen wird) oder null. */
export function takeShotLinkFromAddress() {
  if (![isShotLink, isCardLink, isWatchLink, isAmmoLink, isOpticLink, isReticleLink].some(is => is(location.hash))) return null;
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
  bindInstructionsCard({ copy: 'btnCopyPhotoInstructions', show: 'btnShowPhotoInstructions', text: 'photoInstructionsText' },
    () => buildPhotoInstructions(getAppUrl(), store.targets, store.targetCards, store.scoringProfiles));
  // Rückfallweg: Link bzw. ganze KI-Antwort einfügen
  bindPastedLink({ input: 'inputShotLink', button: 'btnOpenShotLink', label: 'Treffer-Link', extract: extractShotLink, open: importShotLink });
}
