// Einstellungen → Startseite: Zahl der Zeilen je Block (Aus, 1, 3, 5).
import { HOME_COUNTS, sanitizeHomeOptions } from '../core/homeOptions.js';
import { store } from '../store.js';
import { byId, setChipOn } from './dom.js';
import { persist } from './persist.js';

const groups = () => byId('settingsHomeBody').querySelectorAll('[data-home-option]');

export function renderHomeOptions() {
  groups().forEach(group => {
    group.querySelectorAll('button').forEach(btn => setChipOn(btn, Number(btn.dataset.count) === store.homeOptions[group.dataset.homeOption]));
  });
}

async function setHomeOption(key, count) {
  store.homeOptions = sanitizeHomeOptions({ ...store.homeOptions, [key]: count });
  await persist('homeOptions', store.homeOptions);
  renderHomeOptions(); // gewählt erst, wenn gespeichert
}

export function bindHomeOptions() {
  groups().forEach(group => {
    HOME_COUNTS.forEach(count => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.count = count;
      btn.className = 'chip text-xs sm:text-sm';
      btn.textContent = count || 'Aus';
      btn.addEventListener('click', () => setHomeOption(group.dataset.homeOption, count));
      group.appendChild(btn);
    });
  });
}
