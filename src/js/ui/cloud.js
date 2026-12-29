// Cloud (eigenes Firebase-Projekt): Einrichtung unter Einstellungen → Verbindungen → Cloud, Seite „Cloud-Abgleich“ unter Daten & Sicherung.
// Schritte: Konfiguration → Anmelden → Sicherheitsregeln → Sync-Passwort → eingerichtet (dann Abgleich, ui/cloudSync.js).
// Siehe docs/Firebase-Sync-Konzept.md und docs/Firebase-Einrichtung.md.
import { buildRules } from '../core/cloudRules.js';
import {
  CLOUD_CONFIG_META_KEY, CLOUD_KEY_META_KEY, classifyProbeError, describeCloudError, describeCloudStep,
  describeRulesStatus, getCloudStep, isKnownCloudError
} from '../core/cloudSetup.js';
import { DEMO_META_KEY } from '../core/constants.js';
import { CryptoError, changePassphrase, createKeyring, unlockKeyring, validatePassphrase } from '../core/crypto.js';
import { dbDeleteMeta, dbGetMeta, dbSetMeta } from '../core/db.js';
import { parseFirebaseConfig, sanitizeFirebaseConfig } from '../core/firebaseConfig.js';
import { formatWhen } from '../core/format.js';
import {
  cloudSignIn, cloudSignOut, connectCloud, createKeyringIfMissing, disconnectCloud, getCloudUser, probeRules, readKeyring, replaceKeyring
} from '../cloud/firebase.js';
import { copyText } from './about.js';
import {
  bindCloudSyncEvents, initCloudSync, lastSyncedAt, renderCloudSyncPanel, requestAutoSync, resetCloudCompare
} from './cloudSync.js';
import { bindDbViewEvents, renderDbSections } from './dbView.js';
import { setSectionSummary } from './collapsible.js';
import { renderConnectionSummaries } from './connections.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId, setButtonText } from './dom.js';
import { renderHeaderHints } from './headerHints.js';
import { switchView } from './router.js';
import { store } from '../store.js';

const SECTION = 'backupCloud'; // Seite „Cloud-Abgleich“ und ihre Zeile unter „Daten & Sicherung“
const STEP_PANELS = { config: 'cloudStepConfig', login: 'cloudStepLogin', rules: 'cloudStepRules', create: 'cloudStepCreate', unlock: 'cloudStepUnlock' };

const cloud = {
  config: null,     // Konfiguration des eigenen Projekts
  user: null,       // { uid, email } angemeldeter Benutzer
  localKey: null,   // { projectId, uid, email, key, rulesOkAt } entsperrter Datenschlüssel dieses Geräts
  rules: 'unknown', // Ergebnis der Regelprüfung
  keyring: false,   // Schlüsselbund in der Cloud vorhanden?
  busy: false,
  error: '',
  connecting: null  // laufende Verbindung (Promise)
};

const isFileProtocol = () => location.protocol === 'file:';

function currentCloudStep() {
  return getCloudStep({ fileProtocol: isFileProtocol(), ...cloud });
}

// Für den Abgleich: aktueller Schritt, Projekt, Benutzer und entsperrter Schlüssel
export function getCloudContext() {
  return { step: currentCloudStep(), config: cloud.config, user: cloud.user, localKey: cloud.localKey };
}

// Auf eine laufende Verbindung warten (z. B. direkt nach dem Start)
export async function waitForCloud() {
  if (cloud.connecting) await cloud.connecting;
  if (cloud.config && !isFileProtocol()) await connectCloud(cloud.config);
}

// Beim Start: gespeicherte Einrichtung laden und im Hintergrund verbinden (blockiert den Start nicht)
export async function initCloud() {
  cloud.config = sanitizeFirebaseConfig(await dbGetMeta(CLOUD_CONFIG_META_KEY, null)).config;
  cloud.localKey = await dbGetMeta(CLOUD_KEY_META_KEY, null);
  store.cloudActive = Boolean(cloud.config && cloud.localKey);
  await initCloudSync();
  renderCloudSection();
  if (cloud.config && !isFileProtocol()) {
    connect()
      .then(() => requestAutoSync('start'))
      .catch(err => console.warn('Cloud-Verbindung fehlgeschlagen:', err));
  }
}

async function connect() {
  if (!cloud.connecting) {
    cloud.connecting = (async () => {
      await connectCloud(cloud.config);
      cloud.user = getCloudUser();
      // Gerät war mit einem anderen Benutzer/Projekt eingerichtet → Schlüssel verwerfen
      if (cloud.localKey && (!cloud.user || cloud.localKey.uid !== cloud.user.uid || cloud.localKey.projectId !== cloud.config.projectId)) {
        await forgetLocalKey();
      }
      renderCloudSection();
      if (cloud.user && currentCloudStep() !== 'ready') await refreshRemoteState();
    })().finally(() => { cloud.connecting = null; });
  }
  return cloud.connecting;
}

async function forgetLocalKey() {
  cloud.localKey = null;
  await dbDeleteMeta(CLOUD_KEY_META_KEY);
}

// Regeln prüfen und – wenn sie passen – nachsehen, ob es schon einen Schlüsselbund gibt
async function refreshRemoteState() {
  cloud.rules = await probeRules(cloud.user.uid, classifyProbeError);
  if (cloud.rules === 'ok') cloud.keyring = Boolean(await readKeyring(cloud.user.uid));
  renderCloudSection();
}

// Aktion ausführen: Knöpfe sperren, Fehler anzeigen
async function run(action) {
  if (cloud.busy) return;
  cloud.busy = true;
  cloud.error = '';
  renderCloudSection();
  try {
    await action();
  } catch (err) {
    if (!(err && err.userMessage) && !isKnownCloudError(err)) console.error('Cloud-Abgleich:', err);
    cloud.error = (err && err.userMessage) || describeCloudError(err);
  } finally {
    cloud.busy = false;
    renderCloudSection();
  }
}

export const CLOUD_DEMO_LOCKED = 'Der Cloud-Abgleich ist gesperrt, solange Demo-Daten geladen sind.';
const userError = (message) => Object.assign(new Error(message), { userMessage: message });

export function renderCloudSection() {
  store.cloudActive = Boolean(cloud.config && cloud.localKey); // Backup-Erinnerung: mit Cloud seltener
  renderHeaderHints();
  if (!byId(SECTION)) return;
  const step = currentCloudStep();
  const summary = describeCloudStep(step);
  const demo = store.demoActive && step === 'config'; // Demo-Daten: verbinden gesperrt (adoptConfig)
  const syncedAt = step === 'ready' ? lastSyncedAt() : '';
  setSectionSummary(SECTION, demo ? 'Gesperrt (Demo-Daten)' : syncedAt ? formatWhen(syncedAt) : summary.text, demo ? '' : summary.tone);

  byId('cloudUnavailable').classList.toggle('hidden', step !== 'unavailable');
  for (const [name, id] of Object.entries(STEP_PANELS)) byId(id).classList.toggle('hidden', step !== name || demo);
  byId('cloudDemoLocked').classList.toggle('hidden', !demo);

  // Einführung nur vor dem ersten Schritt; Menüpunkte (Gerät verbinden, Konto und Projekt) sobald ein Projekt hinterlegt ist,
  // Sync-Passwort ändern erst im eingerichteten Zustand
  const ready = step === 'ready';
  const showStatus = step !== 'unavailable' && Boolean(cloud.config);
  byId('cloudIntro').classList.toggle('hidden', step !== 'config' || demo);
  byId('cloudConnected').classList.toggle('hidden', !ready);
  byId('cloudUses').classList.toggle('hidden', !ready);
  byId('cloudStepReady').classList.toggle('hidden', !ready);
  renderCloudSetupCard(step, demo);
  byId('cloudMenu').classList.toggle('hidden', !showStatus);
  byId('cloudStatus').classList.toggle('hidden', !showStatus);
  byId('backupDbCloud').classList.toggle('hidden', !ready);
  byId('cloudPassword').classList.toggle('hidden', !ready);
  const userLabel = cloud.user ? (cloud.user.email || cloud.user.uid) : '';
  byId('cloudProjectId').textContent = cloud.config ? cloud.config.projectId : '–';
  byId('cloudUserRow').classList.toggle('hidden', !cloud.user);
  byId('cloudUserEmail').textContent = userLabel || '–';
  byId('cloudAccountInfo').textContent = cloud.config ? [cloud.config.projectId, userLabel || 'nicht angemeldet'].join(' · ') : '–';
  byId('btnCloudSignOut').classList.toggle('hidden', !cloud.user);

  if (step === 'rules') {
    const rulesText = buildRules(cloud.user.uid);
    if (byId('cloudRulesText').value !== rulesText) byId('cloudRulesText').value = rulesText;
    byId('cloudRulesStatus').textContent = describeRulesStatus(cloud.rules);
  }

  const waiting = cloud.busy || Boolean(cloud.connecting);
  const showBusy = waiting && step !== 'unavailable';
  byId('cloudBusy').classList.toggle('hidden', !showBusy);
  byId('cloudFeedback').classList.toggle('hidden', !showBusy && !cloud.error);
  byId('cloudFeedback').classList.toggle('order-last', ready); // eingerichtet: Meldungen betreffen die Punkte unter „Verwalten“
  byId('cleanupCloud').classList.toggle('hidden', step !== 'ready');
  byId('cleanupCloudBusy').classList.toggle('hidden', !waiting || step !== 'ready');
  for (const id of ['btnCloudConfigSave', 'btnCloudSignIn', 'btnCloudCheckRules', 'btnCloudCreateKey', 'btnCloudUnlock', 'btnCloudSignOut', 'btnCloudRemove', 'btnCloudChangePass']) {
    byId(id).disabled = cloud.busy;
  }
  byId('cloudError').textContent = cloud.error;
  byId('cloudError').classList.toggle('hidden', !cloud.error);
  byId('cleanupCloudError').textContent = cloud.error;
  byId('cleanupCloudError').classList.toggle('hidden', !cloud.error);
  store.cloudStep = step;
  renderConnectionSummaries();
  renderCloudSyncPanel(cloud.busy);
  renderDbSections();
}

// Seite „Cloud-Abgleich“, solange nichts abzugleichen ist: warum, und der Weg zur Einrichtung
function renderCloudSetupCard(step, demo) {
  const [title, text, action] = step === 'unavailable'
    ? ['Nicht verfügbar', 'Die lokal geöffnete HTML-Datei unterstützt keinen Cloud-Abgleich. Verwende die Webseite oder die installierte App.', '']
    : demo ? ['Gesperrt', 'Solange Demo-Daten geladen sind, ist kein Abgleich möglich. Du kannst sie auf der Startseite entfernen.', '']
      : step === 'config' ? ['Noch nicht verbunden', 'Die Cloud synchronisiert dein Tagebuch zwischen deinen Geräten. Alle Daten werden vor dem Hochladen auf diesem Gerät verschlüsselt.', 'Cloud verbinden']
        : ['Einrichtung nicht abgeschlossen', `Nächster Schritt: ${describeCloudStep(step).text}.`, 'Einrichtung fortsetzen'];
  byId('cloudSetup').classList.toggle('hidden', step === 'ready');
  byId('cloudSetupTitle').textContent = title;
  byId('cloudSetupText').textContent = text;
  setButtonText(byId('btnCloudSetup'), action);
  byId('btnCloudSetup').classList.toggle('hidden', !action);
}

/* ---------- Aktionen ---------- */

// Konfiguration speichern und mit dem Projekt verbinden (Eingabe, Geräte-Link)
async function adoptConfig(config) {
  if (await dbGetMeta(DEMO_META_KEY, null)) throw userError(CLOUD_DEMO_LOCKED); // aus der Datenbank: gilt auch für andere Tabs
  await dbSetMeta(CLOUD_CONFIG_META_KEY, config);
  cloud.config = config;
  cloud.user = null;
  cloud.rules = 'unknown';
  cloud.keyring = false;
  byId('inputCloudConfig').value = '';
  await connect();
}

function saveConfig() {
  return run(async () => {
    const { config, error } = parseFirebaseConfig(byId('inputCloudConfig').value);
    if (!config) throw userError(error);
    await adoptConfig(config);
  });
}

// Projekt aus einem Geräte-Link übernehmen (ui/deviceLink.js fragt vorher nach)
export function adoptCloudConfigFromLink(config) {
  return run(() => adoptConfig(config));
}

function signIn() {
  return run(async () => {
    if (cloud.connecting) await cloud.connecting;
    await connectCloud(cloud.config);
    cloud.user = await cloudSignIn(byId('inputCloudEmail').value, byId('inputCloudPassword').value);
    byId('inputCloudPassword').value = '';
    cloud.rules = 'unknown';
    await refreshRemoteState();
  });
}

function checkRules() {
  return run(async () => {
    await refreshRemoteState();
    if (cloud.rules === 'ok') showToast('Sicherheitsregeln sind aktiv');
  });
}

async function storeLocalKey(key) {
  const localKey = { projectId: cloud.config.projectId, uid: cloud.user.uid, email: cloud.user.email, key, rulesOkAt: new Date().toISOString() };
  await dbSetMeta(CLOUD_KEY_META_KEY, localKey);
  cloud.localKey = localKey;
}

// Einrichtung abgeschlossen: weiter zum Cloud-Abgleich, dort steht das Ergebnis des ersten Abgleichs
function startFirstSync() {
  if (currentCloudStep() === 'ready' && store.activeView === 'backup' && store.settingsPage === 'conn-cloud') switchView('backup:cloud');
  return requestAutoSync('setup');
}

function createSyncKey() {
  return run(async () => {
    const pass = byId('inputCloudPass1').value;
    const weak = validatePassphrase(pass);
    if (weak) throw userError(weak);
    if (pass !== byId('inputCloudPass2').value) throw userError('Die beiden Sync-Passwörter stimmen nicht überein.');
    const { keyring, key } = await createKeyring(pass);
    const result = await createKeyringIfMissing(cloud.user.uid, keyring);
    let dataKey = key;
    if (!result.created) {
      // Inzwischen auf einem anderen Gerät festgelegt: passt das eingegebene Passwort dazu?
      cloud.keyring = true;
      try {
        dataKey = await unlockKeyring(result.keyring, pass);
      } catch (err) {
        if (err instanceof CryptoError && err.code === 'wrong-passphrase') {
          throw userError('Für dieses Projekt wurde inzwischen auf einem anderen Gerät ein Sync-Passwort festgelegt. Bitte gib dieses ein.');
        }
        throw err;
      }
    }
    await storeLocalKey(dataKey);
    byId('inputCloudPass1').value = '';
    byId('inputCloudPass2').value = '';
    showToast('Sync-Passwort festgelegt');
  }).then(startFirstSync);
}

async function unlockWith(passphrase) {
  const keyring = await readKeyring(cloud.user.uid);
  if (!keyring) {
    cloud.keyring = false;
    throw userError('In der Cloud ist kein Sync-Passwort mehr hinterlegt. Bitte lege es neu fest.');
  }
  await storeLocalKey(await unlockKeyring(keyring, passphrase));
}

/** Weiteres Gerät in einem Schritt einrichten (GitHub-Ablage): Projekt, Anmeldung, Sync-Passwort, erster Abgleich. Liefert '' oder den Hinweis. */
export async function setUpCloudDevice({ config, email, password, passphrase }) {
  if (cloud.busy) return 'Der Cloud-Abgleich läuft bereits. Bitte versuche es in Kürze erneut.';
  await run(async () => {
    if (!cloud.config || cloud.config.projectId !== config.projectId) await adoptConfig(config);
    if (cloud.connecting) await cloud.connecting;
    await connectCloud(cloud.config);
    cloud.user = await cloudSignIn(email, password);
    cloud.rules = 'unknown';
    await refreshRemoteState();
    if (cloud.rules !== 'ok') throw userError(describeRulesStatus(cloud.rules));
    await unlockWith(passphrase);
  });
  if (!cloud.error) await requestAutoSync('setup');
  return cloud.error;
}

function unlockSyncKey() {
  return run(async () => {
    await unlockWith(byId('inputCloudPassUnlock').value);
    byId('inputCloudPassUnlock').value = '';
    showToast('Cloud-Abgleich entsperrt');
  }).then(startFirstSync);
}

// Sync-Passwort ändern: derselbe Datenschlüssel wird mit dem neuen Passwort neu verpackt (Datensätze bleiben
// unverändert; andere Geräte bleiben entsperrt und brauchen das neue Passwort erst beim nächsten Entsperren)
function changeSyncPassword() {
  return run(async () => {
    const oldPass = byId('inputCloudPassOld').value;
    const pass = byId('inputCloudPassNew1').value;
    const weak = validatePassphrase(pass);
    if (weak) throw userError(weak);
    if (pass !== byId('inputCloudPassNew2').value) throw userError('Die beiden neuen Sync-Passwörter stimmen nicht überein.');
    if (pass === oldPass) throw userError('Das neue Sync-Passwort ist mit dem alten identisch.');
    const keyring = await readKeyring(cloud.user.uid);
    if (!keyring) {
      cloud.keyring = false;
      throw userError('In der Cloud ist kein Sync-Passwort mehr hinterlegt. Bitte melde dich ab und richte die Cloud neu ein.');
    }
    const next = await changePassphrase(keyring, oldPass, pass); // falsches altes Passwort → 'wrong-passphrase'
    const result = await replaceKeyring(cloud.user.uid, keyring.wrapped, next);
    if (!result.replaced) throw userError('Das Sync-Passwort wurde inzwischen auf einem anderen Gerät geändert. Bitte versuche es erneut.');
    for (const id of ['inputCloudPassOld', 'inputCloudPassNew1', 'inputCloudPassNew2']) byId(id).value = '';
    showToast('Sync-Passwort geändert');
  });
}

function signOutCloud() {
  openConfirm(
    'Abmelden?',
    'Die Anmeldung und der entsperrte Schlüssel werden von diesem Gerät entfernt. Die Daten in der Cloud und auf diesem Gerät bleiben erhalten.',
    () => run(async () => {
      await cloudSignOut();
      await forgetLocalKey();
      resetCloudCompare();
      cloud.user = null;
      cloud.rules = 'unknown';
      cloud.keyring = false;
    }),
    { okLabel: 'Abmelden' }
  );
}

function removeProject() {
  openConfirm(
    'Projekt entfernen?',
    'Die Verbindung zum Firebase-Projekt wird von diesem Gerät entfernt. Die Daten in der Cloud und auf diesem Gerät bleiben erhalten.',
    () => run(async () => {
      await cloudSignOut().catch(() => {});
      await disconnectCloud();
      await forgetLocalKey();
      await dbDeleteMeta(CLOUD_CONFIG_META_KEY);
      resetCloudCompare();
      Object.assign(cloud, { config: null, user: null, rules: 'unknown', keyring: false });
    }),
    { okLabel: 'Entfernen' }
  );
}

async function copyRules() {
  const ok = await copyText(byId('cloudRulesText').value);
  showToast(ok ? 'Regeln kopiert' : 'Kopieren nicht möglich. Bitte markiere und kopiere den Text.');
}

const onSubmit = (id, handler) => byId(id).addEventListener('submit', (e) => { e.preventDefault(); handler(); });

export function bindCloudEvents() {
  onSubmit('cloudStepConfig', saveConfig);
  onSubmit('cloudStepLogin', signIn);
  onSubmit('cloudStepCreate', createSyncKey);
  onSubmit('cloudStepUnlock', unlockSyncKey);
  onSubmit('cloudChangePass', changeSyncPassword);
  byId('btnCloudCheckRules').addEventListener('click', checkRules);
  byId('btnCloudCopyRules').addEventListener('click', copyRules);
  byId('btnCloudSignOut').addEventListener('click', signOutCloud);
  byId('btnCloudRemove').addEventListener('click', removeProject);
  bindCloudSyncEvents();
  bindDbViewEvents();
}
