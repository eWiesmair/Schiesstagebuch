// Ansichten im Browser-Verlauf ablegen, damit die Zurück-Taste (Android) zur vorherigen Ansicht führt
// statt die App zu schließen. Auf der Startseite liegt kein eigener Eintrag mehr dahinter → Zurück verlässt die App –
// außer dort ist ein Fenster offen: dann liegt ein vorübergehender Eintrag dahinter (Schutz, guardModal), und Zurück
// schließt erst das Fenster (Nutzer C1 A / C2 A, 2026-12-19).
import { planNavigation } from '../core/navStack.js';
import { isDeviceLink } from '../core/deviceLink.js';
import { isCardLink } from '../core/cards.js';
import { isShotLink } from '../core/shotLink.js';
import { isOpticLink } from '../core/opticLink.js';
import { isReticleLink } from '../core/reticleLink.js';
import { isWatchLink } from '../core/watchLink.js';
import { isAmmoLink } from '../core/ammoLink.js';

const LOAD_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
let stack = [];
let ignorePops = 0; // eigene history.go()-Sprünge, deren popstate nur den Stapel abgleicht
let settled = []; // warten, bis diese Sprünge angekommen sind (whenHistorySettled)
let guard = false; // vorübergehender Eintrag über der Startseite, solange dort ein Fenster offen ist
let onGuardBack = () => {};

const entryState = () => ({ stbNav: stack.slice(), stbLoad: LOAD_ID });

export function initNavHistory(view) {
  stack = [view];
  try { history.replaceState(entryState(), ''); } catch { /* Verlauf nicht verfügbar */ }
}

// Von switchView aufgerufen (nicht beim Wechsel über die Zurück-Taste selbst)
export function recordView(view) {
  if (!stack.length) return; // vor dem Start
  // Eigener Sprung unterwegs (z. B. Schutz-Eintrag wird entfernt): erst danach eintragen, sonst landet er falsch
  if (ignorePops > 0) { whenHistorySettled(() => recordView(view)); return; }
  const plan = planNavigation(stack, view);
  try {
    if (plan.type === 'push') {
      stack = [...stack, view];
      // Schutz-Eintrag liegt oben: wird zum Eintrag der neuen Ansicht
      if (guard) { guard = false; history.replaceState(entryState(), ''); } else history.pushState(entryState(), '');
    } else if (plan.type === 'back') {
      stack = stack.slice(0, stack.length - plan.steps);
      ignorePops++;
      history.go(-plan.steps);
    }
  } catch { /* Verlauf nicht verfügbar */ }
}

function flushSettled() {
  if (ignorePops > 0) return;
  const fns = settled;
  settled = [];
  fns.forEach(fn => fn());
}

// fn ausführen, sobald eigene Verlaufssprünge (z. B. undo() unten) angekommen sind – sofort, wenn keiner aussteht.
// Sicherheitsnetz: spätestens nach 400 ms (falls ein Sprung kein popstate auslöst).
export function whenHistorySettled(fn) {
  let done = false;
  const once = () => { if (!done) { done = true; fn(); } };
  settled.push(once);
  flushSettled();
  setTimeout(() => { settled = settled.filter(f => f !== once); once(); }, 400);
}

/**
 * Link bei offener App angetippt (nur der Teil nach „#“ neu): Der Browser hat dafür einen eigenen Verlaufseintrag ohne
 * Ansicht angelegt. Zurück auf den Eintrag der offenen Ansicht, danach fn() – sonst stimmen Verlauf und Stapel nicht
 * mehr überein und „Home“ landet nach mehreren Links wieder im Editor.
 */
export function leaveLinkEntry(fn) {
  if (!stack.length || (history.state && history.state.stbLoad === LOAD_ID)) { fn(); return; }
  ignorePops++;
  try { history.back(); } catch { ignorePops--; }
  whenHistorySettled(fn);
}

/**
 * Fenster auf der Startseite geöffnet: vorübergehenden Eintrag anlegen, damit die Zurück-Taste nicht die App verlässt,
 * sondern das Fenster schließt (onGuardBack in bindNavHistory). In anderen Ansichten liegt schon ein Eintrag dahinter.
 */
export function guardModal() {
  if (guard || stack.length !== 1 || ignorePops > 0) return;
  try {
    history.pushState({ ...entryState(), stbGuard: true }, '');
    guard = true;
  } catch { /* Verlauf nicht verfügbar */ }
}

// Letztes Fenster anders geschlossen (✕, Knopf, Escape): Schutz-Eintrag wieder entfernen
export function releaseModalGuard() {
  if (!guard) return;
  guard = false;
  ignorePops++;
  try { history.back(); } catch { ignorePops--; }
}

// handler(fromView, toView, undo) übernimmt Zurück/Vor; undo() stellt den eben verlassenen Eintrag wieder her
// (z. B. wenn Zurück nur einen Dialog geschlossen hat).
// guardBack(): Zurück-Taste hat den Schutz-Eintrag verlassen (Fenster auf der Startseite schließen).
export function bindNavHistory(handler, { guardBack } = {}) {
  if (guardBack) onGuardBack = guardBack;
  window.addEventListener('popstate', (e) => {
    // Treffer-Link bei offener App (nur „#treffer?…“ neu): übernimmt main.js über „hashchange“
    if ([isShotLink, isDeviceLink, isCardLink, isWatchLink, isAmmoLink, isOpticLink, isReticleLink].some(is => is(location.hash))) return;
    const state = e.state;
    if (!state || state.stbLoad !== LOAD_ID || !Array.isArray(state.stbNav) || !state.stbNav.length) {
      // Eintrag aus einer früheren Sitzung (vor dem Neuladen): überspringen
      if (ignorePops > 0) ignorePops--;
      history.back();
      return;
    }
    const before = stack;
    stack = state.stbNav.slice();
    if (ignorePops > 0) { ignorePops--; flushSettled(); return; }
    if (guard && !state.stbGuard) { guard = false; onGuardBack(); return; }
    const undo = () => {
      stack = before;
      ignorePops++;
      history.go(before.length - state.stbNav.length);
    };
    handler(before[before.length - 1], stack[stack.length - 1], undo);
  });
}

// Verlaufseintrag unter der aktuellen Ansicht (z. B. Liste unter der Datensatz-Seite); null = keiner
export function previousView() {
  return stack.length > 1 ? stack[stack.length - 2] : null;
}
