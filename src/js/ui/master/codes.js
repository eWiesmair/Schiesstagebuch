// Stammdaten: Kürzel für Waffen, Kaliber, Schießstände, Wertungsmodi und Munition auf einer Seite (Regeln: core/shortCodes.js).
// Fehlende stehen oben, vergebene je Art in einer Gruppe. Aus ihnen setzt sich der Schlüssel der Scheibenkarten zusammen; ändert sich ein Kürzel, heißen die Karten entsprechend um.
// Darunter die festen Zusätze (Ablauf, Anschlag; core/keyExtras.js) zum Nachlesen, nicht änderbar (Nutzer 2027-01-01).
import { sanitizeCardList } from '../../core/cards.js';
import {
  adoptSuggestions, findCodeConflict, listCodeItems, MAX_SHORT_CODE, normalizeShortCode, renameCards, resolveShortCodes,
  SHORT_CODE_KINDS, withShortCode
} from '../../core/shortCodes.js';
import { plural } from '../../core/format.js';
import { EXTRA_SEPARATOR, listKeyExtras } from '../../core/keyExtras.js';
import { store } from '../../store.js';
import { cardRefs } from '../cardLink.js';
import { showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { persist } from '../persist.js';
import { emptyHint, registerRenderer, renderMasterLists, setError, setMasterSummary } from './common.js';

/** Vergebene Kürzel, für die übrigen Datensätze Vorschläge */
export const currentShortCodes = () => resolveShortCodes(store.shortCodes, cardRefs(), store.targetCards);

/** Zeile „Kürzel“ der Detailseite */
export const shortCodeFact = (kind, id) => ['Kürzel', store.shortCodes[kind][id] || ''];

/** Neue Kürzel speichern und die Karten nachführen. Liefert die Anzahl umbenannter Karten. */
export async function saveShortCodes(codes) {
  store.shortCodes = codes;
  const { cards, renamed } = renameCards(store.targetCards, codes, cardRefs());
  if (renamed.length) store.targetCards = sanitizeCardList(cards);
  renderMasterLists(['shortCodes', 'targetCards']);
  await persist('shortCodes', codes);
  if (renamed.length) await persist('targetCards', store.targetCards);
  return renamed.length;
}

const renamedNote = (n) => (n ? ` – ${plural(n, 'Karte', 'Karten')} mit neuem Kürzel. Bitte neu drucken und den KI-Auftrag erneut kopieren.` : '');
const note = (text, renamed) => showToast(text + renamedNote(renamed), renamed ? { ms: 6000 } : {});

async function onCodeChange(input, { kind, id, name }) {
  const code = normalizeShortCode(input.value);
  const old = store.shortCodes[kind][id] || '';
  const other = findCodeConflict(store.shortCodes, kind, id, code, cardRefs());
  if (other) {
    input.value = old;
    setError('codeError', `„${code}“ ist zu ähnlich zum Kürzel von „${other.name}“.`);
    return;
  }
  setError('codeError', '');
  input.value = code;
  if (code === old) return;
  note(code ? `${name}: ${code}` : `Kürzel von ${name} entfernt`, await saveShortCodes(withShortCode(store.shortCodes, kind, id, code)));
}

/* ------------------------------------ Liste ------------------------------------ */

const rows = new Map(); // „Art:ID“ → Zeile; bleibt dieselbe, sonst springt der Fokus beim Weitertippen weg

function createCodeRow(kind, id) {
  const row = document.createElement('div');
  row.className = 'flex items-center gap-2 px-3 py-1.5 rounded-xl bg-tactical-950 border border-white/10';
  const text = document.createElement('label');
  text.className = 'min-w-0 flex-1';
  text.htmlFor = `code_${kind}_${id}`;
  const name = document.createElement('span');
  name.className = 'text-sm font-semibold text-white line-clamp-2';
  const sub = document.createElement('span');
  sub.className = 'block text-[11px] text-slate-400';
  sub.textContent = SHORT_CODE_KINDS.find(k => k.kind === kind).one;
  text.append(name, sub);
  // Vor dem Feld (sichtbar dahinter): Tab führt aus dem Feld in die nächste Zeile, auch wenn diese gerade wegrückt
  const accept = document.createElement('button');
  accept.type = 'button';
  accept.textContent = '✓';
  accept.className = 'order-last shrink-0 w-9 h-9 rounded-lg bg-gold-500/15 border border-gold-500/40 text-sm font-bold text-gold-300 transition active:scale-95';
  const input = document.createElement('input');
  Object.assign(input, { type: 'text', id: text.htmlFor, maxLength: MAX_SHORT_CODE, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false });
  input.className = 'w-24 shrink-0 px-2.5 py-1.5 rounded-lg bg-tactical-900 border border-white/15 focus:border-gold-400 focus:outline-none text-right text-sm font-bold uppercase text-gold-300 placeholder:font-medium placeholder:text-slate-500';
  input.addEventListener('change', () => onCodeChange(input, { kind, id, name: name.textContent }));
  accept.addEventListener('click', () => {
    const next = row.nextElementSibling || row.previousElementSibling;
    input.value = input.placeholder;
    onCodeChange(input, { kind, id, name: name.textContent });
    if (next) next.querySelector('button').focus({ preventScroll: true });
  });
  row.append(text, accept, input);
  return { row, name, sub, accept, input };
}

function codeRow(kind, item, { code = '', stored = false } = {}) {
  const key = `${kind}:${item.id}`;
  if (!rows.has(key)) rows.set(key, createCodeRow(kind, item.id));
  const { row, name, sub, accept, input } = rows.get(key);
  name.textContent = item.name;
  sub.classList.toggle('hidden', stored);
  accept.classList.toggle('hidden', stored || !code);
  accept.setAttribute('aria-label', `Vorschlag ${code} für ${item.name} übernehmen`);
  input.setAttribute('aria-label', `Kürzel ${item.name}`);
  if (stored || input !== document.activeElement) input.value = stored ? code : '';
  input.placeholder = stored ? '' : code;
  return row;
}

// Nur Zeilen anfassen, die wegfallen, dazukommen oder umziehen
function setRows(wrap, list) {
  [...wrap.children].filter(el => !list.includes(el)).forEach(el => el.remove());
  list.forEach((el, i) => { if (wrap.children[i] !== el) wrap.insertBefore(el, wrap.children[i] || null); });
}

// Gruppe je Art: beim Öffnen der App zugeklappt, bleibt danach, wie sie ist (E3 A, Nutzer 2026-12-26)
const groups = new Map();
function groupBox(id, label) {
  const box = document.createElement('details');
  box.id = id;
  box.className = 'group hidden rounded-xl bg-tactical-950/60 border border-white/10';
  const head = document.createElement('summary');
  head.className = 'flex items-center gap-2 px-3 py-3 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden text-sm font-semibold text-white';
  head.innerHTML = '<svg class="w-4 h-4 shrink-0 text-gold-400 transition-transform group-open:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  const title = document.createElement('span');
  title.className = 'flex-1';
  title.textContent = label;
  const count = document.createElement('span');
  count.className = 'shrink-0 px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold text-slate-400';
  head.append(title, count);
  const body = document.createElement('div');
  body.className = 'px-2 pb-2 space-y-2';
  box.append(head, body);
  return { box, count, body };
}

function createGroup({ kind, label }) {
  const group = groupBox(`codeGroup_${kind}`, label);
  groups.set(kind, group);
  return group.box;
}

// Feste Zusätze: je Schlüssel ein Block mit Kürzel und Bedeutung, ohne Eingabe
function createExtrasGroup() {
  const { box, count, body } = groupBox('codeGroup_extras', 'Zusätze (fest, nicht änderbar)');
  const extras = listKeyExtras();
  box.classList.remove('hidden');
  count.textContent = String(extras.length);
  const intro = document.createElement('p');
  intro.className = 'px-1 text-[11px] text-slate-400';
  intro.textContent = `Stehen mit ${EXTRA_SEPARATOR} hinter dem Schlüssel, je Zusatz KÜRZEL=WERT, z. B. DB-308-DS-100-P10/KH=LI/AV=BP. Der Ablauf (AB) gilt nur in Terminen.`;
  body.append(intro, ...extras.map(({ key, label, values }) => {
    const block = document.createElement('div');
    block.className = 'px-3 py-2 rounded-xl bg-tactical-950 border border-white/10';
    const title = document.createElement('div');
    title.className = 'text-sm font-semibold text-white';
    const code = document.createElement('span');
    code.className = 'font-bold text-gold-300';
    code.textContent = key;
    title.append(code, ` ${label}`);
    const list = document.createElement('dl');
    list.className = 'mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs';
    values.forEach(({ code, text }) => {
      const dt = document.createElement('dt');
      dt.className = 'font-bold text-gold-300';
      dt.textContent = `${key}=${code}`;
      const dd = document.createElement('dd');
      dd.className = 'text-slate-300';
      dd.textContent = text;
      list.append(dt, dd);
    });
    block.append(title, list);
    return block;
  }));
  return box;
}

function renderCodes() {
  const items = listCodeItems(cardRefs());
  const resolved = currentShortCodes();
  const missing = [];
  let total = 0;
  SHORT_CODE_KINDS.forEach(({ kind }) => {
    const set = [];
    items[kind].forEach(item => {
      const code = resolved[kind][item.id];
      (code && code.stored ? set : missing).push(codeRow(kind, item, code));
    });
    const { box, count, body } = groups.get(kind);
    setRows(body, set);
    count.textContent = String(set.length);
    box.classList.toggle('hidden', !set.length);
    total += items[kind].length;
  });
  setRows(byId('codeMissingList'), missing);
  byId('codeMissing').classList.toggle('hidden', !missing.length);
  byId('btnAdoptCodes').textContent = missing.length === 1 ? 'Vorschlag übernehmen' : `Alle ${missing.length} Vorschläge übernehmen`;
  byId('codeEmpty').classList.toggle('hidden', total > 0);
  setMasterSummary('masterCodes', missing.length ? `${missing.length} ${missing.length === 1 ? 'fehlt' : 'fehlen'}` : String(total));
}

export function bindCodeEvents() {
  const empty = emptyHint('Noch keine Stammdaten vorhanden. Lege zuerst Waffen, Schießstände und Wertungsmodi an.');
  empty.id = 'codeEmpty';
  byId('codeList').append(empty, ...SHORT_CODE_KINDS.map(createGroup), createExtrasGroup());
  registerRenderer('shortCodes', renderCodes, 'master');
  byId('btnAdoptCodes').addEventListener('click', async () => {
    setError('codeError', '');
    note('Vorschläge übernommen', await saveShortCodes(adoptSuggestions(store.shortCodes, currentShortCodes())));
  });
}
