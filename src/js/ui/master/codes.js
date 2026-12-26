// Stammdaten: Kürzel für Waffen, Kaliber, Schießstände, Wertungsmodi und Munition auf einer Seite (Regeln: core/shortCodes.js).
// Aus ihnen setzt sich der Schlüssel der Scheibenkarten zusammen; ändert sich ein Kürzel, heißen die Karten entsprechend um.
import { sanitizeCardList } from '../../core/cards.js';
import {
  adoptSuggestions, findCodeConflict, listCodeItems, MAX_SHORT_CODE, normalizeShortCode, renameCards, resolveShortCodes,
  SHORT_CODE_KINDS, withShortCode
} from '../../core/shortCodes.js';
import { plural } from '../../core/format.js';
import { store } from '../../store.js';
import { cardRefs } from '../cardLink.js';
import { showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { persist } from '../persist.js';
import { emptyHint, groupHeading, registerRenderer, renderMasterLists, setError, setMasterSummary } from './common.js';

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

const renamedNote = (n) => (n ? ` – ${plural(n, 'Karte', 'Karten')} mit neuem Kürzel: neu drucken, KI-Auftrag neu kopieren` : '');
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

function createCodeRow(kind, item) {
  const row = document.createElement('label');
  row.className = 'flex items-center gap-3 px-3 py-1.5 rounded-xl bg-tactical-950 border border-white/10';
  const text = document.createElement('span');
  text.className = 'min-w-0 flex-1 text-sm font-semibold text-white truncate';
  text.textContent = item.name;
  const input = document.createElement('input');
  Object.assign(input, { type: 'text', maxLength: MAX_SHORT_CODE, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false });
  input.dataset.code = `${kind}:${item.id}`;
  input.setAttribute('aria-label', `Kürzel ${item.name}`);
  input.className = 'w-24 shrink-0 px-2.5 py-1.5 rounded-lg bg-tactical-900 border border-white/15 focus:border-gold-400 focus:outline-none text-right text-sm font-bold uppercase text-gold-300 placeholder:font-medium placeholder:text-slate-500';
  input.addEventListener('change', () => onCodeChange(input, { kind, ...item }));
  row.append(text, input);
  return row;
}

let drawn = ''; // gezeichnete Zeilen: bleiben sie gleich, nur die Werte setzen (der Fokus springt sonst beim Weitertippen weg)

function renderCodes() {
  const items = listCodeItems(cardRefs());
  const wrap = byId('codeList');
  const signature = JSON.stringify(SHORT_CODE_KINDS.map(({ kind }) => items[kind].map(it => [it.id, it.name])));
  if (signature !== drawn) {
    drawn = signature;
    const groups = SHORT_CODE_KINDS.filter(({ kind }) => items[kind].length)
      .flatMap(({ kind, label }) => [groupHeading(label), ...items[kind].map(it => createCodeRow(kind, it))]);
    wrap.replaceChildren(...(groups.length ? groups : [emptyHint('Noch keine Stammdaten. Lege zuerst Waffen, Schießstände und Wertungsmodi an.')]));
  }
  const resolved = currentShortCodes();
  const all = Object.values(resolved).flatMap(map => Object.values(map));
  wrap.querySelectorAll('[data-code]').forEach(input => {
    const at = input.dataset.code.indexOf(':');
    const { code = '', stored = false } = resolved[input.dataset.code.slice(0, at)][input.dataset.code.slice(at + 1)] || {};
    if (input !== document.activeElement) input.value = stored ? code : '';
    input.placeholder = stored ? '' : code;
  });
  const open = all.filter(c => !c.stored).length;
  setMasterSummary('masterCodes', open ? `${open} offen` : String(all.length));
  byId('btnAdoptCodes').classList.toggle('hidden', !open);
}

export function bindCodeEvents() {
  registerRenderer('shortCodes', renderCodes, 'master');
  byId('btnAdoptCodes').addEventListener('click', async () => {
    setError('codeError', '');
    note('Vorschläge übernommen', await saveShortCodes(adoptSuggestions(store.shortCodes, currentShortCodes())));
  });
}
