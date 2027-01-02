// Stammdaten: Scheibenkarten (Waffe + Kaliber + Stand + Distanz + Wertungsmodus, bei Langwaffen optional der Anschlag; das Kürzel setzt die App zusammen) mit Vorschau; Drucken: cardPrint.js.
import { normalizeCaliber } from '../../core/ammo.js';
import { drawCardImage } from '../../core/canvas/cardSheet.js';
import { describeCard, findCardByCode, normalizeCardDistance, profileFitsCard, profileHasDistance, resolveCard, sanitizeCard, sanitizeCardList } from '../../core/cards.js';
import { adoptSuggestions, buildCardKey, cardCodeIds, findSameCard, SHORT_CODE_KINDS } from '../../core/shortCodes.js';
import { compareAlphanumeric, sortByName } from '../../core/format.js';
import { extraValueLabel, stanceOf } from '../../core/keyExtras.js';
import { allowsRearSupport, FRONT_SUPPORT_GROUPS, POSITIONS, REAR_SUPPORTS } from '../../core/position.js';
import { getRangeMeterDistances } from '../../core/ranges.js';
import { describeScoredTarget } from '../../core/targets.js';
import { isLongGun } from '../../core/weapons.js';
import { store } from '../../store.js';
import { copyText } from '../about.js';
import { cardRefs } from '../cardLink.js';
import { showToast } from '../dialogs.js';
import { addOption, byId, fillSelect } from '../dom.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord } from '../itemPage.js';
import { bindCardPrintEvents, isPhotoProfile, printCard } from './cardPrint.js';
import { currentShortCodes, saveShortCodes } from './codes.js';
import { createMasterRow, emptyHint, registerMasterKind, saveMasterRecord, setError, setMasterSummary } from './common.js';

/* ---------------------------- Schlüssel kopieren ---------------------------- */
const COPY_ICON = '<svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>';

// Zum Einfügen in die Notiz eines Termins (core/appointmentNote.js); text: Beschriftung, ohne nur das Zeichen
function copyButton(card, cls, text = '') {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `${cls} flex items-center justify-center gap-2 transition active:scale-95`;
  btn.innerHTML = COPY_ICON;
  if (text) btn.append(text);
  else btn.setAttribute('aria-label', `Schlüssel ${card.name} kopieren`);
  btn.addEventListener('click', async () => {
    showToast(await copyText(card.name) ? `${card.name} kopiert` : 'Kopieren nicht möglich. Bitte gib den Schlüssel manuell ein.');
  });
  return btn;
}

/* --------------------------------- Liste --------------------------------- */
function cardRow(card) {
  const row = document.createElement('div');
  row.className = 'flex gap-2';
  const open = createMasterRow({ title: card.name, subtitle: describeCard(card, cardRefs()), label: `Karte ${card.name}`, onOpen: () => openRecord('card', card.id) });
  open.classList.add('min-w-0');
  row.append(open, copyButton(card, 'shrink-0 w-12 rounded-xl bg-gold-500/10 hover:bg-gold-500/20 border border-gold-500/25 text-gold-300'));
  return row;
}

function renderCardList() {
  const wrap = byId('cardList');
  const cards = store.targetCards;
  setMasterSummary('masterCards', String(cards.length));
  byId('btnPrintCards').classList.toggle('hidden', !cards.length);
  wrap.replaceChildren(...(cards.length
    ? cards.map(cardRow)
    : [emptyHint('Noch keine Karten angelegt. Lege zuerst Schießstand, Waffe und Wertungsmodus an und tippe dann auf „+ Neue Karte“.')]));
}

/* -------------------------------- Formular -------------------------------- */
// Auswahl füllen; gespeicherter Wert, der fehlt, bleibt als „(nicht mehr vorhanden)“ wählbar
function fillCardSelect(id, options, value, first = null) {
  const sel = byId(id);
  fillSelect(sel, options, { first: first !== null && (!options.length || first.always) ? ['', first.text] : null });
  if (value && !options.some(([v]) => v === value)) addOption(sel, value, '(nicht mehr vorhanden)');
  sel.value = value || (first && first.always ? '' : (options[0] ? options[0][0] : ''));
}

const selectedWeapon = () => store.customWeapons.find(w => w.id === byId('cardFormWeapon').value) || null;

function fillCaliberAndAmmo(caliber, ammoId) {
  const calibers = (selectedWeapon() || { calibers: [] }).calibers;
  const options = calibers.map(c => [c, c]);
  if (caliber && !calibers.includes(caliber)) options.push([caliber, caliber]);
  fillCardSelect('cardFormCaliber', options, caliber, { text: '– kein Kaliber angelegt –' });
  const key = normalizeCaliber(byId('cardFormCaliber').value);
  const ammo = store.customAmmo.filter(a => !key || normalizeCaliber(a.caliber) === key)
    .map(a => [a.id, a.name]).sort((a, b) => compareAlphanumeric(a[1], b[1]));
  fillCardSelect('cardFormAmmo', ammo, ammo.some(([id]) => id === ammoId) ? ammoId : '', { text: '– im Eintrag wählen –', always: true });
}

// Einzige Distanz des Stands vorschlagen, solange keine eingetragen ist
function suggestDistance() {
  const input = byId('cardFormDistance');
  const list = getRangeMeterDistances(store.customRanges.find(r => r.id === byId('cardFormRange').value));
  if (!input.value.trim() && list.length === 1) input.value = list[0].replace('m', '');
}

const selectedProfile = () => store.scoringProfiles.find(p => p.id === byId('cardFormProfile').value) || null;

/* ------------------------- Anschlag & Auflage (optional) ------------------------- */
// Nur mit Langwaffe und nicht bei IPSC, wie im Eintrag (core/position.js offersPosition)
const offersStance = () => {
  const weapon = selectedWeapon();
  return Boolean(weapon) && isLongGun(weapon.icon) && (selectedProfile() || {}).mode !== 'ipsc';
};
const NO_STANCE = ['', '— Keine Angabe —'];

function fillStance(card) {
  const options = (list) => list.map(x => [x.id, x.label]);
  fillSelect(byId('cardFormPosition'), options(POSITIONS), { first: NO_STANCE });
  byId('cardFormPosition').value = card.position || '';
  const front = byId('cardFormSupportFront');
  fillSelect(front, [], { first: NO_STANCE });
  FRONT_SUPPORT_GROUPS.forEach(g => {
    const og = document.createElement('optgroup');
    og.label = g.label;
    options(g.items).forEach(([id, label]) => addOption(og, id, label));
    front.appendChild(og);
  });
  front.value = card.supportFront || '';
  fillSelect(byId('cardFormSupportRear'), options(REAR_SUPPORTS), { first: NO_STANCE });
  byId('cardFormSupportRear').value = card.supportRear || '';
  byId('cardFormMovingTarget').checked = card.movingTarget === true;
}

// Sichtbarkeit: ganzer Bereich nur bei Langwaffe, Auflage hinten nur mit Auflage vorne
function renderStance() {
  byId('cardFormStance').classList.toggle('hidden', !offersStance());
  byId('cardFormSupportRearField').classList.toggle('hidden', !allowsRearSupport(byId('cardFormSupportFront').value));
}

// Gewählter Anschlag ({} = keiner oder nicht möglich)
function readStance() {
  if (!offersStance()) return {};
  return stanceOf({
    position: byId('cardFormPosition').value, supportFront: byId('cardFormSupportFront').value,
    supportRear: byId('cardFormSupportRear').value, movingTarget: byId('cardFormMovingTarget').checked
  });
}

// Kürzel der Karte und welche Teile dabei erst vergeben werden
function renderCardKey() {
  const withDistance = profileHasDistance(selectedProfile());
  byId('cardFormDistanceField').classList.toggle('hidden', !withDistance);
  byId('cardFormProfileField').classList.toggle('col-span-2', !withDistance);
  renderStance();
  const card = readCard();
  const { key, added } = buildCardKey(card, currentShortCodes(), store.scoringProfiles);
  byId('cardFormKey').textContent = key || '–';
  const one = (kind) => SHORT_CODE_KINDS.find(k => k.kind === kind).one;
  const stance = Object.keys(stanceOf(card)).length ? ', dahinter der Anschlag als Zusatz (feste Kürzel)' : '';
  byId('cardFormKeyHint').textContent = added.length
    ? `Neu vergeben: ${added.map(p => `${p.code} (${one(p.kind)})`).join(', ')}. Ändern unter Stammdaten → Kürzel.`
    : `Waffe-Kaliber-Stand-${withDistance ? 'Distanz-' : ''}Wertungsmodus${stance}, aus Stammdaten → Kürzel.`;
}

function openCardForm(id = null) {
  const c = store.targetCards.find(x => x.id === id) || {};
  const named = (list) => sortByName(list).map(x => [x.id, x.name]);
  fillCardSelect('cardFormRange', named(store.customRanges), c.rangeId, { text: '– kein Schießstand angelegt –' });
  fillCardSelect('cardFormWeapon', named(store.customWeapons), c.weaponId, { text: '– keine Waffe angelegt –' });
  // Ringscheiben zuerst: Die erste Zeile ist vorgewählt
  const fitting = store.scoringProfiles.filter(p => profileFitsCard(p, store.targets));
  const [rings, others] = [true, false].map(want => named(fitting.filter(p => (p.mode === 'rings') === want)));
  fillCardSelect('cardFormProfile', [...rings, ...others], c.profileId, { text: '– kein passender Wertungsmodus –' });
  fillCaliberAndAmmo(c.caliber || '', c.ammoId || '');
  byId('cardFormDistance').value = (c.distance || '').replace('m', '');
  fillStance(c);
  suggestDistance();
  renderCardKey();
  setError('cardFormError', '');
  byId('cardForm').classList.remove('hidden');
  byId('cardFormRange').focus({ preventScroll: true });
}

const closeCardForm = () => byId('cardForm').classList.add('hidden');

// Angaben des Formulars (ohne Kürzel)
function readCard() {
  const value = (id) => byId(id).value;
  return {
    id: currentRecordId() || undefined, rangeId: value('cardFormRange'), weaponId: value('cardFormWeapon'),
    caliber: value('cardFormCaliber'), distance: profileHasDistance(selectedProfile()) ? normalizeCardDistance(value('cardFormDistance')) : '', profileId: value('cardFormProfile'),
    ammoId: value('cardFormAmmo'), ...readStance()
  };
}

// { rec, codes } (codes: Kürzel samt den dabei neu vergebenen, null = keine neuen) oder { error }
function readCardForm() {
  const raw = readCard();
  if (!raw.rangeId) return { error: 'Bitte wähle einen Schießstand aus. Lege ihn bei Bedarf unter „Schießstände“ an.' };
  if (!raw.weaponId) return { error: 'Bitte wähle eine Waffe aus. Lege sie bei Bedarf unter „Waffen“ an.' };
  if (!raw.caliber) return { error: 'Bitte wähle ein Kaliber aus. Trage es bei Bedarf bei der Waffe ein.' };
  if (!raw.profileId) return { error: 'Bitte wähle einen Wertungsmodus aus. Lege ihn bei Bedarf unter „Wertungsmodi“ an.' };
  if (!raw.distance && profileHasDistance(selectedProfile())) return { error: 'Bitte gib die Distanz in Metern an (z. B. 25).' };
  const same = findSameCard(store.targetCards, raw);
  if (same) return { error: `Diese Karte ist bereits vorhanden: „${same.name}“.` };
  const resolved = currentShortCodes();
  const { key, added } = buildCardKey(raw, resolved, store.scoringProfiles);
  if (!key) return { error: 'Waffe, Kaliber, Schießstand oder Wertungsmodus ist nicht mehr vorhanden. Bitte wähle neu aus.' };
  const similar = findCardByCode(store.targetCards.filter(c => c.id !== raw.id), key);
  if (similar) return { error: `Das Kürzel ${key} ist zu ähnlich zu „${similar.name}“ (bitte unter Stammdaten → Kürzel ändern).` };
  const { printedAs } = store.targetCards.find(c => c.id === raw.id) || {};
  return { rec: sanitizeCard({ ...raw, name: key, printedAs }), codes: added.length ? adoptSuggestions(store.shortCodes, resolved, cardCodeIds(raw)) : null };
}

async function saveCardForm() {
  const { rec, codes, error } = readCardForm();
  if (error) return setError('cardFormError', error);
  if (codes) await saveShortCodes(codes);
  const photo = isPhotoProfile(rec.profileId) ? '. Bitte kopiere den KI-Auftrag erneut.' : ''; // der Auftrag nennt nur Karten mit Ring- oder Rasterscheibe
  await saveMasterRecord({
    storeKey: 'targetCards', rec, label: 'Karte', errorId: 'cardFormError', sanitizeList: sanitizeCardList,
    createdText: (r) => `Karte ${r.name} angelegt${photo}`, updatedText: `Karte aktualisiert${photo}`
  });
}

/* ------------------------------- Detailseite ------------------------------- */
const STANCE_FACTS = { position: 'Körperhaltung', supportFront: 'Auflage vorne', supportRear: 'Auflage hinten', movingTarget: 'Bewegtes Ziel' };

function cardFacts(card) {
  const r = resolveCard(card, cardRefs());
  return [
    ['Schießstand', r.range ? r.range.name : 'fehlt'], ['Waffe', r.weapon ? r.weapon.name : 'fehlt'], ['Kaliber', card.caliber],
    ['Distanz', r.distance], ['Wertungsmodus', r.profile ? r.profile.name : 'fehlt'],
    ['Scheibe', r.target ? describeScoredTarget(r.target, r.profile) : profileFitsCard(r.profile, store.targets) ? '' : 'fehlt'], ['Munition', r.ammo ? r.ammo.name : ''],
    ...Object.entries(stanceOf(card)).map(([field, value]) => [STANCE_FACTS[field], field === 'movingTarget' ? 'Ja' : extraValueLabel(field, value)])
  ];
}

function cardPreview(card) {
  const canvas = drawCardImage(document.createElement('canvas'), printCard(card));
  canvas.className = 'block w-full max-w-xs mx-auto rounded-lg';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Karte ${card.name} mit QR-Code`);
  const box = document.createElement('div');
  box.className = 'space-y-3';
  box.append(copyButton(card, 'w-full py-2.5 px-3 rounded-xl bg-gold-500 hover:bg-gold-400 text-sm font-bold text-slate-950', 'Schlüssel kopieren'), canvas);
  return box;
}

export function bindCardEvents() {
  registerMasterKind({
    kind: 'card', storeKey: 'targetCards', label: 'Scheibenkarte', listView: 'master:cards', newTitle: 'Neue Scheibenkarte', formId: 'cardForm',
    name: (c) => c.name, title: (c) => c.name, facts: cardFacts, extra: cardPreview,
    removeNote: 'Einträge bleiben erhalten; die gedruckte Karte wird danach nicht mehr erkannt.',
    render: renderCardList, open: openCardForm, close: closeCardForm, save: saveCardForm
  });
  byId('btnNewCard').addEventListener('click', () => newRecord('card'));
  bindCardPrintEvents();
  byId('btnCardFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnCardFormSave').addEventListener('click', saveCardForm);
  byId('cardFormWeapon').addEventListener('change', () => fillCaliberAndAmmo('', byId('cardFormAmmo').value));
  byId('cardFormCaliber').addEventListener('change', () => fillCaliberAndAmmo(byId('cardFormCaliber').value, byId('cardFormAmmo').value));
  byId('cardFormRange').addEventListener('change', suggestDistance);
  document.querySelectorAll('.card-form-input').forEach(el => {
    el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
      setError('cardFormError', '');
      renderCardKey();
    });
  });
}
