// Scheibenkarte: vom Kürzel zum richtigen Eintrag – aus dem Treffer-Link der KI („karte=“) oder dem QR-Code der Karte
// („#start?karte=…“). Regeln (Nutzer 2026-12-23), core/cards.js: gleicher Tag, Stand, Waffe, Kaliber, Distanz, Scheibe und Punkte
// (IPSC und Fallscheiben: gleiche Wertung) → dort weiter (erst der offene Eintrag, dann das Tagebuch); sonst neuer Eintrag, der offene wird vorher gespeichert.
import { createStateFromCard, describeCard, findCardByCode, findSessionForCard, linkForCard, matchesCardOn, parseCardLink, resolveCard } from '../core/cards.js';
import { cardFromKey } from '../core/shortCodes.js';
import { cloneSessionToEditor, countHits, getTodayIso } from '../core/model.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { renderAllEditorUI } from './editor.js';
import { openInEditor } from './editorChange.js';
import { saveBeforeSwitch } from './editorSession.js';
import { createMasterRow } from './master/common.js';
import { hideModal, showModal } from './modal.js';
import { switchView } from './router.js';
import { openShotPlot } from './shotPlot.js';

/** Stammdaten, auf die Karten verweisen */
export const cardRefs = () => ({ ranges: store.customRanges, weapons: store.customWeapons, profiles: store.scoringProfiles, targets: store.targets, ammo: store.customAmmo });

// Angelegte Karte zum Kürzel; ohne Karte ergibt sich die Kombination aus den Teilen des Schlüssels
const cardForCode = (code) => findCardByCode(store.targetCards, code) || cardFromKey(code, store.shortCodes, cardRefs());

/**
 * Eintrag zur Karte in den Editor bringen. forceNew: nicht fortsetzen, immer neu.
 * Liefert { isNew, saved } (saved: der offene Eintrag wurde vorher gespeichert) oder null (nicht möglich, Hinweis ist gezeigt).
 */
async function openEntryForCard(card, day, { forceNew = false, shots = 0 } = {}) {
  const refs = cardRefs();
  const { missing } = resolveCard(card, refs);
  if (missing.length) {
    showToast(`Karte ${card.name}: ${missing.join(', ')} fehlt. Bitte ergänze die Angaben unter Stammdaten → Scheibenkarten.`, { ms: 6000 });
    return null;
  }
  if (!forceNew && matchesCardOn(store.state, card, refs, day)) {
    store.activeTab = 'hits';
    if (store.activeView !== 'editor') switchView('editor');
    renderAllEditorUI();
    return { isNew: false, saved: false };
  }
  const saved = store.isDirty;
  if (!(await saveBeforeSwitch())) return null;
  const found = forceNew ? null : findSessionForCard(store.sessions, card, refs, day);
  store.editReturnEntryId = null;
  openInEditor(found ? cloneSessionToEditor(found)
    : createStateFromCard(card, refs, { sessions: store.sessions, day, shots }), { tab: 'hits' });
  return { isNew: !found, saved };
}

const SAVED_NOTE = 'Der vorher offene Eintrag ist gespeichert.';

// on: { day, note } aus getLinkDay
async function openShotsForCard(card, link, on, { forceNew = false } = {}) {
  const result = await openEntryForCard(card, on.day, { forceNew, shots: link.shots.length });
  if (!result) return;
  const { target } = store.state;
  if (!target) { // IPSC, Fallscheiben: kein Trefferbild, der Eintrag ist trotzdem der richtige
    return showToast(`Karte ${card.name}: Treffer aus einem Foto sind nur bei Ringscheiben möglich. Bitte trage sie manuell ein.${result.saved ? ` ${SAVED_NOTE}` : ''}`, { ms: 6000 });
  }
  const intro = [`Karte ${card.name}: ${result.isNew ? 'neuer Eintrag angelegt' : 'passender Eintrag gefunden'}.`, on.note];
  if (result.saved) intro.push(SAVED_NOTE);
  if (link.code && link.code !== target.code) intro.push(`Die KI hat die Scheibe „${link.code}“ erkannt, gewertet wird mit „${target.name}“ der Karte.`);
  const offerNew = !result.isNew && countHits(store.state.rounds) > 0;
  openShotPlot(linkForCard(link, card), {
    addRound: true, intro: intro.filter(Boolean).join(' '),
    onNewEntry: offerNew ? () => openShotsForCard(card, link, on, { forceNew: true }) : null
  });
}

/** Treffer-Link mit Kürzel; withoutCard(): Ablauf ohne Karte (Kürzel unbekannt und keine Karte gewählt). */
export function openCardShots(link, on, withoutCard) {
  const card = cardForCode(link.card);
  if (card) return openShotsForCard(card, link, on);
  pickCard(link.card, (picked) => openShotsForCard(picked, link, on), withoutCard);
}

/** QR-Code der Karte gescannt: Eintrag ohne Treffer vorbereiten bzw. den passenden von heute öffnen. */
export function openCardLink(hash) {
  const link = parseCardLink(hash);
  if (!link.ok) return showToast(link.error);
  const open = async (card) => {
    const result = await openEntryForCard(card, getTodayIso());
    if (!result) return;
    const text = `Karte ${card.name}: ${result.isNew ? 'neuer Eintrag vorbereitet' : 'passender Eintrag von heute geöffnet'}`;
    showToast(result.saved ? `${text}. ${SAVED_NOTE}` : text);
  };
  const card = cardForCode(link.code);
  if (card) return open(card);
  pickCard(link.code, open, null);
}

/* ------------------------------ Karte wählen ------------------------------ */
let onNone = null;
const closeCardPick = () => { hideModal('cardPickModal'); onNone = null; };

// Kürzel unbekannt (falsch gelesen, Karte gelöscht): Karte wählen oder ohne Karte weiter
function pickCard(code, onPick, withoutCard) {
  if (!store.targetCards.length) {
    showToast(`Karte „${code}“ ist auf diesem Gerät nicht angelegt (Stammdaten → Scheibenkarten).`, { ms: 6000 });
    if (withoutCard) withoutCard();
    return;
  }
  onNone = withoutCard;
  byId('cardPickText').textContent = `Das Kürzel „${code}“ ist in den Stammdaten nicht vorhanden.`;
  byId('btnCardPickNone').classList.toggle('hidden', !withoutCard);
  byId('cardPickList').replaceChildren(...store.targetCards.map(card => createMasterRow({
    title: card.name, subtitle: describeCard(card, cardRefs()), label: `Karte ${card.name}`,
    onOpen: () => { closeCardPick(); onPick(card); }
  })));
  showModal('cardPickModal', { dismiss: closeCardPick });
}

export function bindCardLinkEvents() {
  byId('btnCardPickClose').addEventListener('click', closeCardPick);
  byId('btnCardPickNone').addEventListener('click', () => {
    const run = onNone;
    closeCardPick();
    if (run) run();
  });
}
