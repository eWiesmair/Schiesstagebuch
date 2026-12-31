// KI-Optikdaten (Nutzer 2026-12-31): Optik-Link („#optik?…“, core/opticLink.js) öffnet das Formular „Neue Optik“ vorausgefüllt,
// bei gleicher Optik erst die Rückfrage „Vorhandene ergänzen“ / „Als neue Optik anlegen“. Aufbau wie ui/ammoLink.js.
// Dazu die Seite unter Einstellungen → Funktionen: KI-Auftrag und „Antwort einfügen“ (nur mit der Funktion Ballistik).
import { extractReticleLink } from '../core/reticleLink.js';
import { buildOpticInstructions, extractOpticLink, findMatchingOptic, freeOpticName, mergeOpticValues, parseOpticLink } from '../core/opticLink.js';
import { store } from '../store.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { confirmLeaveRecord, openRecord } from './itemPage.js';
import { bindInstructionsCard } from './kiInstructions.js';
import { bindPastedLink, kiNote, withBallistics } from './kiLink.js';
import { openOpticPrefilled } from './master/optics.js';
import { openReticleLink } from './reticleLink.js';
import { openSettings } from './settingsLink.js';
import { getAppUrl } from './shotLink.js';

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

/**
 * „Antwort einfügen“: Optik- und Absehen-Link aus einer KI-Antwort. Mit beiden zuerst das Absehen, nach dem Speichern die
 * Optik (sie findet das Absehen dann über den Namen).
 */
const hasLink = (text) => (extractOpticLink(text) || extractReticleLink(text) ? text : '');

function openPastedAnswer(text) {
  const optic = extractOpticLink(text);
  const reticle = extractReticleLink(text);
  if (!reticle) return openOpticLink(optic);
  openReticleLink(reticle, { next: optic ? () => openOpticLink(optic) : null });
}

// Einstellungen → Funktionen → KI-Optikdaten; Stammdaten → Optiken bzw. Absehen → „Mit KI anlegen“
export function bindOpticLinkEvents() {
  bindInstructionsCard({ copy: 'btnCopyOpticInstructions', show: 'btnShowOpticInstructions', text: 'opticInstructionsText' },
    () => buildOpticInstructions(getAppUrl(), store.customReticles.map(r => r.name)));
  bindPastedLink({ input: 'inputOpticLink', button: 'btnOpenOpticLink', label: 'Optik- oder Absehen-Link', extract: hasLink, open: openPastedAnswer });
  byId('btnOpticKi').addEventListener('click', () => openSettings('feature-optic-ki'));
  byId('btnReticleKi').addEventListener('click', () => openSettings('feature-optic-ki'));
}
