// Stammdaten: Übersicht (Hub) in Gruppen und je Liste eine Seite, wie die Einstellungen (Nutzer 2026-12-31, E1 A / E2 B / E3 A).
// Im Verlauf (Zurück-Taste) steht eine Liste als „master:<Seite>“, die Übersicht als „master“.
import { store } from '../store.js';
import { byId } from './dom.js';
import { previousView } from './navHistory.js';
import { switchView } from './router.js';

// Seite → Bereich der Ansicht (section), Titel; when: nur mit eingeschalteter Funktion.
// Zeile der Übersicht: #masterRow-<Seite>, „+ Neu“ im Kopf: [data-master-action="<Seite>"] (views/master.html)
const ballistics = () => store.ballisticsEnabled;
const MASTER_PAGES = {
  weapons: { section: 'masterWeapons', title: 'Waffen' },
  ammo: { section: 'masterAmmo', title: 'Munition' },
  optics: { section: 'masterOptics', title: 'Optiken', when: ballistics },
  reticles: { section: 'masterReticles', title: 'Absehen', when: ballistics },
  combos: { section: 'masterCombos', title: 'Kombinationen', when: ballistics },
  targets: { section: 'masterTargets', title: 'Scheiben' },
  laser: { section: 'masterLaser', title: 'Laser-Scheiben', when: () => store.laserEnabled },
  profiles: { section: 'masterProfiles', title: 'Wertungsmodi' },
  cards: { section: 'masterCards', title: 'Scheibenkarten' },
  codes: { section: 'masterCodes', title: 'Kürzel' },
  ranges: { section: 'masterRanges', title: 'Schießstände' },
  clubs: { section: 'masterClubs', title: 'Vereine' },
  shooter: { section: 'masterShooter', title: 'Schütze' }
};

const isAvailable = (def) => !def.when || def.when();

/** Gültige Seite oder null = Übersicht (unbekannt oder Funktion ausgeschaltet) */
export const masterPage = (name) => (Object.hasOwn(MASTER_PAGES, name) && isAvailable(MASTER_PAGES[name]) ? name : null);

/** Zeilen der Übersicht: Listen ausgeschalteter Funktionen fehlen */
export function renderMasterRows() {
  Object.entries(MASTER_PAGES).forEach(([key, def]) => byId(`masterRow-${key}`).classList.toggle('hidden', !isAvailable(def)));
}

/** Seite zeigen (null = Übersicht) */
export function applyMasterPage(page) {
  store.masterPage = page || null;
  const current = page ? MASTER_PAGES[page] : null;
  byId('masterHub').classList.toggle('hidden', Boolean(current));
  byId('masterPageHeader').classList.toggle('hidden', !current);
  byId('masterPages').classList.toggle('hidden', !current);
  byId('masterPageTitle').textContent = current ? current.title : '';
  Object.values(MASTER_PAGES).forEach(def => byId(def.section).classList.toggle('hidden', def !== current));
  document.querySelectorAll('[data-master-action]').forEach(el => el.classList.toggle('hidden', el.dataset.masterAction !== page));
}

export function bindMasterNav() {
  document.querySelectorAll('[data-master-page]').forEach(el => el.addEventListener('click', () => switchView(`master:${el.dataset.masterPage}`)));
  // Zurück dorthin, woher man kam (Übersicht; nach einem Sprung aus dem Eintrag der Eintrag)
  byId('btnMasterBack').addEventListener('click', () => switchView(previousView() || 'master'));
}
