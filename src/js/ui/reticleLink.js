// KI-Absehen (Nutzer 2026-12-31, Teil 3): Absehen-Link („#absehen?…“, core/reticleLink.js) öffnet das Formular „Neues Absehen“
// vorausgefüllt, bei gleichem Namen erst „Vorhandenes ergänzen“ / „Als neues Absehen anlegen“. Aufbau wie ui/opticLink.js.
// Die KI liefert ihn meist mit dem Optik-Link in einer Antwort: „Antwort einfügen“ öffnet dann zuerst das Absehen und nach dem
// Speichern die Optik, die es so gleich auswählt.
import { builtInByName, findMatchingReticle, mergeReticleValues, parseReticleLink } from '../core/reticleLink.js';
import { RETICLE_NUMBERS } from '../core/ownReticles.js';
import { store } from '../store.js';
import { openConfirm, showToast } from './dialogs.js';
import { confirmLeaveRecord, openRecord } from './itemPage.js';
import { kiNote, withBallistics } from './kiLink.js';
import { openReticlePrefilled } from './master/reticles.js';

const FIELD_LABELS = {
  maker: 'Hersteller', unit: 'Einheit', drops: 'Fallpunkte', windRows: 'Windpunkte', ringShape: 'Form des Kreises', postLine: 'Feine Linie',
  source: 'Quelle', remark: 'Bemerkung', ...Object.fromEntries(Object.entries(RETICLE_NUMBERS).map(([key, [, , label]]) => [key, label]))
};
const labels = (keys) => keys.map(k => FIELD_LABELS[k]).join(', ');

function freeName(name) {
  const taken = new Set(store.customReticles.map(r => r.name.toLowerCase()));
  let n = 2;
  while (taken.has(`${name} (${n})`.toLowerCase())) n += 1;
  return `${name} (${n})`;
}

/**
 * Absehen-Link übernehmen. next: läuft, sobald das Absehen gespeichert ist oder nichts zu speichern war (Optik-Link derselben
 * Antwort); bei „Abbrechen“ nicht.
 */
export function openReticleLink(hash, { next = null } = {}) {
  const link = parseReticleLink(hash);
  if (!link.ok) return showToast(link.error, { ms: 5000 });
  const { values } = link;
  const note = kiNote(link);
  const done = () => { if (next) next(); };
  confirmLeaveRecord(() => withBallistics(() => {
    const builtIn = builtInByName(values.name);
    if (builtIn) {
      showToast(`„${builtIn.name}“ ist fest in der App. Ein eigenes Absehen ist dafür nicht nötig.`, { ms: 5000 });
      return done();
    }
    const existing = findMatchingReticle(store.customReticles, values.name);
    const openNew = (name) => openReticlePrefilled({ ...mergeReticleValues(null, { ...values, name }), note, afterSave: next });
    if (!existing) return openNew(values.name);
    const { rec, changed } = mergeReticleValues(existing, values);
    if (!changed.length) {
      showToast(`„${existing.name}“ ist bereits mit diesen Werten vorhanden.`, { ms: 5000 });
      openRecord('reticle', existing.id);
      return done();
    }
    openConfirm('Absehen bereits vorhanden', `„${existing.name}“ ist bereits angelegt. Die KI liefert neue oder abweichende Werte für: ${labels(changed)}. Danach ist es wieder ungeprüft.`,
      () => openReticlePrefilled({ id: existing.id, rec, changed, note, afterSave: next }),
      { okLabel: 'Vorhandenes ergänzen', danger: false, alt: { label: 'Als neues Absehen anlegen', run: () => openNew(freeName(values.name)) } });
  }));
}
