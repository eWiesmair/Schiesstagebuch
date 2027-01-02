// Scheibenkarte: vom Kürzel zum richtigen Eintrag – aus dem Treffer-Link der KI („karte=“) oder dem QR-Code der Karte
// („#start?karte=…“). Regeln (Nutzer 2026-12-23), core/cards.js: gleicher Tag, Stand, Waffe, Kaliber, Distanz, Scheibe und Punkte
// (IPSC und Fallscheiben: gleiche Wertung) → dort weiter;
// sonst startet der Termin des Tages mit diesem Schlüssel (core/cardEntry.js), sonst ein neuer Eintrag. Der offene wird vorher gespeichert.
import { createStateFromAppointment, describeAppointment } from '../core/appointments.js';
import { describeCardOption, nameCardOption, planCardEntry } from '../core/cardEntry.js';
import { createStateFromCard, describeCard, findCardByCode, linkForCard, parseCardLink, resolveCard } from '../core/cards.js';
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

// Geholte Termine eines Tages (Funktion „Termine“ an, Zwischenspeicher zum eingetragenen Link), auch vergangene
function appointmentsOn(day) {
  const { appointments, calendarSource } = store;
  if (!store.appointmentsEnabled || appointments.url !== calendarSource.url) return [];
  return appointments.events.filter(e => e.date === day).map(e => describeAppointment(e, store.shortCodes, cardRefs()));
}

const planEntry = (card, day) => planCardEntry({
  state: store.state, sessions: store.sessions, card, refs: cardRefs(), day, appointments: appointmentsOn(day), otherIds: store.appointments.events.map(e => e.id)
});

/**
 * Möglichkeit aus planCardEntry in den Editor bringen; option null: neuer Eintrag aus der Karte.
 * Liefert { option, saved } (saved: der offene Eintrag wurde vorher gespeichert) oder null (nicht möglich, Hinweis ist gezeigt).
 */
async function loadOption(option, card, day, shots) {
  if (option && option.kind === 'open') {
    store.activeTab = 'hits';
    if (store.activeView !== 'editor') switchView('editor');
    renderAllEditorUI();
    return { option, saved: false };
  }
  const saved = store.isDirty;
  if (!(await saveBeforeSwitch())) return null;
  store.editReturnEntryId = null;
  const refs = cardRefs();
  const { sessions } = store;
  const state = !option ? createStateFromCard(card, refs, { sessions, day, shots })
    : option.kind === 'session' ? cloneSessionToEditor(option.session)
      : createStateFromAppointment(option.a, refs, { sessions, entry: option.entry, shots });
  openInEditor(state, { tab: 'hits' });
  return { option, saved };
}

/**
 * Eintrag zur Karte öffnen, danach onReady({ option, options, saved }). Ist nicht klar, welcher (core/cardEntry.js), fragt die App.
 * forceNew: nicht fortsetzen, immer neu; ask: immer fragen.
 */
async function openEntryForCard(card, day, onReady, { forceNew = false, ask = false, shots = 0 } = {}) {
  const { missing } = resolveCard(card, cardRefs());
  if (missing.length) {
    showToast(`Karte ${card.name}: ${missing.join(', ')} fehlt. Bitte ergänze die Angaben unter Stammdaten → Scheibenkarten.`, { ms: 6000 });
    return;
  }
  const { choice, options } = forceNew ? { choice: null, options: [] } : planEntry(card, day);
  const open = async (option) => {
    const result = await loadOption(option, card, day, shots);
    if (result) onReady({ ...result, options });
  };
  if (options.length > 1 && (ask || !choice)) return pickEntry(card, options, open, shots > 0);
  await open(choice);
}

const SAVED_NOTE = 'Der vorher offene Eintrag ist gespeichert.';

// Was mit der Karte geschah; texts: { fresh, found }. Der Name steht dabei, wenn der Eintrag vom Termin kommt oder mehrere passen
function describeOpened({ option, options }, { fresh, found }) {
  if (!option) return fresh;
  const name = `„${nameCardOption(option)}“`;
  if (option.kind === 'appointment') return `Eintrag ${name} aus dem Termin gestartet`;
  return options.length > 1 ? `Eintrag ${name} geöffnet` : found;
}

// on: { day, note } aus getLinkDay; how: { forceNew, ask } für openEntryForCard
function openShotsForCard(card, link, on, how = {}) {
  return openEntryForCard(card, on.day, (result) => showShots(card, link, on, result), { ...how, shots: link.shots.length });
}

function showShots(card, link, on, result) {
  const { option, options, saved } = result;
  const { target } = store.state;
  const opened = describeOpened(result, { fresh: 'neuer Eintrag angelegt', found: 'passender Eintrag gefunden' });
  if (!target) { // IPSC, Fallscheiben: kein Trefferbild, der Eintrag ist trotzdem der richtige
    return showToast(`Karte ${card.name}: Treffer aus einem Foto sind nur bei Ring- und Rasterscheiben möglich. Bitte trage sie manuell ein.${saved ? ` ${SAVED_NOTE}` : ''}`, { ms: 6000 });
  }
  const intro = [`Karte ${card.name}: ${opened}.`, on.note];
  if (saved) intro.push(SAVED_NOTE);
  if (link.code && link.code !== target.code) intro.push(`Die KI hat die Scheibe „${link.code}“ erkannt, gewertet wird mit „${target.name}“ der Karte.`);
  // Ausweg, wenn es doch der falsche ist: andere Möglichkeit wählen, sonst ein neuer Eintrag
  const other = options.length > 1 ? { label: 'Anderen Eintrag wählen', how: { ask: true } }
    : option && option.kind === 'appointment' ? { label: 'Stattdessen Training ohne Termin', how: { forceNew: true } }
      : option && countHits(store.state.rounds) > 0 ? { label: 'Stattdessen neuer Eintrag', how: { forceNew: true } } : null;
  openShotPlot(linkForCard(link, card), {
    addRound: true, intro: intro.filter(Boolean).join(' '),
    ...(other ? { onNewEntry: () => openShotsForCard(card, link, on, other.how), newEntryLabel: other.label } : {})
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
  const open = (card) => openEntryForCard(card, getTodayIso(), (result) => {
    const text = `Karte ${card.name}: ${describeOpened(result, { fresh: 'neuer Eintrag vorbereitet', found: 'passender Eintrag von heute geöffnet' })}`;
    showToast(result.saved ? `${text}. ${SAVED_NOTE}` : text);
  });
  const card = cardForCode(link.code);
  if (card) return open(card);
  pickCard(link.code, open, null);
}

/* ------------------------- Karte bzw. Eintrag wählen ------------------------- */
let onNone = null;
const closeCardPick = () => { hideModal('cardPickModal'); onNone = null; };

// Auswahl zeigen; none: { label, run } für den Knopf darunter oder null; rows: Angaben für createMasterRow
function showPick({ title, text, none, rows }) {
  onNone = none && none.run;
  byId('cardPickTitle').textContent = title;
  byId('cardPickText').textContent = text;
  byId('btnCardPickNone').textContent = none ? none.label : '';
  byId('btnCardPickNone').classList.toggle('hidden', !none);
  byId('cardPickList').replaceChildren(...rows.map(({ onOpen, ...row }) => createMasterRow({ ...row, onOpen: () => { closeCardPick(); onOpen(); } })));
  showModal('cardPickModal', { dismiss: closeCardPick });
}

// Kürzel unbekannt (falsch gelesen, Karte gelöscht): Karte wählen oder ohne Karte weiter
function pickCard(code, onPick, withoutCard) {
  if (!store.targetCards.length) {
    showToast(`Karte „${code}“ ist auf diesem Gerät nicht angelegt (Stammdaten → Scheibenkarten).`, { ms: 6000 });
    if (withoutCard) withoutCard();
    return;
  }
  showPick({
    title: 'Welche Karte ist es?', text: `Das Kürzel „${code}“ ist in den Stammdaten nicht vorhanden.`,
    none: withoutCard ? { label: 'Ohne Karte weiter', run: withoutCard } : null,
    rows: store.targetCards.map(card => ({ title: card.name, subtitle: describeCard(card, cardRefs()), label: `Karte ${card.name}`, onOpen: () => onPick(card) }))
  });
}

// Mehrere Einträge passen zur Karte (Foto oder QR-Code); onPick(option), null = neues Training ohne Termin
function pickEntry(card, options, onPick, fromPhoto) {
  showPick({
    title: fromPhoto ? 'Zu welchem Eintrag gehört das Foto?' : 'Welchen Eintrag öffnen?', text: `Zur Karte ${card.name} passen mehrere Einträge.`,
    none: { label: 'Neues Training ohne Termin', run: () => onPick(null) },
    rows: options.map(option => ({ ...describeCardOption(option), onOpen: () => onPick(option) }))
  });
}

export function bindCardLinkEvents() {
  byId('btnCardPickClose').addEventListener('click', closeCardPick);
  byId('btnCardPickNone').addEventListener('click', () => {
    const run = onNone;
    closeCardPick();
    if (run) run();
  });
}
