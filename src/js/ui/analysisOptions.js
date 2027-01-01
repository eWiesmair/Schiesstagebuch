// Einstellungen → Analyse: wie Einträge mit Innenzone als X bzw. als eigene Zahl zusammen zählen (core/analysisOptions.js).
import { sanitizeAnalysisOptions } from '../core/analysisOptions.js';
import { store } from '../store.js';
import { byId } from './dom.js';
import { persist } from './persist.js';

const options = () => byId('settingsAnalysisBody').querySelectorAll('[data-inner-zone]');

export function renderAnalysisOptions() {
  options().forEach(btn => {
    const on = btn.dataset.innerZone === store.analysisOptions.innerZone;
    btn.setAttribute('aria-checked', String(on));
    const [ring] = btn.children;
    ring.classList.toggle('border-gold-400', on);
    ring.classList.toggle('border-slate-500', !on);
    ring.firstElementChild.classList.toggle('hidden', !on);
  });
}

async function setInnerZone(innerZone) {
  store.analysisOptions = sanitizeAnalysisOptions({ ...store.analysisOptions, innerZone });
  await persist('analysisOptions', store.analysisOptions);
  renderAnalysisOptions(); // gewählt erst, wenn gespeichert
}

export function bindAnalysisOptions() {
  options().forEach(btn => btn.addEventListener('click', () => setInnerZone(btn.dataset.innerZone)));
}
