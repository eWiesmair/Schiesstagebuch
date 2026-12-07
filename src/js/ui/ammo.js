// Munition: Auswahl in der Aktivität, Liste & Formular in den Stammdaten.
import { buildAmmoLabel, createAmmoId, extractCaliberFromWeaponName, normalizeBulletWeight, normalizeCaliber, sanitizeAmmoRecord } from '../core/ammo.js';
import { COMMON_BULLET_TYPES, COMMON_CALIBERS } from '../core/constants.js';
import { dbSetMeta } from '../core/db.js';
import { getWeaponCaliber } from '../core/masterdata.js';
import { store } from '../store.js';
import { writeBackupToLinkedFile } from './backup.js';
import { openConfirm, showToast } from './dialogs.js';
import { markDirty } from './draft.js';
import { renderDatalists } from './editor.js';
import { createMasterRow } from './master.js';
import { renderCanvasMetaSummary } from './preview.js';

/* ---------- Munitions-Datensätze: Auswahl, Kaliber-Filter, Formular ---------- */
export function findAmmoByLabel(label) {
  const key = String(label || '').trim().toLowerCase();
  if (!key) return null;
  return store.customAmmo.find(a => a.name.toLowerCase() === key) || null;
}

export function getSortedAmmo() {
  return [...store.customAmmo].sort((a, b) => {
    const c = normalizeCaliber(a.caliber).localeCompare(normalizeCaliber(b.caliber), 'de');
    return c !== 0 ? c : a.name.localeCompare(b.name, 'de');
  });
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

export function selectAmmoPreset(rec) {
  if (!rec) return;
  if (store.state.ammo !== rec.name) {
    store.state.ammo = rec.name;
    markDirty();
  }
  document.getElementById('inputAmmo').value = rec.name;
  renderCanvasMetaSummary();
  renderAmmoPresetsUI();
}

export function createAmmoChip(rec, isActive, isDimmed) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = [
    'max-w-full truncate px-2.5 py-1.5 rounded-xl border text-xs font-semibold text-left transition touch-manipulation',
    isActive
      ? 'bg-gold-500/20 border-gold-400 text-gold-300 shadow-sm shadow-gold-500/10'
      : isDimmed
        ? 'bg-tactical-950 border-white/10 text-slate-400 hover:bg-white/5'
        : 'bg-tactical-850 border-white/10 text-slate-200 hover:bg-white/5'
  ].join(' ');
  btn.textContent = rec.name;
  btn.title = rec.remark ? `${rec.name} – ${rec.remark}` : rec.name;
  btn.addEventListener('click', () => {
    selectAmmoPreset(rec);
    showToast(`${rec.name} gewählt`);
  });
  return btn;
}

export function createAmmoChipGroup(title, list, currentLower, options = {}) {
  const group = document.createElement('div');
  group.className = 'space-y-1.5';
  const heading = document.createElement('div');
  heading.className = 'text-[11px] font-bold uppercase tracking-wider ' + (options.highlight ? 'text-gold-400/90' : 'text-slate-400');
  heading.textContent = title;
  group.appendChild(heading);

  if (list.length === 0 && options.emptyText) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-500';
    p.textContent = options.emptyText;
    group.appendChild(p);
    return group;
  }

  const row = document.createElement('div');
  row.className = 'flex flex-wrap gap-1.5';
  list.forEach(a => row.appendChild(createAmmoChip(a, a.name.toLowerCase() === currentLower, Boolean(options.dimmed))));
  group.appendChild(row);
  return group;
}

export function renderAmmoPresetsUI() {
  const weaponCaliber = getWeaponCaliber(store.customWeapons, store.state.weaponName);
  const weaponCaliberKey = normalizeCaliber(weaponCaliber);
  const currentLower = (store.state.ammo || '').trim().toLowerCase();
  const sorted = getSortedAmmo();
  const matching = weaponCaliberKey ? sorted.filter(a => normalizeCaliber(a.caliber) === weaponCaliberKey) : [];
  const others = weaponCaliberKey ? sorted.filter(a => normalizeCaliber(a.caliber) !== weaponCaliberKey) : sorted;

  // --- Dropdown (passende Munition zuerst) ---
  const select = document.getElementById('selectAmmoPreset');
  document.getElementById('ammoSelectWrap').classList.toggle('hidden', sorted.length === 0);
  select.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = '— Munition aus Datensätzen wählen —';
  select.appendChild(placeholder);

  let selectedId = '';
  const appendOptGroup = (label, list) => {
    if (list.length === 0) return;
    const og = document.createElement('optgroup');
    og.label = label;
    list.forEach(a => {
      const opt = document.createElement('option');
      opt.value = a.id;
      opt.textContent = a.name;
      if (a.name.toLowerCase() === currentLower) selectedId = a.id;
      og.appendChild(opt);
    });
    select.appendChild(og);
  };
  if (weaponCaliberKey) appendOptGroup(`Passend für ${weaponCaliber}`, matching);
  groupAmmoByCaliber(others).forEach(g => {
    appendOptGroup(weaponCaliberKey ? `Anderes Kaliber: ${g.caliber}` : `Kaliber ${g.caliber}`, g.items);
  });
  select.value = selectedId;

  // --- Chips ---
  const wrap = document.getElementById('ammoChipsContainer');
  wrap.innerHTML = '';

  if (sorted.length === 0) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400 leading-relaxed';
    p.textContent = 'Noch keine Munition in den Stammdaten. Über „Munition verwalten“ legst du Hersteller, Kaliber, Geschosstyp und Gewicht einmal an und wählst sie hier mit einem Tipp aus.';
    wrap.appendChild(p);
  } else if (weaponCaliberKey) {
    wrap.appendChild(createAmmoChipGroup(`Passend für ${weaponCaliber}`, matching, currentLower, {
      highlight: true,
      emptyText: `Noch keine Munition im Kaliber ${weaponCaliber} angelegt.`
    }));

    if (others.length > 0) {
      const selectedInOthers = others.some(a => a.name.toLowerCase() === currentLower);
      const details = document.createElement('details');
      details.className = 'group rounded-xl border border-white/10 bg-tactical-950/50';
      details.open = store.ammoOthersExpanded || matching.length === 0 || selectedInOthers;

      const summary = document.createElement('summary');
      summary.className = 'cursor-pointer select-none px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200';
      summary.textContent = `Andere Kaliber (${others.length})`;
      details.appendChild(summary);

      const inner = document.createElement('div');
      inner.className = 'px-3 pb-3 space-y-2.5';
      groupAmmoByCaliber(others).forEach(g => {
        inner.appendChild(createAmmoChipGroup(g.caliber, g.items, currentLower, { dimmed: true }));
      });
      details.appendChild(inner);
      details.addEventListener('toggle', () => { store.ammoOthersExpanded = details.open; });
      wrap.appendChild(details);
    }
  } else {
    groupAmmoByCaliber(sorted).forEach(g => {
      wrap.appendChild(createAmmoChipGroup(g.caliber, g.items, currentLower));
    });
    const hint = document.createElement('p');
    hint.className = 'text-[11px] text-slate-500';
    hint.textContent = 'Tipp: Hinterlege bei der Waffe (Stammdaten) ein Kaliber – dann wird passende Munition zuerst angezeigt.';
    wrap.appendChild(hint);
  }

  // --- Info & Kaliber-Warnung zur aktuell eingetragenen Munition ---
  const infoEl = document.getElementById('ammoSelectedInfo');
  const warnEl = document.getElementById('ammoCaliberWarning');
  const current = findAmmoByLabel(store.state.ammo);
  const hasText = Boolean((store.state.ammo || '').trim());

  if (current && current.remark) {
    infoEl.textContent = `Bemerkung: ${current.remark}`;
    infoEl.classList.remove('hidden');
  } else if (!current && hasText && store.customAmmo.length > 0) {
    infoEl.textContent = 'Freitext – nicht als Munitions-Datensatz gespeichert.';
    infoEl.classList.remove('hidden');
  } else {
    infoEl.textContent = '';
    infoEl.classList.add('hidden');
  }

  const currentKey = current ? normalizeCaliber(current.caliber) : '';
  if (current && weaponCaliberKey && currentKey && currentKey !== weaponCaliberKey) {
    warnEl.textContent = `⚠ Kaliber der Munition (${current.caliber}) passt nicht zur Waffe (${weaponCaliber}).`;
    warnEl.classList.remove('hidden');
  } else {
    warnEl.textContent = '';
    warnEl.classList.add('hidden');
  }
}

export function renderAmmoFormDatalists() {
  const calibers = new Map();
  const addCaliber = (c) => {
    const text = String(c || '').trim();
    const key = normalizeCaliber(text);
    if (key && !calibers.has(key)) calibers.set(key, text);
  };
  addCaliber(extractCaliberFromWeaponName(store.state.weaponName));
  store.customAmmo.forEach(a => addCaliber(a.caliber));
  store.customWeapons.forEach(w => addCaliber(extractCaliberFromWeaponName(w.name)));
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
      document.getElementById('inputAmmo').value = rec.name;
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
    const heading = document.createElement('div');
    heading.className = 'pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400';
    heading.textContent = g.caliber;
    wrap.appendChild(heading);
    g.items.forEach(a => wrap.appendChild(createMasterRow({
      title: a.name,
      subtitle: a.remark,
      onEdit: () => openAmmoForm(a.id),
      onRemove: () => confirmRemoveAmmo(a.id)
    })));
  });
}
