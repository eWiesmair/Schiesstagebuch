// „Weiteres Gerät verbinden“: Link/QR-Code mit der Firebase-Konfiguration erzeugen (Gerät mit eingerichtetem Projekt)
// und beim Öffnen des Links auf dem anderen Gerät übernehmen (nach Rückfrage). Anmeldung und Sync-Passwort folgen dort
// wie gewohnt. Siehe docs/Firebase-Einrichtung.md.
import { buildDeviceLink, isDeviceLink, parseDeviceLink } from '../core/deviceLink.js';
import { qrSvg } from '../core/qrCode.js';
import { copyText } from './about.js';
import { adoptCloudConfigFromLink, CLOUD_DEMO_LOCKED, getCloudContext } from './cloud.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { hideModal, showModal } from './modal.js';
import { switchView } from './router.js';
import { store } from '../store.js';


export function closeDeviceLinkModal() {
  hideModal('deviceLinkModal');
  byId('deviceLinkQr').innerHTML = '';
  byId('deviceLinkText').value = '';
}

function openDeviceLinkModal() {
  const { config } = getCloudContext();
  if (!config) return;
  const error = byId('deviceLinkError');
  error.classList.add('hidden');
  let link = '';
  try {
    link = buildDeviceLink(`${location.origin}${location.pathname}`, config);
    byId('deviceLinkQr').innerHTML = qrSvg(link).svg;
  } catch (err) {
    byId('deviceLinkQr').innerHTML = '';
    error.textContent = `QR-Code nicht möglich (${err && err.message ? err.message : 'Fehler'}). Bitte den Link verwenden.`;
    error.classList.remove('hidden');
  }
  byId('deviceLinkText').value = link;
  byId('btnDeviceLinkShare').classList.toggle('hidden', typeof navigator.share !== 'function');
  showModal('deviceLinkModal', { dismiss: closeDeviceLinkModal });
}

// Geräte-Link (#stb1.…) aus der Adresse nehmen, damit er beim Neuladen nicht erneut greift (wie beim Treffer-Link)
export function takeDeviceLinkFromAddress() {
  if (!isDeviceLink(location.hash)) return null;
  const hash = location.hash;
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch { /* Verlauf nicht verfügbar */ }
  return hash;
}

function showCloudSettings() {
  switchView('backup:cloud', { openSection: 'backupCloud' });
}

// Geräte-Link übernehmen: immer erst nachfragen (der Link bestimmt, mit welchem Projekt sich die App verbindet)
export function acceptDeviceLink(hash) {
  const { config, error } = parseDeviceLink(hash);
  if (!config) {
    showToast(error);
    return;
  }
  if (location.protocol === 'file:') {
    showToast('Der Cloud-Abgleich braucht die Webseite (nicht die lokale Datei). Bitte den Link dort öffnen.');
    return;
  }
  if (store.demoActive) {
    showToast(CLOUD_DEMO_LOCKED);
    return;
  }
  const current = getCloudContext().config;
  if (current && current.projectId === config.projectId) {
    showToast(`Dieses Gerät ist schon mit dem Projekt „${config.projectId}“ verbunden.`);
    showCloudSettings();
    return;
  }
  const replaces = current
    ? ` Die bisherige Verbindung („${current.projectId}“) wird ersetzt; Anmeldung und Schlüssel dieses Geräts dafür werden entfernt (Daten auf diesem Gerät und in der Cloud bleiben).`
    : '';
  openConfirm(
    'Mit Cloud-Projekt verbinden?',
    `Projekt „${config.projectId}“ für den Cloud-Abgleich übernehmen? Nur bestätigen, wenn du den Link selbst von deinem anderen Gerät erzeugt hast.${replaces} Danach: Anmelden und Sync-Passwort eingeben.`,
    async () => {
      showCloudSettings();
      await adoptCloudConfigFromLink(config);
    },
    { okLabel: 'Verbinden' }
  );
}

async function shareLink() {
  const url = byId('deviceLinkText').value;
  if (!url || typeof navigator.share !== 'function') return;
  try {
    await navigator.share({ title: 'Schießtagebuch: Cloud verbinden', url });
  } catch { /* abgebrochen */ }
}

export function bindDeviceLinkEvents() {
  byId('btnCloudDeviceLink').addEventListener('click', openDeviceLinkModal);
  byId('btnDeviceLinkClose').addEventListener('click', closeDeviceLinkModal);
  byId('btnDeviceLinkCopy').addEventListener('click', async () => {
    const ok = await copyText(byId('deviceLinkText').value);
    showToast(ok ? 'Link kopiert' : 'Kopieren nicht möglich – bitte markieren und kopieren.');
  });
  byId('btnDeviceLinkShare').addEventListener('click', shareLink);
}
