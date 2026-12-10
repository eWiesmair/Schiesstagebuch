// Stammdaten: Schütze (eigene Person) und Vereine (Mitgliedschaften).
import { formatShortDate, sortByName } from '../../core/format.js';
import { describeFederation, describeMembership, hasShooter, sanitizeClub, sanitizeClubList, sanitizeShooter } from '../../core/people.js';
import {
  buildMapsRouteUrl, DEFAULT_RANGE_COUNTRY, displayHomepage, formatRangeAddress, phoneHref, RANGE_COUNTRIES
} from '../../core/ranges.js';
import { store } from '../../store.js';
import { openConfirm, showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { contactLink, createMasterRow, emptyHint, expandMasterSection, persist, setError, setMasterSummary } from './common.js';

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

// Detailzeilen und Link-Chips (wie bei den Schießständen)
function detailLines(lines, { route = '', homepage = '', phone = '', email = '', name = '' } = {}) {
  const box = document.createElement('div');
  box.className = 'mt-1.5 space-y-1.5';
  lines.filter(Boolean).forEach(t => {
    const p = document.createElement('p');
    p.className = 'text-[11px] text-slate-400 break-words';
    p.textContent = t;
    box.appendChild(p);
  });
  const links = document.createElement('div');
  links.className = 'flex flex-wrap gap-1.5';
  if (route) links.appendChild(contactLink('Navigation ↗', route, `Route zu ${name} in Google Maps`));
  if (homepage) links.appendChild(contactLink('Homepage ↗', homepage, displayHomepage(homepage)));
  if (phoneHref(phone)) links.appendChild(contactLink(`☎ ${phone}`, phoneHref(phone), `${phone} anrufen`, false));
  if (email) links.appendChild(contactLink('E-Mail', `mailto:${email}`, email, false));
  if (links.childElementCount) box.appendChild(links);
  return box.childElementCount ? box : null;
}

const hasAddress = (x) => Boolean(x && (x.street || x.zip || x.city));

/* -------------------------------- Schütze -------------------------------- */

export function renderShooterView() {
  const wrap = byId('shooterView');
  wrap.innerHTML = '';
  const s = store.shooter;
  byId('btnEditShooter').textContent = hasShooter(s) ? 'Bearbeiten' : '+ Anlegen';
  setMasterSummary('masterShooter', hasShooter(s) ? 'erfasst' : 'leer');
  if (!hasShooter(s)) {
    wrap.appendChild(emptyHint('Noch keine Schützendaten. Name, Geburtsdatum und Anschrift erscheinen auf dem Trainingsnachweis.'));
    return;
  }
  wrap.appendChild(createMasterRow({
    title: s.name,
    subtitle: s.birthDate ? `geb. ${formatShortDate(s.birthDate)}` : '',
    details: detailLines([
      hasAddress(s) ? formatRangeAddress(s) : '',
      s.permitNo ? `Waffendokument: ${s.permitNo}` : ''
    ], { phone: s.phone, email: s.email }),
    onEdit: openShooterForm
  }));
}

export function openShooterForm() {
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

export async function saveShooterForm() {
  const raw = readForm(SHOOTER_FIELDS);
  const rec = sanitizeShooter(raw);
  if (!rec.name) return setError('shooterFormError', 'Bitte den Namen angeben.');
  if (!validEmail(raw.email)) return setError('shooterFormError', 'Bitte eine gültige E-Mail-Adresse angeben.');
  store.shooter = rec;
  closeShooterForm();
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
    subtitle: hasAddress(c) ? formatRangeAddress(c) : '',
    details: detailLines([
      describeMembership(c),
      describeFederation(c),
      c.contact ? `Ansprechperson: ${c.contact}` : ''
    ], { route: hasAddress(c) ? buildMapsRouteUrl(c) : '', homepage: c.homepage, phone: c.phone, email: c.email, name: c.name }),
    onEdit: () => openClubForm(c.id),
    onRemove: () => confirmRemoveClub(c.id)
  })));
}

export function openClubForm(id = null) {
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

export async function saveClubForm() {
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
  closeClubForm();
  renderClubList();
  showToast(existing ? 'Verein aktualisiert' : `${rec.name} angelegt`);
  await persist('clubs', store.clubs);
}

function confirmRemoveClub(id) {
  const c = store.clubs.find(x => x.id === id);
  if (!c) return;
  openConfirm('Verein löschen?', `„${c.name}“ aus den Stammdaten löschen?`, async () => {
    store.clubs = store.clubs.filter(x => x.id !== id);
    if (store.clubEditId === id) closeClubForm();
    renderClubList();
    showToast('Verein gelöscht');
    await persist('clubs', store.clubs);
  });
}

export function bindPeopleEvents() {
  fillCountries('shooterFormCountry');
  fillCountries('clubFormCountry');
  byId('btnEditShooter').addEventListener('click', openShooterForm);
  byId('btnShooterFormCancel').addEventListener('click', closeShooterForm);
  byId('btnShooterFormSave').addEventListener('click', saveShooterForm);
  byId('btnNewClub').addEventListener('click', () => openClubForm());
  byId('btnClubFormCancel').addEventListener('click', closeClubForm);
  byId('btnClubFormSave').addEventListener('click', saveClubForm);
  [['.shooter-form-input', saveShooterForm], ['.club-form-input', saveClubForm]].forEach(([sel, save]) => {
    document.querySelectorAll(sel).forEach(inp => inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); save(); }
    }));
  });
}
