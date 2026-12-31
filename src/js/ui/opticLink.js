// KI-Optikdaten (Nutzer 2026-12-31): Optik-Link („#optik?…“, core/opticLink.js) öffnet das Formular „Neue Optik“ vorausgefüllt,
// bei gleicher Optik erst die Rückfrage „Vorhandene ergänzen“ / „Als neue Optik anlegen“. Aufbau wie ui/ammoLink.js.
// Dazu die Seite unter Einstellungen → Funktionen: KI-Auftrag und „Antwort einfügen“ (nur mit der Funktion Ballistik).
import { buildOpticInstructions, extractOpticLink, findMatchingOptic, freeOpticName, mergeOpticValues, parseOpticLink } from '../core/opticLink.js';
import { store } from '../store.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { confirmLeaveRecord, openRecord } from './itemPage.js';
import { bindInstructionsCard } from './kiInstructions.js';
import { bindPastedLink, kiNote } from './kiLink.js';
import { openOpticPrefilled } from './master/optics.js';
import { openSettings } from './settingsLink.js';
import { getAppUrl } from './shotLink.js';
import { enableFeature } from './storage.js';

// Bezeichnungen der Felder für Rückfrage und Hinweis
const FIELD_LABELS = {
  focalPlane: 'Bildebene', calibrationMag: 'Kalibriert bei', magMin: 'Vergrößerung', magMax: 'Vergrößerung', unit: 'Einheit', clickValue: 'Klickwert',
  travelElevation: 'Verstellweg Höhe', travelWindage: 'Verstellweg Seite', travelAboveZero: 'Verstellweg über Null', turretCaps: 'Schutzkappen',
  zeroStop: 'Zero-Stop', reticle: 'Absehen', remark: 'Bemerkung'
};
const labels = (keys) => [...new Set(keys.map(k => FIELD_LABELS[k]))].join(', ');

// Bildebene und Einheit haben im Formular immer eine Vorgabe: Fehlen sie im Link, muss der Nutzer sie prüfen
function openNew(values, note) {
  const { rec, changed, missing } = mergeOpticValues(null, { ...values, name: freeOpticName(store.customOptics, values.name) }, store.customReticles);
  openOpticPrefilled({ rec, changed, note: missing.length ? `${note} Nicht angegeben, bitte selbst wählen: ${labels(missing)}.` : note });
}

function askExisting(existing, values, note) {
  const { rec, changed } = mergeOpticValues(existing, values, store.customReticles);
  if (!changed.length) {
    showToast(`„${existing.name}“ ist bereits mit diesen Werten vorhanden.`, { ms: 5000 });
    openRecord('optic', existing.id);
    return;
  }
  openConfirm('Optik bereits vorhanden', `„${existing.name}“ ist bereits angelegt. Die KI liefert neue oder abweichende Werte für: ${labels(changed)}.`,
    () => openOpticPrefilled({ id: existing.id, rec, changed, note }),
    { okLabel: 'Vorhandene ergänzen', danger: false, alt: { label: 'Als neue Optik anlegen', run: () => openNew(values, note) } });
}

// Optiken gibt es nur mit der Funktion Ballistik: ausgeschaltet erst fragen, sonst wäre die Optik nach dem Speichern nicht zu sehen
function withBallistics(next) {
  if (store.ballisticsEnabled) return next();
  openConfirm('Ballistik einschalten?', 'Optiken gehören zur Funktion Ballistik, die ausgeschaltet ist. Zum Anlegen der Optik wird sie eingeschaltet.',
    async () => { await enableFeature('ballisticsEnabled'); next(); }, { okLabel: 'Einschalten', danger: false });
}

/** Optik-Link übernehmen: Formular vorausgefüllt öffnen (ein offenes Formular mit Änderungen erst nach Rückfrage verlassen) */
export function openOpticLink(hash) {
  const link = parseOpticLink(hash);
  if (!link.ok) return showToast(link.error, { ms: 5000 });
  const { values } = link;
  const note = kiNote(link);
  confirmLeaveRecord(() => withBallistics(() => {
    const existing = findMatchingOptic(store.customOptics, values.name);
    if (existing) askExisting(existing, values, note);
    else openNew(values, note);
  }));
}

// Einstellungen → Funktionen → KI-Optikdaten; Stammdaten → Optiken → „Mit KI anlegen“
export function bindOpticLinkEvents() {
  bindInstructionsCard({ copy: 'btnCopyOpticInstructions', show: 'btnShowOpticInstructions', text: 'opticInstructionsText' },
    () => buildOpticInstructions(getAppUrl()));
  bindPastedLink({ input: 'inputOpticLink', button: 'btnOpenOpticLink', label: 'Optik-Link', extract: extractOpticLink, open: openOpticLink });
  byId('btnOpticKi').addEventListener('click', () => openSettings('feature-optic-ki'));
}
