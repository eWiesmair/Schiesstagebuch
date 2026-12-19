// Vorschläge unter Freitextfeldern – eigene Liste statt <datalist>: Android zeigt die Vorschläge einer Datalist in
// einem eigenen Popup, das beim Scrollen oder Öffnen der Tastatur nicht mitwandert und mitten im Formular hängen
// bleibt. Die Liste hier steht in der Seite direkt unter dem Feld und scrollt mit.
// Gebrauch: <input data-suggest="<id einer datalist>">. Die <datalist> bleibt die Datenquelle (Optionen wie bisher
// befüllt), das Feld ist nur nicht mehr per list= mit ihr verbunden. Auswahl: antippen oder Pfeiltasten + Enter;
// Escape schließt nur die Liste. Übernahme löst input/change am Feld aus wie Tippen.
// Die Liste öffnet beim Tippen, beim Antippen des Felds und mit Pfeil runter – nicht schon, wenn ein Formular das Feld
// beim Öffnen fokussiert (sonst schöbe sie sofort das halbe Formular nach unten).
import { filterSuggestions } from '../core/suggest.js';

const LIST_ID = 'suggestList';
let box = null;       // die eine Liste, wandert zum jeweils aktiven Feld
let current = null;   // Feld, zu dem die Liste gerade gehört
let active = -1;      // per Pfeiltaste markierter Vorschlag
let picking = false;  // während der Übernahme nicht neu öffnen

const isSuggestInput = (el) => el instanceof HTMLInputElement && Boolean(el.dataset.suggest);

function sourceValues(input) {
  const dl = document.getElementById(input.dataset.suggest);
  return dl ? [...dl.options].map(o => o.value) : [];
}

function ensureBox() {
  if (box) return box;
  box = document.createElement('div');
  box.id = LIST_ID;
  box.setAttribute('role', 'listbox');
  box.className = 'mt-1 rounded-xl border border-white/15 bg-tactical-850 overflow-hidden';
  // Antippen darf den Fokus nicht aus dem Feld nehmen (sonst schließt die Liste vor dem Klick)
  box.addEventListener('pointerdown', (e) => e.preventDefault());
  box.addEventListener('mousedown', (e) => e.preventDefault());
  box.addEventListener('click', (e) => {
    const opt = e.target.closest('[role="option"]');
    if (opt) pick(opt.dataset.value);
  });
  return box;
}

// Liste unter das Feld; steht es in einer Zeile mit Knöpfen (Kaliber +, Übung ✕), unter die ganze Zeile
function placeBox(input) {
  const parent = input.parentElement;
  const style = parent ? getComputedStyle(parent) : null;
  const inRow = style && style.display.includes('flex') && !style.flexDirection.startsWith('column');
  const anchor = inRow ? parent : input;
  if (anchor.nextElementSibling !== box) anchor.after(box);
}

function setExpanded(input, open) {
  input.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (!open) input.removeAttribute('aria-activedescendant');
}

export function closeSuggestions() {
  if (current) setExpanded(current, false);
  if (box) { box.remove(); box.replaceChildren(); }
  current = null;
  active = -1;
}

function render(input) {
  const values = filterSuggestions(sourceValues(input), input.value);
  if (!values.length) { closeSuggestions(); return; }
  ensureBox();
  if (current && current !== input) setExpanded(current, false);
  current = input;
  active = -1;
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', LIST_ID);
  box.replaceChildren(...values.map((v, i) => {
    const opt = document.createElement('button');
    opt.type = 'button';
    opt.tabIndex = -1;
    opt.id = `${LIST_ID}-${i}`;
    opt.setAttribute('role', 'option');
    opt.dataset.value = v;
    opt.className = 'block w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-medium text-white border-b border-white/5 last:border-b-0 hover:bg-tactical-800 transition';
    opt.textContent = v;
    return opt;
  }));
  placeBox(input);
  setExpanded(input, true);
}

function markActive(index) {
  const opts = box ? [...box.querySelectorAll('[role="option"]')] : [];
  if (!opts.length || !current) return;
  active = (index + opts.length) % opts.length;
  opts.forEach((o, i) => {
    o.classList.toggle('bg-tactical-800', i === active);
    o.setAttribute('aria-selected', i === active ? 'true' : 'false');
  });
  current.setAttribute('aria-activedescendant', opts[active].id);
  opts[active].scrollIntoView({ block: 'nearest' });
}

function pick(value) {
  const input = current;
  if (!input || value === undefined) return;
  closeSuggestions();
  picking = true;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  picking = false;
}

function onKeydown(e) {
  if (e.key === 'ArrowDown' && isSuggestInput(e.target) && e.target !== current) {
    e.preventDefault();
    render(e.target);
    return;
  }
  if (!current || e.target !== current || !box || !box.isConnected) return;
  const count = box.querySelectorAll('[role="option"]').length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    markActive(active < 0 && e.key === 'ArrowUp' ? count - 1 : active + (e.key === 'ArrowDown' ? 1 : -1));
  } else if (e.key === 'Enter' && active >= 0) {
    // markierten Vorschlag übernehmen statt das Formular zu speichern
    e.preventDefault();
    e.stopPropagation();
    pick(box.querySelectorAll('[role="option"]')[active].dataset.value);
  } else if (e.key === 'Escape') {
    // nur die Liste schließen, nicht das Formular/Fenster
    e.preventDefault();
    e.stopPropagation();
    closeSuggestions();
  } else if (e.key === 'Tab') {
    closeSuggestions();
  }
}

export function bindSuggestEvents() {
  document.addEventListener('focusin', (e) => {
    if (current && e.target !== current && !(box && box.contains(e.target))) closeSuggestions();
  });
  document.addEventListener('click', (e) => {
    if (isSuggestInput(e.target) && e.target !== current) render(e.target);
  });
  document.addEventListener('input', (e) => {
    if (!picking && isSuggestInput(e.target) && document.activeElement === e.target) render(e.target);
  });
  document.addEventListener('focusout', (e) => {
    if (e.target === current && !(box && box.contains(e.relatedTarget))) closeSuggestions();
  });
  // Capture: vor den Enter-/Escape-Handlern der Formulare und der Zurück-Logik
  document.addEventListener('keydown', onKeydown, true);
}
