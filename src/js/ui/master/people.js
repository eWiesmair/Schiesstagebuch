// Stammdaten: Schütze (eigene Person) und Vereine (Mitgliedschaften).
import { formatShortDate, sortByName } from '../../core/format.js';
import { describeFederation, describeMembership, hasShooter, sanitizeClub, sanitizeClubList, sanitizeShooter } from '../../core/people.js';
import { buildMapsRouteUrl, COUNTRIES, DEFAULT_COUNTRY, displayHomepage, formatAddress, isValidEmail, isValidHomepage } from '../../core/contact.js';
import { store } from '../../store.js';
import { showToast } from '../dialogs.js';
import { byId, fillSelect } from '../dom.js';
import {
  contactLinks, createMasterRow, EMAIL_ERROR, emptyHint, HOMEPAGE_ERROR, registerMasterKind, saveMasterRecord, setError, setMasterSummary
} from './common.js';
import { persist } from '../persist.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord, recordSaved, registerRecordKind } from '../itemPage.js';

const SHOOTER_FIELDS = {
  name: 'shooterFormName', birthDate: 'shooterFormBirthDate', permitNo: 'shooterFormPermitNo', street: 'shooterFormStreet',
  zip: 'shooterFormZip', city: 'shooterFormCity', country: 'shooterFormCountry', phone: 'shooterFormPhone', email: 'shooterFormEmail'
};
const CLUB_FIELDS = {
  name: 'clubFormName', memberNo: 'clubFormMemberNo', memberSince: 'clubFormMemberSince', federation: 'clubFormFederation',
  licenseNo: 'clubFormLicenseNo', street: 'clubFormStreet', zip: 'clubFormZip', city: 'clubFormCity', country: 'clubFormCountry',
  homepage: 'clubFormHomepage', contact: 'clubFormContact', phone: 'clubFormPhone', email: 'clubFormEmail'
};
const readForm = (fields) => Object.fromEntries(Object.entries(fields).map(([key, id]) => [key, byId(id).value]));

const fillCountries = (id) => fillSelect(byId(id), COUNTRIES.map(c => [c, c]));

const hasAddress = (x) => Boolean(x && (x.street || x.zip || x.city));
const SHOOTER_ID = 'shooter'; // ein einziger Datensatz (Schützendaten)

// Detailseite (ui/itemPage.js)
function shooterFacts(sh) {
  return [
    ['Geburtsdatum', sh.birthDate ? formatShortDate(sh.birthDate) : ''], ['Waffendokument-Nr.', sh.permitNo],
    ['Adresse', hasAddress(sh) ? formatAddress(sh) : ''], ['Telefon', sh.phone], ['E-Mail', sh.email],
    ['Öffnen', contactLinks({ phone: sh.phone, email: sh.email })]
  ];
}

function clubFacts(c) {
  return [
    ['Mitgliedschaft', describeMembership(c)], ['Verband', describeFederation(c)],
    ['Adresse', hasAddress(c) ? formatAddress(c) : ''], ['Homepage', c.homepage ? displayHomepage(c.homepage) : ''],
    ['Telefon', c.phone], ['E-Mail', c.email], ['Ansprechperson', c.contact],
    ['Öffnen', contactLinks({ route: hasAddress(c) ? buildMapsRouteUrl(c) : '', homepage: c.homepage, phone: c.phone, email: c.email, name: c.name })]
  ];
}

/* -------------------------------- Schütze -------------------------------- */

export function renderShooterView() {
  const wrap = byId('shooterView');
  wrap.innerHTML = '';
  const s = store.shooter;
  byId('btnEditShooter').classList.toggle('hidden', hasShooter(s)); // „+ Anlegen“; sonst über die Zeile zur Detailseite
  setMasterSummary('masterShooter', hasShooter(s) ? 'erfasst' : 'leer');
  if (!hasShooter(s)) {
    wrap.appendChild(emptyHint('Noch keine Schützendaten angelegt. Name, Geburtsdatum und Anschrift erscheinen auf dem Trainingsnachweis.'));
    return;
  }
  wrap.appendChild(createMasterRow({
    title: s.name,
    subtitle: s.birthDate ? `geb. ${formatShortDate(s.birthDate)}` : '',
    onOpen: () => openRecord('shooter', SHOOTER_ID)
  }));
}

function openShooterForm() {
  const s = store.shooter || sanitizeShooter({});
  Object.entries(SHOOTER_FIELDS).forEach(([key, id]) => { byId(id).value = s[key] || ''; });
  if (!byId('shooterFormCountry').value) byId('shooterFormCountry').value = DEFAULT_COUNTRY;
  setError('shooterFormError', '');
  const form = byId('shooterForm');
  form.classList.remove('hidden');
  byId('shooterFormName').focus({ preventScroll: true });
}

function closeShooterForm() {
  byId('shooterForm').classList.add('hidden');
}

async function saveShooterForm() {
  const raw = readForm(SHOOTER_FIELDS);
  const rec = sanitizeShooter(raw);
  if (!rec.name) return setError('shooterFormError', 'Bitte gib den Namen an.');
  if (!isValidEmail(raw.email)) return setError('shooterFormError', EMAIL_ERROR);
  store.shooter = rec;
  recordSaved(SHOOTER_ID);
  renderShooterView();
  showToast('Schützendaten gespeichert');
  await persist('shooterProfile', store.shooter);
}

/* -------------------------------- Vereine -------------------------------- */

function renderClubList() {
  const wrap = byId('clubList');
  wrap.innerHTML = '';
  setMasterSummary('masterClubs', String(store.clubs.length));
  if (!store.clubs.length) {
    wrap.appendChild(emptyHint('Noch keine Vereine angelegt. Tippe auf „+ Neuer Verein“. Lege bei mehreren Mitgliedschaften jeden Verein einzeln an.'));
    return;
  }
  sortByName(store.clubs).forEach(c => wrap.appendChild(createMasterRow({
    title: c.name,
    subtitle: [describeMembership(c), hasAddress(c) ? formatAddress(c) : ''].filter(Boolean).join(' · '),
    onOpen: () => openRecord('club', c.id)
  })));
}

function openClubForm(id = null) {
  const c = id ? store.clubs.find(x => x.id === id) : null;
  Object.entries(CLUB_FIELDS).forEach(([key, elId]) => { byId(elId).value = c ? c[key] || '' : ''; });
  if (!c) byId('clubFormCountry').value = DEFAULT_COUNTRY;
  setError('clubFormError', '');
  const form = byId('clubForm');
  form.classList.remove('hidden');
  byId('clubFormName').focus({ preventScroll: true });
}

function closeClubForm() {
  byId('clubForm').classList.add('hidden');
}

async function saveClubForm() {
  const raw = readForm(CLUB_FIELDS);
  if (!isValidEmail(raw.email)) return setError('clubFormError', EMAIL_ERROR);
  const rec = sanitizeClub({ ...raw, id: currentRecordId() || undefined });
  if (!rec) return setError('clubFormError', 'Bitte gib einen Namen an.');
  if (!isValidHomepage(raw.homepage)) return setError('clubFormError', HOMEPAGE_ERROR);
  await saveMasterRecord({ storeKey: 'clubs', rec, label: 'Verein', errorId: 'clubFormError', sanitizeList: sanitizeClubList });
}

export function bindPeopleEvents() {
  fillCountries('shooterFormCountry');
  fillCountries('clubFormCountry');
  registerRecordKind({
    kind: 'shooter', label: 'Schütze', listView: 'master:shooter', newTitle: 'Schützendaten', formId: 'shooterForm',
    find: () => (hasShooter(store.shooter) ? store.shooter : null),
    title: (sh) => sh.name, facts: shooterFacts,
    open: openShooterForm, close: closeShooterForm, save: saveShooterForm // kein Löschen (nur leeren über die Felder)
  });
  registerMasterKind({
    kind: 'club', storeKey: 'clubs', label: 'Verein', listView: 'master:clubs', newTitle: 'Neuer Verein', formId: 'clubForm',
    name: (c) => c.name, title: (c) => c.name, facts: clubFacts,
    render: renderClubList, open: openClubForm, close: closeClubForm, save: saveClubForm
  });
  byId('btnEditShooter').addEventListener('click', () => newRecord('shooter'));
  byId('btnShooterFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnShooterFormSave').addEventListener('click', saveShooterForm);
  byId('btnNewClub').addEventListener('click', () => newRecord('club'));
  byId('btnClubFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnClubFormSave').addEventListener('click', saveClubForm);
}
