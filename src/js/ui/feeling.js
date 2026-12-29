// Karte „Wie hast du dich gefühlt?“ im Editor: bei Einträgen mit Treffern unter dem Tastenfeld (Reiter „Treffer“; IPSC: unter der Liste der Stages), sonst am Ende des Setups.
import { FEELINGS, getFeeling } from '../core/feeling.js';
import { getSessionTypeConfig } from '../core/sessionType.js';
import { store } from '../store.js';
import { getActiveStage } from './activeStage.js';
import { byId, setChipOn } from './dom.js';
import { markDirty } from './draft.js';
import { feelingFace } from './feelingFace.js';

export function renderFeelingCard() {
  const cfg = getSessionTypeConfig(store.state);
  byId('feelingCard').classList.toggle('hidden', !cfg.feeling || (cfg.shooting && (store.activeTab !== 'hits' || getActiveStage() !== null)));
  const current = getFeeling(store.state);
  byId('feelingButtons').querySelectorAll('button').forEach(b => setChipOn(b, Number(b.dataset.feeling) === current));
}

export function bindFeelingEvents() {
  const wrap = byId('feelingButtons');
  wrap.innerHTML = FEELINGS.map(({ value, label }) => `
    <button type="button" data-feeling="${value}" class="chip min-w-0 flex flex-col items-center gap-1 px-0.5 pt-2 pb-1.5 text-[11px] leading-tight">
      ${feelingFace(value, 32)}<span class="flex min-h-[28px] items-center text-center">${label}</span>
    </button>`).join('');
  wrap.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-feeling]');
    if (!btn) return;
    const value = Number(btn.dataset.feeling);
    if (getFeeling(store.state) === value) delete store.state.feeling; // nochmal tippen: keine Angabe
    else store.state.feeling = value;
    markDirty();
    renderFeelingCard();
  });
}
