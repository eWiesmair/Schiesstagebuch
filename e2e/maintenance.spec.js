import { createNewEditorState } from '../src/js/core/model.js';
import { editItem, expect, goHome, openItem, test, visible } from './helpers.js';

// Wartung der Waffe: Schüsse seit der letzten Reinigung je Kaliber, Hinweis (Waffe, Startseite, Symbol im App-Kopf)
const dayAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const german = (iso) => iso.split('-').reverse().join('.');

// Einträge ohne Ablauf, Schusszahl von Hand (wie nach einem IPSC-Tag); shots '' = keine Zahl
const entry = (id, ago, weaponCaliber, shots, rest = {}) => ({
  ...createNewEditorState({ weaponId: 'w1', weaponName: 'Testpistole', weaponCaliber, withFormat: false, shotCount: shots, ...rest }),
  id, date: dayAgo(ago), createdAt: `${dayAgo(ago)}T10:00:00.000Z`, updatedAt: `${dayAgo(ago)}T10:00:00.000Z`
});
const SESSIONS = [
  entry('a', 40, '9×19', 300), entry('b', 30, '9×19', 150), entry('c', 20, '9×19', 200), entry('d', 10, '9×19', ''),
  entry('e', 5, '.22 lr', 80), entry('f', 4, '9×19', '', { sessionType: 'dryfire', withFormat: true })
];
const WEAPONS = [{ id: 'w1', name: 'Testpistole', icon: 'pistol', calibers: ['9×19', '.22 lr'] }, { id: 'w2', name: 'Zweitwaffe', icon: 'pistol', calibers: ['.45 ACP'] }];

async function seed(page, weapons = WEAPONS) {
  await page.evaluate(([sessions, value]) => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction(['sessions', 'meta'], 'readwrite');
      sessions.forEach(s => tx.objectStore('sessions').put(s));
      tx.objectStore('meta').put({ key: 'customWeapons', value });
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), [SESSIONS, weapons]);
  await page.reload();
  await visible(page, 'viewHome');
}

async function openWeapons(page) {
  await page.click('#homeTileMaster');
  if (await page.locator('#weaponList').isHidden()) await page.click('#masterWeapons .collapse-toggle');
}

const tile = (page, caliber) => page.locator(`#maintenanceCounters [data-caliber="${caliber}"]`);
const hint = (page) => page.locator('#headerHint-cleaning');

async function addMaintenance(page, { type = 'Reinigung', caliber = 'Alle Kaliber', ago = 0, note = '' }) {
  await page.click('#btnMaintenanceAdd');
  await visible(page, 'maintenanceModal');
  await page.locator('#maintenanceTypes button', { hasText: type }).click();
  await page.locator('#maintenanceCalibers button', { hasText: caliber }).click();
  await page.fill('#maintenanceDate', dayAgo(ago));
  await page.fill('#maintenanceNote', note);
  await page.click('#btnMaintenanceSave');
  await expect(page.locator('#maintenanceModal')).toBeHidden();
}

test('Wartung eintragen: Schüsse seither je Kaliber, Hinweis erscheint und verschwindet nach der Reinigung', async ({ page }) => {
  await seed(page);
  await openWeapons(page);
  await editItem(page, 'weaponList', 'Testpistole');
  await page.fill('#weaponFormCleanShots', '1,5');
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#weaponFormError')).toContainText('ganze Zahl');
  await page.fill('#weaponFormCleanShots', '300');
  await page.fill('#weaponShotsBefore-0', '1.200');
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#maintenanceCard')).toContainText('Noch keine Reinigung eingetragen');
  await expect(page.locator('#maintenanceCard')).toContainText('Gesamt: 9×19 ca. 1.850 Schuss (davon 1.200 vor der App) · .22 lr ca. 80 Schuss');
  await expect(page.locator('#maintenanceCard')).toContainText('Hinweis nach 300 Schuss, je Kaliber');
  await expect(hint(page)).toBeHidden(); // ohne eingetragene Reinigung kein Hinweis

  await addMaintenance(page, { ago: 35 });
  await expect(tile(page, '9×19')).toContainText('ca. 350 Schuss');
  await expect(tile(page, '9×19')).toContainText('3 Einträge · 5 Wochen');
  await expect(tile(page, '9×19')).toContainText('davon 1 ohne Schusszahl');
  await expect(tile(page, '.22 lr')).toContainText('ca. 80 Schuss');
  await visible(page, 'maintenanceDue');
  await expect(hint(page)).toBeVisible();

  // Teiletausch setzt den Zähler nicht zurück, zeigt aber die Schüsse seither
  await addMaintenance(page, { type: 'Teil getauscht', caliber: '9×19', ago: 25, note: 'Schlagfeder' });
  const history = page.locator('#maintenanceHistory button');
  await expect(history.first()).toContainText(`${german(dayAgo(25))} · 9×19 · Schlagfeder`);
  await expect(history.first()).toContainText('ca. 200');
  await visible(page, 'maintenanceDue');

  // Startseite und Neustart: Hinweis bleibt; das Symbol führt zur Waffe
  await page.reload();
  await expect(page.locator('#homeMasterBadge')).toHaveText('⚠ Reinigung');
  await expect(hint(page)).toHaveAttribute('aria-label', 'Reinigung fällig: Testpistole');
  await hint(page).click();
  await expect(page.locator('#itemTitle')).toHaveText('Testpistole');
  await addMaintenance(page, { caliber: '9×19' });
  await expect(tile(page, '9×19')).toContainText('0 Schuss');
  await expect(tile(page, '9×19')).toContainText('heute');
  await expect(page.locator('#maintenanceDue')).toHaveCount(0);
  await expect(hint(page)).toBeHidden();
  await goHome(page);
  await expect(page.locator('#homeMasterBadge')).toBeHidden();
});

test('Wartung bearbeiten, löschen und zurückholen; Waffe bearbeiten behält die Wartung', async ({ page }) => {
  await seed(page, [{ ...WEAPONS[0], cleanAfterShots: 300, maintenance: [{ id: 'm1', date: dayAgo(35), type: 'cleaning', caliber: '', note: '' }] }]);
  await openWeapons(page);
  await expect(page.locator('#weaponList')).toContainText('⚠ Reinigung fällig');
  await openItem(page, 'weaponList', 'Testpistole');
  await page.click('#maintenanceHistory button');
  await expect(page.locator('#maintenanceModalTitle')).toHaveText('Wartung bearbeiten');
  await page.fill('#maintenanceDate', dayAgo(-1));
  await page.click('#btnMaintenanceSave');
  await expect(page.locator('#maintenanceError')).toContainText('Zukunft');
  await page.fill('#maintenanceDate', dayAgo(30)); // der Eintrag vom selben Tag zählt als davor
  await page.click('#btnMaintenanceSave');
  await expect(tile(page, '9×19')).toContainText('ca. 200 Schuss');
  await expect(hint(page)).toBeHidden();

  await page.click('#btnItemEdit');
  await expect(page.locator('#weaponFormCleanShots')).toHaveValue('300');
  await page.fill('#weaponFormCleanShots', '200');
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#maintenanceHistory button')).toHaveCount(1);
  await expect(hint(page)).toBeVisible();

  await page.click('#maintenanceHistory button');
  await page.click('#btnMaintenanceDelete');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#maintenanceHistory')).toHaveCount(0);
  await expect(hint(page)).toBeHidden();
  await page.click('#toastAction');
  await expect(page.locator('#maintenanceHistory button')).toHaveCount(1);
  await expect(hint(page)).toBeVisible();
});

test('Symbol im App-Kopf: mehrere Waffen führen zur Liste; ungespeichertes Formular fragt erst nach', async ({ page }) => {
  const due = { cleanAfterMonths: 1, maintenance: [{ id: 'm1', date: dayAgo(70), type: 'cleaning', caliber: '', note: '' }] };
  await seed(page, WEAPONS.map(w => ({ ...w, ...due })));
  await expect(page.locator('#homeMasterBadge')).toHaveText('⚠ 2 Reinigungen');
  await expect(hint(page)).toHaveText(''); // nur das Symbol, keine Zahl (Nutzer 2026-12-25)
  await expect(hint(page)).toHaveAttribute('title', 'Reinigung fällig: Testpistole, Zweitwaffe');
  await hint(page).click();
  await visible(page, 'weaponList');
  await editItem(page, 'weaponList', 'Zweitwaffe');
  await page.fill('#weaponFormName', 'Geändert');
  await hint(page).click();
  await expect(page.locator('#confirmTitle')).toHaveText('Änderungen verwerfen?');
  await page.click('#btnConfirmCancel');
  await expect(page.locator('#weaponFormName')).toHaveValue('Geändert');
  await hint(page).click();
  await page.click('#btnConfirmOk');
  await visible(page, 'weaponList');
  await expect(page.locator('#weaponList')).toContainText('Zweitwaffe');
});
