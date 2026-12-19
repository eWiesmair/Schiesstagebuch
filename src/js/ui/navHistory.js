// Ansichten im Browser-Verlauf ablegen, damit die Zurück-Taste (Android) zur vorherigen Ansicht führt
// statt die App zu schließen. Auf der Startseite liegt kein eigener Eintrag mehr dahinter → Zurück verlässt die App.
import { planNavigation } from '../core/navStack.js';
import { isDeviceLink } from '../core/deviceLink.js';
import { isShotLink } from '../core/shotLink.js';

const LOAD_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
let stack = [];
let ignorePops = 0; // eigene history.go()-Sprünge, deren popstate nur den Stapel abgleicht
let settled = []; // warten, bis diese Sprünge angekommen sind (whenHistorySettled)

const entryState = () => ({ stbNav: stack.slice(), stbLoad: LOAD_ID });

export function initNavHistory(view) {
  stack = [view];
  try { history.replaceState(entryState(), ''); } catch { /* Verlauf nicht verfügbar */ }
}

// Von switchView aufgerufen (nicht beim Wechsel über die Zurück-Taste selbst)
export function recordView(view) {
  if (!stack.length) return; // vor dem Start
  const plan = planNavigation(stack, view);
  try {
    if (plan.type === 'push') {
      stack = [...stack, view];
      history.pushState(entryState(), '');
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

// handler(fromView, toView, undo) übernimmt Zurück/Vor; undo() stellt den eben verlassenen Eintrag wieder her
// (z. B. wenn Zurück nur einen Dialog geschlossen hat).
export function bindNavHistory(handler) {
  window.addEventListener('popstate', (e) => {
    // Treffer-Link bei offener App (nur „#treffer?…“ neu): übernimmt main.js über „hashchange“
    if (isShotLink(location.hash) || isDeviceLink(location.hash)) return;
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
    const undo = () => {
      stack = before;
      ignorePops++;
      history.go(before.length - state.stbNav.length);
    };
    handler(before[before.length - 1], stack[stack.length - 1], undo);
  });
}
