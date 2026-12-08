// Munition: Auswahl im Setup der Aktivität, Liste & Formular in den Stammdaten.
import { buildAmmoLabel, createAmmoId, normalizeBulletWeight, normalizeCaliber, sanitizeAmmoRecord } from '../core/ammo.js';
import { COMMON_BULLET_TYPES, COMMON_CALIBERS } from '../core/constants.js';
import { dbSetMeta } from '../core/db.js';
import { getAmmoForWeapon as selectAmmoForWeapon, sortAmmo } from '../core/masterdata.js';
import { store } from '../store.js';
import { writeBackupToLinkedFile } from './backup.js';
import { openConfirm, showToast } from './dialogs.js';
import { markDirty } from './draft.js';
import { renderDatalists } from './editor.js';
import { createMasterRow, groupHeading } from './master/common.js';
import { renderCanvasMetaSummary } from './preview.js';

/* ---------- Munitions-Datensätze: Auswahl, Kaliber-Filter, Formular ---------- */
export function findAmmoByLabel(label) {
  const key = String(label || '').trim().toLowerCase();
  if (!key) return null;
  return store.customAmmo.find(a => a.name.toLowerCase() === key) || null;
}

export function getSortedAmmo() {
  return sortAmmo(store.customAmmo);
}

// Gruppiert (bereits sortierte) Datensätze nach Kaliber: [{ caliber, items }]
export function groupAmmoByCaliber(list) {
  const groups = [];
  const byKey = new Map();
  list.forEach(a => {
    const key = normalizeCaliber(a.caliber);
    if (!byKey.has(key)) {
      const g = { caliber: a.caliber || 'Ohne Kaliber', items: [] };
      byKey.set(key, g);
      groups.push(g);
    }
    byKey.get(key).items.push(a);
  });
  return groups;
}

export async function persistCustomAmmo() {
  try {
    await dbSetMeta('customAmmo', store.customAmmo);
    if (store.backupFileHandle) await writeBackupToLinkedFile(true);
  } catch (err) {
    console.error('Munition speichern fehlgeschlagen:', err);
    showToast('Munition konnte nicht dauerhaft gespeichert werden.');
  }
  renderDatalists();
}

// Munition der Aktivität setzen (null = keine)
export function selectAmmoById(id) {
  const rec = id ? store.customAmmo.find(a => a.id === id) : null;
  if (id && !rec) return;
  const next = rec ? rec.name : '';
  if (store.state.ammo !== next) {
    store.state.ammo = next;
    markDirty();
  }
  renderCanvasMetaSummary();
  renderAmmoPresetsUI();
}

const getAmmoForWeapon = () => selectAmmoForWeapon(store.customAmmo, store.customWeapons, store.state);

// Nach einem Waffenwechsel: Munition aus den Stammdaten, die nicht zum neuen Kaliber passt, entfernen
export function clearMismatchedAmmo() {
  const current = findAmmoByLabel(store.state.ammo);
  if (!current) return;
  const { filtered, list } = getAmmoForWeapon();
  if (filtered && !list.some(a => a.id === current.id)) store.state.ammo = '';
}

// Auswahlliste im Setup: nur Munition, die zur gewählten Waffe passt
export function renderAmmoPresetsUI() {
  const { weaponCaliber, filtered, list } = getAmmoForWeapon();
  const currentLower = (store.state.ammo || '').trim().toLowerCase();
  const total = store.customAmmo.length;

  const select = document.getElementById('selectAmmoPreset');
  select.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = !total
    ? '— Noch keine Munition in den Stammdaten —'
    : (list.length ? '— Keine Munition —' : `— Keine Munition für ${weaponCaliber} —`);
  select.appendChild(placeholder);

  let selectedId = '';
  const appendOption = (parent, a) => {
    const opt = document.createElement('option');
    opt.value = a.id;
    opt.textContent = a.name;
    if (a.name.toLowerCase() === currentLower) selectedId = a.id;
    parent.appendChild(opt);
  };
  if (filtered) {
    list.forEach(a => appendOption(select, a));
  } else {
    groupAmmoByCaliber(list).forEach(g => {
      const og = document.createElement('optgroup');
      og.label = `Kaliber ${g.caliber}`;
      g.items.forEach(a => appendOption(og, a));
      select.appendChild(og);
    });
  }

  // Munition aus einem Eintrag, die nicht (mehr) in den Stammdaten steht oder nicht zur Waffe passt
  const current = findAmmoByLabel(store.state.ammo);
  if (currentLower && !selectedId) {
    const opt = document.createElement('option');
    opt.value = '__current__';
    opt.textContent = `${store.state.ammo} (${current ? 'passt nicht zur Waffe' : 'nicht in den Stammdaten'})`;
    select.appendChild(opt);
    selectedId = '__current__';
  }
  select.value = selectedId;

  const infoEl = document.getElementById('ammoInfo');
  const info = current && selectedId !== '__current__' ? [current.remark] : [];
  if (!total) info.push('Munition unter „Stammdaten“ anlegen – danach hier auswählen.');
  else if (filtered && !list.length) info.push(`Noch keine Munition im Kaliber ${weaponCaliber} – unter „Stammdaten“ anlegen.`);
  else if (!filtered && total) info.push(store.state.weaponName ? 'Kaliber der Waffe unbekannt – alle Munition wird angezeigt.' : 'Erst Waffe wählen – dann erscheint nur passende Munition.');
  infoEl.textContent = info.filter(Boolean).join(' ');
  infoEl.classList.toggle('hidden', !infoEl.textContent);

  const warnEl = document.getElementById('ammoCaliberWarning');
  const mismatch = Boolean(current && filtered && !list.some(a => a.id === current.id));
  warnEl.textContent = mismatch ? `⚠ Kaliber der Munition (${current.caliber}) passt nicht zur Waffe (${weaponCaliber}).` : '';
  warnEl.classList.toggle('hidden', !mismatch);
}

export function renderAmmoFormDatalists() {
  const calibers = new Map();
  const addCaliber = (c) => {
    const text = String(c || '').trim();
    const key = normalizeCaliber(text);
    if (key && !calibers.has(key)) calibers.set(key, text);
  };
  store.customAmmo.forEach(a => addCaliber(a.caliber));
  store.customWeapons.forEach(w => w.calibers.forEach(addCaliber));
  COMMON_CALIBERS.forEach(addCaliber);

  const calDl = document.getElementById('caliberDatalist');
  calDl.innerHTML = '';
  calibers.forEach(text => {
    const o = document.createElement('option'); o.value = text; calDl.appendChild(o);
  });

  const types = new Map();
  [...store.customAmmo.map(a => a.bulletType), ...COMMON_BULLET_TYPES].forEach(t => {
    const text = String(t || '').trim();
    if (text && !types.has(text.toLowerCase())) types.set(text.toLowerCase(), text);
  });
  const typeDl = document.getElementById('bulletTypeDatalist');
  typeDl.innerHTML = '';
  types.forEach(text => {
    const o = document.createElement('option'); o.value = text; typeDl.appendChild(o);
  });
}

export function readAmmoForm() {
  return {
    manufacturer: document.getElementById('ammoFormManufacturer').value,
    caliber: document.getElementById('ammoFormCaliber').value,
    bulletType: document.getElementById('ammoFormBulletType').value,
    bulletWeight: document.getElementById('ammoFormWeight').value,
    remark: document.getElementById('ammoFormRemark').value
  };
}

export function setAmmoFormError(message) {
  const el = document.getElementById('ammoFormError');
  el.textContent = message || '';
  el.classList.toggle('hidden', !message);
}

export function updateAmmoFormPreview() {
  const d = readAmmoForm();
  const weight = normalizeBulletWeight(d.bulletWeight);
  const label = buildAmmoLabel({
    manufacturer: d.manufacturer.replace(/\s+/g, ' '),
    caliber: d.caliber.replace(/\s+/g, ' '),
    bulletType: d.bulletType.replace(/\s+/g, ' '),
    bulletWeight: weight || ''
  });
  document.getElementById('ammoFormPreview').textContent = label || '–';
}

export function isAmmoFormOpen() {
  return !document.getElementById('ammoForm').classList.contains('hidden');
}

export function openAmmoForm(editId = null) {
  const rec = editId ? store.customAmmo.find(a => a.id === editId) : null;
  if (editId && !rec) return;
  store.ammoEditId = rec ? rec.id : null;

  document.getElementById('ammoFormTitle').textContent = rec ? 'Munition bearbeiten' : 'Neue Munition anlegen';
  document.getElementById('btnAmmoFormSave').textContent = rec ? 'Änderungen speichern' : 'Speichern';
  document.getElementById('ammoFormManufacturer').value = rec ? rec.manufacturer : '';
  document.getElementById('ammoFormCaliber').value = rec ? rec.caliber : '';
  document.getElementById('ammoFormBulletType').value = rec ? rec.bulletType : '';
  document.getElementById('ammoFormWeight').value = rec ? String(rec.bulletWeight || '').replace('.', ',') : '';
  document.getElementById('ammoFormRemark').value = rec ? rec.remark : '';

  renderAmmoFormDatalists();
  setAmmoFormError('');
  updateAmmoFormPreview();

  const form = document.getElementById('ammoForm');
  form.classList.remove('hidden');
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  document.getElementById('ammoFormManufacturer').focus({ preventScroll: true });
}

export function closeAmmoForm() {
  store.ammoEditId = null;
  setAmmoFormError('');
  document.getElementById('ammoForm').classList.add('hidden');
}

export async function saveAmmoForm() {
  const d = readAmmoForm();
  if (!d.manufacturer.trim()) return setAmmoFormError('Bitte einen Hersteller angeben.');
  if (!d.caliber.trim()) return setAmmoFormError('Bitte ein Kaliber angeben.');
  const weight = normalizeBulletWeight(d.bulletWeight);
  if (weight === null) return setAmmoFormError('Gewicht bitte als Zahl in grain angeben (z. B. 124 oder 40,5).');

  const editId = store.ammoEditId;
  const existing = editId ? store.customAmmo.find(a => a.id === editId) : null;
  if (editId && !existing) {
    closeAmmoForm();
    return;
  }

  const rec = sanitizeAmmoRecord({ ...d, id: existing ? existing.id : createAmmoId(), bulletWeight: weight });
  if (!rec) return setAmmoFormError('Bitte die Munition genauer beschreiben.');
  const duplicate = store.customAmmo.some(a => a.id !== rec.id && a.name.toLowerCase() === rec.name.toLowerCase());
  if (duplicate) return setAmmoFormError(`„${rec.name}“ ist bereits als Datensatz vorhanden.`);

  if (existing) {
    const oldName = existing.name;
    store.customAmmo = store.customAmmo.map(a => (a.id === rec.id ? rec : a));
    // Wurde die gerade verwendete Munition umbenannt, das aktuelle Training mitziehen
    if ((store.state.ammo || '').trim().toLowerCase() === oldName.toLowerCase() && store.state.ammo !== rec.name) {
      store.state.ammo = rec.name;
      markDirty();
      renderCanvasMetaSummary();
    }
    showToast('Munitions-Datensatz aktualisiert');
  } else {
    store.customAmmo.push(rec);
    showToast(`${rec.name} angelegt`);
  }

  closeAmmoForm();
  renderAmmoPresetsUI();
  renderAmmoList();
  await persistCustomAmmo();
}

export function confirmRemoveAmmo(id) {
  const rec = store.customAmmo.find(a => a.id === id);
  if (!rec) return;
  openConfirm(
    'Munition entfernen?',
    `„${rec.name}“ aus den Munitions-Datensätzen entfernen? Bereits gespeicherte Trainings behalten ihre Munitionsangabe.`,
    async () => {
      store.customAmmo = store.customAmmo.filter(a => a.id !== id);
      if (store.ammoEditId === id) closeAmmoForm();
      renderAmmoPresetsUI();
      renderAmmoList();
      await persistCustomAmmo();
      showToast('Munitions-Datensatz entfernt');
    }
  );
}

// Stammdaten: Liste aller Munitions-Datensätze, nach Kaliber gruppiert
export function renderAmmoList() {
  const wrap = document.getElementById('ammoList');
  wrap.innerHTML = '';
  const sorted = getSortedAmmo();
  if (!sorted.length) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400 leading-relaxed';
    p.textContent = 'Noch keine Munition. Über „+ Neue Munition“ anlegen.';
    wrap.appendChild(p);
    return;
  }
  groupAmmoByCaliber(sorted).forEach(g => {
    wrap.appendChild(groupHeading(g.caliber));
    g.items.forEach(a => wrap.appendChild(createMasterRow({
      title: a.name,
      subtitle: a.remark,
      onEdit: () => openAmmoForm(a.id),
      onRemove: () => confirmRemoveAmmo(a.id)
    })));
  });
}

export function bindAmmoFormEvents() {
  document.getElementById('btnNewAmmo').addEventListener('click', () => openAmmoForm());
  document.getElementById('btnAmmoFormClose').addEventListener('click', closeAmmoForm);
  document.getElementById('btnAmmoFormCancel').addEventListener('click', closeAmmoForm);
  document.getElementById('btnAmmoFormSave').addEventListener('click', saveAmmoForm);
  document.querySelectorAll('.ammo-form-input').forEach(inp => {
    inp.addEventListener('input', () => { setAmmoFormError(''); updateAmmoFormPreview(); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveAmmoForm(); } });
  });
}
