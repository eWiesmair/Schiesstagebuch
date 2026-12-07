// Tagebuch-Ansicht: Filter, Sortierung, Eintragskarten.
import { escapeHtml, formatGermanDecimal, formatHitFactor, formatShortDate } from '../core/format.js';
import { formatPlacement, getCompetitionName } from '../core/competition.js';
import { cloneSessionToEditor } from '../core/model.js';
import { describeFormat, describeScoring, getSessionType, getSessionTypeLabel, isStandardFormat } from '../core/scoring.js';
import { getSessionSummary } from '../core/session.js';
import { store } from '../store.js';
import { exportSessionPngDirect, exportSessionReportDirect } from './export.js';
import { confirmDeleteSession, duplicateSessionAsTemplate, loadSessionIntoEditor } from './sessions.js';

export function populateFilterDropdowns() {
  const weapons = [...new Set(store.sessions.map(s => s.weaponName).filter(Boolean))].sort();
  const distances = [...new Set(store.sessions.map(s => s.distance).filter(Boolean))].sort((a, b) => {
    const na = parseFloat(a) || 9999, nb = parseFloat(b) || 9999;
    return na - nb;
  });

  ['filterWeapon', 'statsFilterWeapon'].forEach(elId => {
    const sel = document.getElementById(elId);
    const prev = sel.value;
    sel.innerHTML = '<option value="">Alle Waffen</option>';
    weapons.forEach(w => {
      const opt = document.createElement('option');
      opt.value = w; opt.textContent = w;
      sel.appendChild(opt);
    });
    sel.value = weapons.includes(prev) ? prev : '';
  });

  ['filterDistance', 'statsFilterDistance'].forEach(elId => {
    const sel = document.getElementById(elId);
    const prev = sel.value;
    sel.innerHTML = '<option value="">Alle Distanzen</option>';
    distances.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d; opt.textContent = d;
      sel.appendChild(opt);
    });
    sel.value = distances.includes(prev) ? prev : '';
  });
}

export function renderLogbookView() {
  populateFilterDropdowns();

  const query = (document.getElementById('filterSearch').value || '').trim().toLowerCase();
  const fWeapon = document.getElementById('filterWeapon').value;
  const fDist = document.getElementById('filterDistance').value;
  const fMode = document.getElementById('filterMode').value;
  const fType = document.getElementById('filterType').value;
  const fSort = document.getElementById('filterSort').value;

  const hasActiveFilter = Boolean(query || fWeapon || fDist || fMode || fType);
  document.getElementById('btnResetFilters').classList.toggle('hidden', !hasActiveFilter);

  let filtered = store.sessions.filter(s => {
    if (fWeapon && s.weaponName !== fWeapon) return false;
    if (fDist && s.distance !== fDist) return false;
    if (fMode && s.scoringMode !== fMode) return false;
    if (fType && getSessionType(s) !== fType) return false;
    if (query) {
      const hay = [s.weaponName, s.distance, s.ammo, s.location, s.position, s.notes, s.date, formatShortDate(s.date), getSessionTypeLabel(s), s.competitionName, s.competitionReport]
        .join(' ').toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const sa = getSessionSummary(a);
    const sb = getSessionSummary(b);
    if (fSort === 'date_asc') return (a.date || '').localeCompare(b.date || '');
    if (fSort === 'score_desc') return (sb.totalScore || 0) - (sa.totalScore || 0);
    if (fSort === 'avg_desc') return (sb.avgShot || 0) - (sa.avgShot || 0);
    if (fSort === 'hf_desc') return (sb.hitFactor || 0) - (sa.hitFactor || 0);
    const d = (b.date || '').localeCompare(a.date || '');
    return d !== 0 ? d : (b.updatedAt || '').localeCompare(a.updatedAt || '');
  });

  document.getElementById('logbookFilterSummary').textContent =
    `${filtered.length} von ${store.sessions.length} ${store.sessions.length === 1 ? 'Eintrag' : 'Einträgen'} angezeigt`;

  const listEl = document.getElementById('logbookList');
  const emptyEl = document.getElementById('logbookEmptyState');
  listEl.innerHTML = '';

  if (filtered.length === 0) {
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');

  filtered.forEach(s => {
    const st = getSessionSummary(s);
    const isCurrent = store.state.id === s.id;
    const ed = cloneSessionToEditor(s);
    const isIpsc = ed.scoringMode === 'ipsc';
    const isCompetition = getSessionType(ed) === 'competition';
    const competitionName = getCompetitionName(ed);
    const placementText = formatPlacement(ed);
    const { avgShot, avgSeries } = st;

    const card = document.createElement('div');
    card.className = [
      'rounded-2xl border p-3.5 sm:p-4 transition flex flex-col md:flex-row md:items-center justify-between gap-3',
      isCurrent
        ? 'bg-gold-500/[0.08] border-gold-400/50'
        : 'bg-tactical-900 border-white/10 hover:border-white/20'
    ].join(' ');

    const metaBits = [];
    if (s.ammo) metaBits.push(`<span class="text-slate-300">${escapeHtml(s.ammo)}</span>`);
    if (s.location) metaBits.push(`<span>${escapeHtml(s.location)}</span>`);
    if (s.position) metaBits.push(`<span>${escapeHtml(s.position)}</span>`);

    card.innerHTML = `
      <div class="flex items-start gap-3 min-w-0 flex-1 cursor-pointer log-open-trigger">
        <div class="px-2.5 py-2 rounded-xl bg-tactical-950 border border-white/10 text-center shrink-0 min-w-[74px]">
          <div class="text-xs font-bold text-gold-400">${formatShortDate(s.date).slice(0, 6)}</div>
          <div class="text-[11px] font-semibold text-slate-400">${(s.date || '').slice(0, 4)}</div>
        </div>

        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-sm sm:text-base font-bold text-white truncate">${escapeHtml(s.weaponName)}</span>
            <span class="px-2 py-0.5 rounded-md bg-tactical-800 border border-white/10 text-[11px] font-semibold text-gold-300">${escapeHtml(s.distance)}</span>
            ${isCompetition ? '<span class="px-2 py-0.5 rounded-md bg-gold-500 text-[10px] font-bold uppercase tracking-wide text-slate-950">Bewerb</span>' : ''}
                  <span class="px-2 py-0.5 rounded-md bg-white/5 text-[11px] font-medium text-slate-400">${escapeHtml(isStandardFormat(ed) ? (isIpsc ? describeScoring(ed) : 'Ringe') : `${describeFormat(ed)} • ${describeScoring(ed)}`)}</span>
            ${isCurrent ? '<span class="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-bold uppercase">Aktiv</span>' : ''}
          </div>

          ${isCompetition && (competitionName || placementText) ? `<div class="text-xs font-semibold text-gold-300">${escapeHtml([competitionName, placementText].filter(Boolean).join(' • '))}</div>` : ''}
          ${metaBits.length > 0 ? `<div class="text-xs text-slate-400 flex flex-wrap gap-x-2.5 gap-y-0.5">${metaBits.join(' • ')}</div>` : ''}
          ${s.notes ? `<p class="text-xs text-slate-400 line-clamp-1">${escapeHtml(s.notes)}</p>` : ''}
        </div>
      </div>

      <div class="flex flex-wrap sm:flex-nowrap items-center justify-between md:justify-end gap-3 pt-2 md:pt-0 border-t md:border-t-0 border-white/10 shrink-0">
        <div class="flex items-baseline gap-3">
          <div class="text-right">
            <div class="font-condensed text-2xl font-bold leading-none text-gold-400">
              ${st.totalScore}<span class="text-sm font-medium text-slate-500"> / ${st.maxTotal}</span>
            </div>
            <div class="text-[11px] text-slate-400 mt-0.5">
              ${isIpsc
                ? `HF ${formatHitFactor(st.hitFactor)}${st.penalties ? ` • Strafen −${st.penalties}` : ''}`
                : `Ø ${formatGermanDecimal(avgSeries)}/S • Ø ${formatGermanDecimal(avgShot)}/Sch.${st.xCount > 0 ? ` • ${st.xCount}×X` : ''}`}
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1.5">
          <button type="button" class="log-btn-open px-3 py-2 rounded-xl bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/35 text-xs font-bold text-gold-300 transition active:scale-95">Öffnen</button>
          <button type="button" title="Grafik direkt als PNG exportieren" class="log-btn-png p-2 rounded-xl bg-tactical-800 hover:bg-tactical-700 border border-white/10 text-slate-200 transition active:scale-95" aria-label="PNG exportieren">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
          ${isCompetition ? `<button type="button" title="Bewerbsbericht als Bild exportieren" class="log-btn-report p-2 rounded-xl bg-gold-500/10 hover:bg-gold-500/20 border border-gold-500/30 text-gold-300 transition active:scale-95" aria-label="Bewerbsbericht exportieren">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
            </svg>
          </button>` : ''}
          <button type="button" title="Als Vorlage für neues Training übernehmen" class="log-btn-dup p-2 rounded-xl bg-tactical-800 hover:bg-tactical-700 border border-white/10 text-slate-200 transition active:scale-95" aria-label="Als Vorlage nutzen">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
            </svg>
          </button>
          <button type="button" title="Löschen" class="log-btn-del p-2 rounded-xl bg-red-500/10 hover:bg-red-500/25 border border-red-500/25 text-red-300 transition active:scale-95" aria-label="Löschen">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
            </svg>
          </button>
        </div>
      </div>
    `;

    card.querySelector('.log-open-trigger').addEventListener('click', () => loadSessionIntoEditor(s.id));
    card.querySelector('.log-btn-open').addEventListener('click', () => loadSessionIntoEditor(s.id));
    card.querySelector('.log-btn-png').addEventListener('click', () => exportSessionPngDirect(s));
    const reportBtn = card.querySelector('.log-btn-report');
    if (reportBtn) reportBtn.addEventListener('click', () => exportSessionReportDirect(s));
    card.querySelector('.log-btn-dup').addEventListener('click', () => duplicateSessionAsTemplate(s.id));
    card.querySelector('.log-btn-del').addEventListener('click', () => confirmDeleteSession(s.id));

    listEl.appendChild(card);
  });
}
