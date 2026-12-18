// Tagebuch-Ansicht: Suche, einklappbare Filter, Sortierung, kompakte Eintragskarten.
// Seitenweise Anzeige: Gefiltert und sortiert wird über alle Einträge (im Speicher, schnell),
// Karten gebaut werden nur für die ersten LOGBOOK_PAGE_SIZE (weitere über „Weitere anzeigen“).
import { compareEntriesByDate, summarizeEntry } from '../core/entry.js';
import { formatShortDate, plural } from '../core/format.js';
import { cloneSessionToEditor, getWeaponLabel } from '../core/model.js';
import { getSessionType, getSessionTypeLabel } from '../core/scoring.js';
import { getSessionSummary } from '../core/session.js';
import { store } from '../store.js';
import { byId, fillSelect } from './dom.js';
import { openEntryView } from './entryView.js';
import { startNewSession } from './sessions.js';

export const FILTER_IDS = ['filterYear', 'filterWeapon', 'filterDistance', 'filterMode', 'filterType'];
export const LOGBOOK_PAGE_SIZE = 50;

// Anzeige wieder auf die erste Seite begrenzen (neue Suche/Filter, Wechsel ins Tagebuch)
export function resetLogbookPaging() {
  store.logbookLimit = LOGBOOK_PAGE_SIZE;
}

export function showMoreLogbookEntries() {
  store.logbookLimit += LOGBOOK_PAGE_SIZE;
  renderLogbookView();
}

const entryYear = (s) => String(s.date || '').slice(0, 4);

// Filter ein-/ausklappen (Standard: eingeklappt)
export function renderFilterPanel() {
  const open = store.logbookFiltersOpen;
  byId('logbookFilterPanel').classList.toggle('hidden', !open);
  byId('btnToggleFilters').setAttribute('aria-expanded', String(open));
  byId('filterChevron').classList.toggle('rotate-180', open);
}

export function toggleFilterPanel() {
  store.logbookFiltersOpen = !store.logbookFiltersOpen;
  renderFilterPanel();
}

// Zuletzt eingetragene Auswahlwerte je Auswahlfeld (gleiche Werte → DOM bleibt unverändert)
const filledOptions = new Map();

function fillFilterSelect(elId, allLabel, values) {
  const sel = byId(elId);
  const signature = `${allLabel}\n${values.join('\n')}`;
  if (filledOptions.get(elId) === signature && sel.options.length === values.length + 1) return;
  filledOptions.set(elId, signature);
  const prev = sel.value;
  fillSelect(sel, values.map(v => [v, v]), { first: ['', allLabel] });
  sel.value = values.includes(prev) ? prev : '';
}

// Stand des Tagebuchs, aus dem die Auswahllisten zuletzt gefüllt wurden. store.sessions wird bei jeder Änderung
// (Laden, Speichern, Löschen, Import, Cloud) als neue Liste gesetzt – gleiche Liste = gleiche Auswahlwerte.
let filterSource = null;

// Auswahllisten (Jahr, Waffe, Distanz) für Tagebuch und Analyse – nur nach einer Datenänderung neu berechnen,
// nicht bei jedem Tastendruck in der Suche oder jeder Filteränderung (docs/Performance-Konzept.md, Schritt D).
export function populateFilterDropdowns() {
  if (filterSource === store.sessions) return;
  filterSource = store.sessions;
  // Waffe + Kaliber getrennt (z. B. „CZ Shadow 2 · 9×19“ und „CZ Shadow 2 · .22lr“)
  const weapons = [...new Set(store.sessions.map(getWeaponLabel).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
  const distances = [...new Set(store.sessions.map(s => s.distance).filter(Boolean))].sort((a, b) => {
    const na = parseFloat(a) || 9999, nb = parseFloat(b) || 9999;
    return na - nb;
  });

  const years = [...new Set(store.sessions.map(entryYear).filter(y => /^\d{4}$/.test(y)))].sort().reverse();
  fillFilterSelect('filterYear', 'Alle Jahre', years);

  ['filterWeapon', 'statsFilterWeapon'].forEach(elId => fillFilterSelect(elId, 'Alle Waffen', weapons));
  ['filterDistance', 'statsFilterDistance'].forEach(elId => fillFilterSelect(elId, 'Alle Distanzen', distances));
}

export function renderLogbookView() {
  populateFilterDropdowns();

  const query = (byId('filterSearch').value || '').trim().toLowerCase();
  const fYear = byId('filterYear').value;
  const fWeapon = byId('filterWeapon').value;
  const fDist = byId('filterDistance').value;
  const fMode = byId('filterMode').value;
  const fType = byId('filterType').value;
  const fSort = byId('filterSort').value;

  // Anzahl aktiver Filter (inkl. abweichender Sortierung) am eingeklappten Filter-Button
  const activeCount = FILTER_IDS.filter(id => byId(id).value).length + (fSort !== 'date_desc' ? 1 : 0);
  const countEl = byId('filterActiveCount');
  countEl.textContent = String(activeCount);
  countEl.classList.toggle('hidden', !activeCount);
  byId('btnResetFilters').classList.toggle('hidden', !(query || activeCount));
  renderFilterPanel();

  const filtered = store.sessions.filter(s => {
    if (fYear && entryYear(s) !== fYear) return false;
    if (fWeapon && getWeaponLabel(s) !== fWeapon) return false;
    if (fDist && s.distance !== fDist) return false;
    if (fMode && s.scoringMode !== fMode) return false;
    if (fType && getSessionType(s) !== fType) return false;
    if (query) {
      const hay = [s.weaponName, s.weaponCaliber, s.distance, s.ammo, s.location, s.date, formatShortDate(s.date), getSessionTypeLabel(s), s.competitionName, s.competitionReport]
        .join(' ').toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  // Kartendaten und Kennzahlen nur bei Bedarf und je Eintrag höchstens einmal berechnen:
  // Bei Datum-Sortierung braucht nur derselbe Tag den Titel, angezeigt wird nur die erste Seite.
  const cards = new Map();
  const card = (s) => {
    if (!cards.has(s)) cards.set(s, summarizeEntry(cloneSessionToEditor(s), store.scoringProfiles));
    return cards.get(s);
  };
  const summaries = new Map();
  const summary = (s) => {
    if (!summaries.has(s)) summaries.set(s, getSessionSummary(s));
    return summaries.get(s);
  };
  const dateKey = (s) => ({ date: s.date, ceremony: getSessionType(s) === 'ceremony', get title() { return card(s).title; }, updatedAt: s.updatedAt });
  const byDate = (a, b, asc) => compareEntriesByDate(dateKey(a), dateKey(b), asc);
  const metric = { score_desc: 'totalScore', avg_desc: 'avgShot', hf_desc: 'hitFactor' }[fSort];
  filtered.sort((a, b) => {
    if (fSort === 'date_asc') return byDate(a, b, true);
    if (metric) return ((summary(b)[metric] || 0) - (summary(a)[metric] || 0)) || byDate(a, b, false);
    return byDate(a, b, false);
  });

  const total = store.sessions.length;
  const shown = filtered.slice(0, Math.max(LOGBOOK_PAGE_SIZE, store.logbookLimit || 0));
  const rest = filtered.length - shown.length;
  const count = filtered.length === total
    ? `${plural(total, 'Eintrag', 'Einträge')}`
    : `${filtered.length} von ${plural(total, 'Eintrag', 'Einträgen')}`;
  byId('logbookFilterSummary').textContent = rest ? `${count} · ${shown.length} angezeigt` : count;
  const moreBtn = byId('btnLogbookMore');
  moreBtn.classList.toggle('hidden', !rest);
  moreBtn.textContent = `Weitere ${Math.min(rest, LOGBOOK_PAGE_SIZE)} anzeigen (noch ${rest})`;

  const listEl = byId('logbookList');
  const emptyEl = byId('logbookEmptyState');
  listEl.innerHTML = '';

  if (filtered.length === 0) {
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');

  const frag = document.createDocumentFragment();
  shown.forEach(s => {
    const e = card(s);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'w-full text-left rounded-2xl bg-tactical-900 hover:bg-tactical-850 border border-white/10 hover:border-gold-500/40 px-3.5 py-3 transition active:scale-[0.99] touch-manipulation space-y-0.5';
    btn.setAttribute('aria-label', `${e.date} ${e.title} ansehen`);
    const line = (cls) => { const d = document.createElement('div'); d.className = `flex items-baseline justify-between gap-3 ${cls}`; btn.appendChild(d); return d; };
    const span = (parent, cls, text) => { const el = document.createElement('span'); el.className = cls; el.textContent = text; parent.appendChild(el); return el; };

    const l1 = line('');
    const head = span(l1, 'min-w-0 truncate text-xs font-semibold text-slate-400', `${e.date} · `);
    span(head, e.highlight ? 'text-gold-300 font-bold' : '', e.type);
    span(l1, 'shrink-0 font-condensed text-xl font-bold leading-none text-gold-400', e.primary);

    const l2 = line('');
    span(l2, 'min-w-0 truncate text-sm font-bold text-white', e.title);
    span(l2, 'shrink-0 text-xs font-semibold text-slate-400', e.secondary);

    if (e.subtitle) span(line(''), 'min-w-0 truncate text-xs text-slate-400', e.subtitle);

    btn.addEventListener('click', () => openEntryView(s.id, 'logbook'));
    frag.appendChild(btn);
  });
  listEl.appendChild(frag);
}

// Tagebuch: Suche, Filter, Sortierung, „Mehr anzeigen“
export function bindLogbookEvents() {
  // Tagebuch-Filter
  // Neue Suche/Filter/Sortierung: wieder ab der ersten Seite anzeigen
  ['filterSearch', ...FILTER_IDS, 'filterSort'].forEach(id => {
    const ev = id === 'filterSearch' ? 'input' : 'change';
    byId(id).addEventListener(ev, () => { resetLogbookPaging(); renderLogbookView(); });
  });
  byId('btnLogbookMore').addEventListener('click', showMoreLogbookEntries);
  byId('btnToggleFilters').addEventListener('click', toggleFilterPanel);
  byId('btnResetFilters').addEventListener('click', () => {
    ['filterSearch', ...FILTER_IDS].forEach(id => { byId(id).value = ''; });
    byId('filterSort').value = 'date_desc';
    resetLogbookPaging();
    renderLogbookView();
  });
  byId('btnEmptyNewSession').addEventListener('click', startNewSession);
}
