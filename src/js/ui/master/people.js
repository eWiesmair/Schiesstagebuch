// Stammdaten: Schütze (eigene Person) und Vereine (Mitgliedschaften).
import { formatShortDate, sortByName } from '../../core/format.js';
import { describeFederation, describeMembership, hasShooter, sanitizeClub, sanitizeClubList, sanitizeShooter } from '../../core/people.js';
import {
  buildMapsRouteUrl, DEFAULT_RANGE_COUNTRY, displayHomepage, formatRangeAddress, RANGE_COUNTRIES
} from '../../core/ranges.js';
import { store } from '../../store.js';
import { showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { confirmRemoveMaster, contactLinks, createMasterRow, emptyHint, expandMasterSection, setError, setMasterSummary } from './common.js';
import { persist } from '../persist.js';
import { cancelRecordEdit, newRecord, openRecord, recordSaved, registerRecordKind } from '../itemPage.js';

const SHOOTER_FIELDS = {
  name: 'shooterFormName', birthDate: 'shooterFormBirthDate', permitNo: 'shooterFormPermitNo', street: 'shooterFormStreet',
  zip: 'shooterFormZip', city: 'shooterFormCity', country: 'shooterFormCountry', phone: 'shooterFormPhone', email: 'shooterFormEmail'
};
const CLUB_FIELDS = {
  name: 'clubFormName', memberNo: 'clubFormMemberNo', memberSince: 'clubFormMemberSince', federation: 'clubFormFederation',
  licenseNo: 'clubFormLicenseNo', street: 'clubFormStreet', zip: 'clubFormZip', city: 'clubFormCity', country: 'clubFormCountry',
  homepage: 'clubFormHomepage', contact: 'clubFormContact', phone: 'clubFormPhone', email: 'clubFormEmail'
};
const validEmail = (v) => !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const readForm = (fields) => Object.fromEntries(Object.entries(fields).map(([key, id]) => [key, byId(id).value]));

function fillCountries(id) {
  const select = byId(id);
  RANGE_COUNTRIES.forEach(c => {
    const o = document.createElement('option');
    o.value = c; o.textContent = c;
    select.appendChild(o);
  });
}

const hasAddress = (x) => Boolean(x && (x.street || x.zip || x.city));
const SHOOTER_ID = 'shooter'; // ein einziger Datensatz (Schützendaten)

// Detailseite (ui/itemPage.js)
function shooterFacts(sh) {
  return [
    ['Geburtsdatum', sh.birthDate ? formatShortDate(sh.birthDate) : ''], ['Waffendokument-Nr.', sh.permitNo],
    ['Adresse', hasAddress(sh) ? formatRangeAddress(sh) : ''], ['Telefon', sh.phone], ['E-Mail', sh.email],
    ['Öffnen', contactLinks({ phone: sh.phone, email: sh.email })]
  ];
}

function clubFacts(c) {
  return [
    ['Mitgliedschaft', describeMembership(c)], ['Verband', describeFederation(c)],
    ['Adresse', hasAddress(c) ? formatRangeAddress(c) : ''], ['Homepage', c.homepage ? displayHomepage(c.homepage) : ''],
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
    wrap.appendChild(emptyHint('Noch keine Schützendaten. Name, Geburtsdatum und Anschrift erscheinen auf dem Trainingsnachweis.'));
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
  if (!byId('shooterFormCountry').value) byId('shooterFormCountry').value = DEFAULT_RANGE_COUNTRY;
  setError('shooterFormError', '');
  const form = byId('shooterForm');
  expandMasterSection('masterShooter');
  form.classList.remove('hidden');
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  byId('shooterFormName').focus({ preventScroll: true });
}

export function closeShooterForm() {
  byId('shooterForm').classList.add('hidden');
}

async function saveShooterForm() {
  const raw = readForm(SHOOTER_FIELDS);
  const rec = sanitizeShooter(raw);
  if (!rec.name) return setError('shooterFormError', 'Bitte den Namen angeben.');
  if (!validEmail(raw.email)) return setError('shooterFormError', 'Bitte eine gültige E-Mail-Adresse angeben.');
  store.shooter = rec;
  recordSaved(SHOOTER_ID);
  renderShooterView();
  showToast('Schützendaten gespeichert');
  await persist('shooterProfile', store.shooter);
}

/* -------------------------------- Vereine -------------------------------- */

export function renderClubList() {
  const wrap = byId('clubList');
  wrap.innerHTML = '';
  setMasterSummary('masterClubs', String(store.clubs.length));
  if (!store.clubs.length) {
    wrap.appendChild(emptyHint('Noch keine Vereine. Über „+ Neuer Verein“ anlegen – bei mehreren Mitgliedschaften jeden Verein einzeln.'));
    return;
  }
  sortByName(store.clubs).forEach(c => wrap.appendChild(createMasterRow({
    title: c.name,
    subtitle: [describeMembership(c), hasAddress(c) ? formatRangeAddress(c) : ''].filter(Boolean).join(' · '),
    onOpen: () => openRecord('club', c.id)
  })));
}

function openClubForm(id = null) {
  const c = id ? store.clubs.find(x => x.id === id) : null;
  store.clubEditId = c ? c.id : null;
  byId('clubFormTitle').textContent = c ? 'Verein bearbeiten' : 'Neuer Verein';
  Object.entries(CLUB_FIELDS).forEach(([key, elId]) => { byId(elId).value = c ? c[key] || '' : ''; });
  if (!c) byId('clubFormCountry').value = DEFAULT_RANGE_COUNTRY;
  setError('clubFormError', '');
  const form = byId('clubForm');
  expandMasterSection('masterClubs');
  form.classList.remove('hidden');
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  byId('clubFormName').focus({ preventScroll: true });
}

export function closeClubForm() {
  store.clubEditId = null;
  byId('clubForm').classList.add('hidden');
}

async function saveClubForm() {
  const existing = store.clubEditId ? store.clubs.find(c => c.id === store.clubEditId) : null;
  const raw = readForm(CLUB_FIELDS);
  if (!validEmail(raw.email)) return setError('clubFormError', 'Bitte eine gültige E-Mail-Adresse angeben.');
  const rec = sanitizeClub({ ...raw, id: existing ? existing.id : undefined });
  if (!rec) return setError('clubFormError', 'Bitte einen Namen angeben.');
  if (raw.homepage.trim() && !rec.homepage) return setError('clubFormError', 'Bitte eine gültige Homepage angeben (z. B. www.verein.at).');
  if (store.clubs.some(c => c.id !== rec.id && c.name.toLowerCase() === rec.name.toLowerCase())) {
    return setError('clubFormError', `„${rec.name}“ ist bereits vorhanden.`);
  }
  store.clubs = sanitizeClubList(existing ? store.clubs.map(c => (c.id === rec.id ? rec : c)) : [...store.clubs, rec]);
  recordSaved(rec.id);
  renderClubList();
  showToast(existing ? 'Verein aktualisiert' : `${rec.name} angelegt`);
  await persist('clubs', store.clubs);
}

function confirmRemoveClub(id) {
  const c = store.clubs.find(x => x.id === id);
  if (!c) return;
  confirmRemoveMaster({
    kind: 'club', id, storeKey: 'clubs', label: 'Verein', name: c.name,
    rerender: renderClubList
  });
}

export function bindPeopleEvents() {
  fillCountries('shooterFormCountry');
  fillCountries('clubFormCountry');
  registerRecordKind({
    kind: 'shooter', label: 'Schütze', newTitle: 'Schützendaten', formId: 'shooterForm',
    find: () => (hasShooter(store.shooter) ? store.shooter : null),
    title: (sh) => sh.name, facts: shooterFacts,
    open: openShooterForm, close: closeShooterForm // kein Löschen (nur leeren über die Felder)
  });
  registerRecordKind({
    kind: 'club', label: 'Verein', newTitle: 'Neuer Verein', formId: 'clubForm',
    find: (id) => store.clubs.find(c => c.id === id) || null,
    title: (c) => c.name, facts: clubFacts,
    open: openClubForm, close: closeClubForm, remove: confirmRemoveClub
  });
  byId('btnEditShooter').addEventListener('click', () => newRecord('shooter'));
  byId('btnShooterFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnShooterFormSave').addEventListener('click', saveShooterForm);
  byId('btnNewClub').addEventListener('click', () => newRecord('club'));
  byId('btnClubFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnClubFormSave').addEventListener('click', saveClubForm);
  [['.shooter-form-input', saveShooterForm], ['.club-form-input', saveClubForm]].forEach(([sel, save]) => {
    document.querySelectorAll(sel).forEach(inp => inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); save(); }
    }));
  });
}
