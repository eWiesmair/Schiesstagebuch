// KI-Munitionsdaten (Nutzer 2026-12-29, E1–E7 A): Munitions-Link („#munition?…“, core/ammoLink.js) öffnet das Formular
// „Neue Munition“ vorausgefüllt, bei gleicher Bezeichnung erst die Rückfrage „Vorhandene ergänzen“ / „Als neue anlegen“.
// Dazu die Seite unter Einstellungen → Funktionen: KI-Auftrag und „Antwort einfügen“.
import { adoptSpelling, buildAmmoInstructions, extractAmmoLink, findMatchingAmmo, knownSpellings, mergeAmmoValues, parseAmmoLink } from '../core/ammoLink.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { confirmLeaveRecord, openRecord } from './itemPage.js';
import { bindInstructionsCard } from './kiInstructions.js';
import { openAmmoPrefilled } from './master/ammo.js';
import { hideModal, showModal } from './modal.js';
import { openSettings } from './settingsLink.js';
import { getAppUrl } from './shotLink.js';

// Bezeichnungen der Felder für die Rückfrage
const FIELD_LABELS = {
  manufacturer: 'Hersteller', product: 'Produktlinie', caliber: 'Kaliber', bulletType: 'Geschosstyp', bulletWeight: 'Gewicht',
  velocityClass: 'Geschwindigkeit', velocity: 'V0', velocityUnit: 'V0', packSize: 'Stück / Packung', articleNo: 'Artikel-Nr.', lotNo: 'Los-Nr.',
  remark: 'Bemerkung', 'ballistics.dragModel': 'Luftwiderstand', 'ballistics.bc': 'BC', 'ballistics.bulletLengthMm': 'Geschosslänge',
  'ballistics.bulletDiameterMm': 'Durchmesser', 'ballistics.testBarrelMm': 'Testlauf', 'ballistics.tempCoef': 'Temperatureinfluss'
};

const spellings = () => knownSpellings({ ammo: store.customAmmo, weapons: store.customWeapons });

function kiNote(link) {
  const from = link.source ? ` (Quelle: ${link.source})` : '';
  const dropped = link.dropped.length ? ` Nicht übernommen, weil ungültig: ${link.dropped.join(', ')}.` : '';
  return `Von der KI vorgeschlagen${from}. Bitte prüfe die markierten Werte und speichere.${dropped}`;
}

const closeMatchModal = () => hideModal('ammoMatchModal');

// Gleiche Bezeichnung: ergänzen, neu anlegen oder abbrechen
function askExisting(existing, values, note) {
  const { rec, changed } = mergeAmmoValues(existing, values);
  if (!changed.length) {
    showToast(`„${existing.name}“ ist bereits mit diesen Werten vorhanden.`, { ms: 5000 });
    openRecord('ammo', existing.id);
    return;
  }
  const labels = [...new Set(changed.map(k => FIELD_LABELS[k]))];
  byId('ammoMatchMessage').textContent = `„${existing.name}“ ist bereits angelegt. Die KI liefert neue oder abweichende Werte für: ${labels.join(', ')}.`;
  byId('btnAmmoMatchUpdate').onclick = () => { closeMatchModal(); openAmmoPrefilled({ id: existing.id, rec, changed, note }); };
  byId('btnAmmoMatchNew').onclick = () => { closeMatchModal(); openAmmoPrefilled({ ...mergeAmmoValues(null, values), note }); };
  showModal('ammoMatchModal', { dismiss: closeMatchModal });
}

/** Munitions-Link übernehmen: Formular vorausgefüllt öffnen (ein offenes Formular mit Änderungen erst nach Rückfrage verlassen) */
export function openAmmoLink(hash) {
  const link = parseAmmoLink(hash);
  if (!link.ok) return showToast(link.error, { ms: 5000 });
  const values = adoptSpelling(link.values, spellings());
  const note = kiNote(link);
  confirmLeaveRecord(() => {
    const existing = findMatchingAmmo(store.customAmmo, values);
    if (existing) askExisting(existing, values, note);
    else openAmmoPrefilled({ ...mergeAmmoValues(null, values), note });
  });
}

// Einstellungen → Funktionen → KI-Munitionsdaten; Stammdaten → Munition → „Mit KI anlegen“ (E7 A)
export function bindAmmoLinkEvents() {
  bindInstructionsCard({ copy: 'btnCopyAmmoInstructions', show: 'btnShowAmmoInstructions', text: 'ammoInstructionsText' },
    () => buildAmmoInstructions(getAppUrl(), spellings()));
  const input = byId('inputAmmoLink');
  const openPasted = () => {
    const hash = extractAmmoLink(input.value);
    if (!hash) return showToast('Kein Munitions-Link gefunden. Kopiere die vollständige Antwort der KI und füge sie erneut ein.');
    input.value = '';
    openAmmoLink(hash);
  };
  byId('btnOpenAmmoLink').addEventListener('click', openPasted);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); openPasted(); } });
  byId('btnAmmoKi').addEventListener('click', () => openSettings('feature-ammo-ki'));
  byId('btnAmmoMatchClose').addEventListener('click', closeMatchModal);
  byId('btnAmmoMatchCancel').addEventListener('click', closeMatchModal);
}
