// Stammdaten: Scheibenkarten (Waffe + Kaliber + Stand + Distanz + Wertungsmodus; das Kürzel setzt die App zusammen) mit Vorschau und Druckbogen.
import { normalizeCaliber } from '../../core/ammo.js';
import { CARDS_PER_SHEET, drawCardImage, drawCardSheet } from '../../core/canvas/cardSheet.js';
import { buildCardLink, describeCard, findCardByCode, normalizeCardDistance, profileFitsCard, profileHasDistance, resolveCard, sanitizeCard, sanitizeCardList } from '../../core/cards.js';
import { adoptSuggestions, buildCardKey, cardCodeIds, findSameCard, SHORT_CODE_KINDS } from '../../core/shortCodes.js';
import { compareAlphanumeric, sortByName } from '../../core/format.js';
import { getTodayIso } from '../../core/model.js';
import { getRangeMeterDistances } from '../../core/ranges.js';
import { describeScoredTarget } from '../../core/targets.js';
import { store } from '../../store.js';
import { copyText } from '../about.js';
import { cardRefs } from '../cardLink.js';
import { showToast } from '../dialogs.js';
import { addOption, byId, fillSelect } from '../dom.js';
import { canvasToBlob, shareOrDownload } from '../download.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord } from '../itemPage.js';
import { getAppUrl } from '../shotLink.js';
import { currentShortCodes, saveShortCodes } from './codes.js';
import { createMasterRow, emptyHint, registerMasterKind, saveMasterRecord, setError, setMasterSummary } from './common.js';

// Treffer aus dem Foto gibt es nur mit Ringscheibe
const isPhotoProfile = (profileId) => (store.scoringProfiles.find(p => p.id === profileId) || { mode: 'rings' }).mode === 'rings';
const printCard = (card) => ({ code: card.name, link: buildCardLink(getAppUrl(), card.name), photo: isPhotoProfile(card.profileId) });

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
    showToast(await copyText(card.name) ? `${card.name} kopiert` : 'Kopieren nicht möglich – Schlüssel bitte abtippen');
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
  byId('btnCardSheet').classList.toggle('hidden', !cards.length);
  wrap.replaceChildren(...(cards.length
    ? cards.map(cardRow)
    : [emptyHint('Noch keine Karten. Lege zuerst Schießstand, Waffe und einen Wertungsmodus an, dann „+ Neue Karte“.')]));
}

// Druckbogen(e): je Tippen eine Datei – der nächste Bogen über den Knopf im Hinweis
async function saveCardSheet(index = 0) {
  const total = Math.ceil(store.targetCards.length / CARDS_PER_SHEET);
  const cards = store.targetCards.slice(index * CARDS_PER_SHEET, (index + 1) * CARDS_PER_SHEET);
  if (!cards.length) return;
  const blob = await canvasToBlob(drawCardSheet(document.createElement('canvas'), cards.map(printCard)));
  if (!blob) return showToast('Druckbogen konnte nicht erstellt werden.');
  const suffix = total > 1 ? `_${index + 1}` : '';
  const result = await shareOrDownload(blob, `Scheibenkarten_${getTodayIso()}${suffix}.png`, 'Scheibenkarten');
  if (result === 'aborted') return;
  const next = index + 1 < total ? { action: { label: `Bogen ${index + 2}`, run: () => saveCardSheet(index + 1) } } : {};
  showToast(total > 1 ? `Druckbogen ${index + 1} von ${total} gespeichert` : 'Druckbogen gespeichert – in A4 drucken', next);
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

// Kürzel der Karte und welche Teile dabei erst vergeben werden
function renderCardKey() {
  const withDistance = profileHasDistance(selectedProfile());
  byId('cardFormDistanceField').classList.toggle('hidden', !withDistance);
  byId('cardFormProfileField').classList.toggle('col-span-2', !withDistance);
  const { key, added } = buildCardKey(readCard(), currentShortCodes(), store.scoringProfiles);
  byId('cardFormKey').textContent = key || '–';
  const one = (kind) => SHORT_CODE_KINDS.find(k => k.kind === kind).one;
  byId('cardFormKeyHint').textContent = added.length
    ? `Neu vergeben: ${added.map(p => `${p.code} (${one(p.kind)})`).join(', ')}. Ändern unter Stammdaten → Kürzel.`
    : `Waffe-Kaliber-Stand-${withDistance ? 'Distanz-' : ''}Wertungsmodus, aus Stammdaten → Kürzel.`;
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
    ammoId: value('cardFormAmmo')
  };
}

// { rec, codes } (codes: Kürzel samt den dabei neu vergebenen, null = keine neuen) oder { error }
function readCardForm() {
  const raw = readCard();
  if (!raw.rangeId) return { error: 'Bitte einen Schießstand wählen (zuerst unter „Schießstände“ anlegen).' };
  if (!raw.weaponId) return { error: 'Bitte eine Waffe wählen (zuerst unter „Waffen“ anlegen).' };
  if (!raw.caliber) return { error: 'Bitte ein Kaliber wählen (zuerst bei der Waffe eintragen).' };
  if (!raw.profileId) return { error: 'Bitte einen Wertungsmodus wählen (zuerst unter „Wertungsmodi“ anlegen).' };
  if (!raw.distance && profileHasDistance(selectedProfile())) return { error: 'Distanz bitte in Metern angeben (z. B. 25).' };
  const same = findSameCard(store.targetCards, raw);
  if (same) return { error: `Diese Karte gibt es schon: „${same.name}“.` };
  const resolved = currentShortCodes();
  const { key, added } = buildCardKey(raw, resolved, store.scoringProfiles);
  if (!key) return { error: 'Waffe, Kaliber, Stand oder Wertungsmodus gibt es nicht mehr – bitte neu wählen.' };
  const similar = findCardByCode(store.targetCards.filter(c => c.id !== raw.id), key);
  if (similar) return { error: `Das Kürzel ${key} ist zu ähnlich zu „${similar.name}“ – bitte unter Stammdaten → Kürzel ändern.` };
  return { rec: sanitizeCard({ ...raw, name: key }), codes: added.length ? adoptSuggestions(store.shortCodes, resolved, cardCodeIds(raw)) : null };
}

async function saveCardForm() {
  const { rec, codes, error } = readCardForm();
  if (error) return setError('cardFormError', error);
  if (codes) await saveShortCodes(codes);
  const photo = isPhotoProfile(rec.profileId) ? ' – KI-Auftrag neu kopieren' : ''; // der Auftrag nennt nur Karten mit Ringscheibe
  await saveMasterRecord({
    storeKey: 'targetCards', rec, label: 'Karte', errorId: 'cardFormError', sanitizeList: sanitizeCardList,
    createdText: (r) => `Karte ${r.name} angelegt${photo}`, updatedText: `Karte aktualisiert${photo}`
  });
}

/* ------------------------------- Detailseite ------------------------------- */
function cardFacts(card) {
  const r = resolveCard(card, cardRefs());
  return [
    ['Schießstand', r.range ? r.range.name : 'fehlt'], ['Waffe', r.weapon ? r.weapon.name : 'fehlt'], ['Kaliber', card.caliber],
    ['Distanz', r.distance], ['Wertungsmodus', r.profile ? r.profile.name : 'fehlt'],
    ['Scheibe', r.target ? describeScoredTarget(r.target, r.profile) : profileFitsCard(r.profile, store.targets) ? '' : 'fehlt'], ['Munition', r.ammo ? r.ammo.name : '']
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
    kind: 'card', storeKey: 'targetCards', label: 'Scheibenkarte', section: 'masterCards', newTitle: 'Neue Scheibenkarte', formId: 'cardForm',
    name: (c) => c.name, title: (c) => c.name, facts: cardFacts, extra: cardPreview,
    removeNote: 'Einträge bleiben erhalten; die gedruckte Karte wird danach nicht mehr erkannt.',
    render: renderCardList, open: openCardForm, close: closeCardForm, save: saveCardForm
  });
  byId('btnNewCard').addEventListener('click', () => newRecord('card'));
  byId('btnCardSheet').addEventListener('click', () => saveCardSheet());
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
