import { backToList, editItem, expect, goHome, openFeature, openItem, openSettingsPage, test, visible } from './helpers.js';

// Stammdaten Absehen (Nutzer 2026-12-31, E1–E5 A): eigene Liste, mehrfach verwendbar, aus Bausteinen gezeichnet;
// eingebaute bleiben fest. Alle Werte erfunden.

const NAME = 'Muster MR-2';

async function openMaster(page) {
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureBallistics');
  await page.locator('#toggleBallistics').check({ force: true });
  await goHome(page);
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
}
async function openSection(page, id) {
  if (await page.locator(`#${id}Body`).isHidden()) await page.click(`#${id} .collapse-toggle`);
  await visible(page, `${id}Body`);
}
const fill = async (page, values) => { for (const [key, value] of Object.entries(values)) await page.fill(`#reticleForm${key}`, value); };
const meta = (page, key) => page.evaluate(k => new Promise((resolve) => {
  indexedDB.open('SchiessTagebuchDB').onsuccess = (e) => {
    const req = e.target.result.transaction('meta').objectStore('meta').get(k);
    req.onsuccess = () => { e.target.result.close(); resolve(req.result ? req.result.value : null); };
  };
}), key);

async function newOptic(page, name, { reticleName = '', reticle = '' } = {}) {
  await openSection(page, 'masterOptics');
  await page.click('#btnNewOptic');
  await page.fill('#opticFormName', name);
  await page.selectOption('#opticFormPlane', 'ffp');
  await page.fill('#opticFormClick', '0,1');
  await page.locator('#opticFormCaps').check();
  if (reticle) await page.selectOption('#opticFormReticle', { label: reticle });
  else if (reticleName) await page.fill('#opticFormReticleName', reticleName);
  await page.click('#btnOpticFormSave');
  await expect(page.locator('#itemTitle')).toHaveText(name);
  await backToList(page);
}

async function newReticle(page) {
  await openSection(page, 'masterReticles');
  await page.click('#btnNewReticle');
  await visible(page, 'reticleForm');
  await fill(page, { Name: NAME, Maker: 'Beispiel', Step: '1', Down: '10', LabelStep: '2', SideStep: '1', Side: '8', SideFine: '0,5', SideFineFrom: '4', WindRows: '1–2: 1–2; 3–4: 1–3', WindDot: '0,1', Dot: '0,15' });
}

test('Ohne Ballistik kein Abschnitt; anlegen mit Vorschau, Fehler nennen, bleibt nach Neuladen, Escape fragt nach', async ({ page }) => {
  await page.click('#homeTileMaster');
  await expect(page.locator('#masterReticles')).toBeHidden();
  await goHome(page);
  await openMaster(page);
  await openSection(page, 'masterReticles');
  await expect(page.locator('#masterReticles .collapse-summary')).toHaveText('4'); // eingebaute
  await expect(page.locator('#reticleList')).toContainText('Noch keine eigenen Absehen');

  await page.click('#btnNewReticle');
  await expect(page.locator('#reticleFormPreview')).toContainText('Vorschau erscheint');
  await page.click('#btnReticleFormSave');
  await expect(page.locator('#reticleFormError')).toHaveText('Bitte gib einen Namen an.');
  await fill(page, { Name: NAME, Step: '1' });
  await page.click('#btnReticleFormSave');
  await expect(page.locator('#reticleFormError')).toContainText('Strichskala Höhe');
  await fill(page, { Down: '10', WindRows: '1–2 1–2' });
  await page.click('#btnReticleFormSave');
  await expect(page.locator('#reticleFormError')).toContainText('Windpunkte: „1–2 1–2“ ist nicht lesbar');
  await fill(page, { WindRows: '1–2: 1–2' });
  await expect(page.locator('#reticleFormError')).toBeHidden();
  // Vorschau zeichnet mit: zwei Reihen mit je vier Punkten; bleibt beim Blättern sichtbar und verdeckt das aktive Feld nicht
  await expect(page.locator('#reticleFormPreview svg[data-kind="own"] circle[cy="2"]')).toHaveCount(4);
  await page.locator('#reticleFormPostWidth').focus();
  await expect(page.locator('#reticleFormPreview')).toBeInViewport();
  const covered = await page.evaluate(() => document.getElementById('reticleFormPostWidth').getBoundingClientRect().top < document.getElementById('reticleFormPreviewBox').getBoundingClientRect().bottom);
  expect(covered).toBe(false);
  await page.selectOption('#reticleFormUnit', 'moa');
  await expect(page.locator('#reticleForm .reticle-unit-suffix').first()).toHaveText('MOA');
  await page.selectOption('#reticleFormUnit', 'mrad');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#confirmTitle')).toHaveText('Änderungen verwerfen?');
  await page.click('#btnConfirmCancel');
  await page.click('#btnReticleFormSave');
  await expect(page.locator('#itemTitle')).toHaveText(NAME);
  await expect(page.locator('#itemFacts')).toContainText('1–2: 1–2');
  await expect(page.locator('#itemFacts')).toContainText('ungeprüft');

  await expect.poll(async () => ((await meta(page, 'customReticles')) || []).length).toBe(1);
  await page.reload();
  await page.click('#homeTileMaster');
  await openSection(page, 'masterReticles');
  await expect(page.locator('#masterReticles .collapse-summary')).toHaveText('5');
  await editItem(page, 'reticleList', NAME);
  await expect(page.locator('#reticleFormWindRows')).toHaveValue('1–2: 1–2');
});

test('Optiken: mit dem Namen verknüpfen, auswählen, umbenennen, löschen nennt sie, Rückgängig stellt die Verknüpfung her', async ({ page }) => {
  await openMaster(page);
  await newOptic(page, 'Testoptik A', { reticleName: 'muster mr2' }); // nur der Name, andere Schreibweise
  await newReticle(page);
  await page.click('#btnReticleFormSave');
  await expect(page.locator('#toast')).toContainText('angelegt und mit 1 Optik verknüpft');
  await backToList(page);
  await newOptic(page, 'Testoptik B', { reticle: `${NAME} (Beispiel)` });
  const row = page.locator('#reticleList > *', { hasText: NAME });
  await openSection(page, 'masterReticles');
  await expect(row).toContainText('in 2 Optiken · mrad · Skala bis 10');
  await expect(row).toContainText('ungeprüft');

  // Umbenennen und als geprüft kennzeichnen
  await editItem(page, 'reticleList', NAME);
  await page.fill('#reticleFormName', 'Muster MR-3');
  await page.locator('#reticleFormVerified').check();
  await page.click('#btnReticleFormSave');
  await expect(page.locator('#itemTitle')).toHaveText('Muster MR-3');
  await page.click('#itemUsage .collapse-toggle');
  await expect(page.locator('#itemUsage')).toContainText('Testoptik A');
  await expect(page.locator('#itemUsage')).toContainText('Testoptik B');
  await expect.poll(async () => (await meta(page, 'customOptics')).map(o => o.reticleName)).toEqual(['Muster MR-3', 'Muster MR-3']);

  await page.click('#btnItemDelete');
  await expect(page.locator('#confirmMessage')).toContainText('Verwendet in Optiken „Testoptik A“, „Testoptik B“. Dort bleibt nur der Name stehen.');
  await page.click('#btnConfirmOk');
  await openSection(page, 'masterOptics');
  await expect(page.locator('#opticList')).toContainText('Muster MR-3');
  await page.click('#toast button');
  await openSection(page, 'masterReticles');
  await expect(page.locator('#reticleList')).toContainText('in 2 Optiken');
  await openItem(page, 'opticList', 'Testoptik B');
  await expect(page.locator('#itemFacts')).toContainText('Muster MR-3 (Beispiel)');
  await expect(page.locator('#itemExtra svg[data-kind="own"]')).toBeVisible();
});

test('Eingebautes Absehen: fest, „Als Kopie bearbeiten“ legt ein eigenes an', async ({ page }) => {
  await openMaster(page);
  await openSection(page, 'masterReticles');
  await openItem(page, 'reticleList', 'VPA-2 MIL');
  await expect(page.locator('#btnItemDelete')).toBeHidden();
  await expect(page.locator('#btnItemEdit')).toHaveText('Als Kopie bearbeiten');
  await page.click('#btnItemEdit');
  await expect(page.locator('#itemTitle')).toHaveText('Neues Absehen');
  await expect(page.locator('#reticleFormName')).toHaveValue('VPA-2 MIL (Kopie)');
  await expect(page.locator('#reticleFormStep')).toHaveValue('0,5');
  await expect(page.locator('#reticleFormWindRows')).toHaveValue(/^1: 1; 3: 1–2/);
  await page.fill('#reticleFormName', 'VPA-2 MIL');
  await page.click('#btnReticleFormSave');
  await expect(page.locator('#reticleFormError')).toContainText('fest in der App');
  await page.fill('#reticleFormName', 'Eigenes VPA');
  await page.click('#btnReticleFormSave');
  await expect(page.locator('#itemTitle')).toHaveText('Eigenes VPA');
  await expect(page.locator('#btnItemEdit')).toHaveText('Bearbeiten');
  await expect(page.locator('#btnItemDelete')).toBeVisible();
  await expect.poll(async () => ((await meta(page, 'customReticles')) || []).length).toBe(1);
});

test('Ballistik-Rechner: eigenes Absehen statt Hilfsraster, „Kombiniert“ auf dem Strich, „Absehen ungeprüft“ bis zum Häkchen', async ({ page }) => {
  await openMaster(page);
  await newReticle(page);
  await page.click('#btnReticleFormSave');
  await backToList(page);
  await newOptic(page, 'Testoptik A', { reticle: `${NAME} (Beispiel)` });
  await openSection(page, 'masterWeapons');
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Testbüchse');
  await page.fill('#weaponFormCaliber', '.22 lr');
  await page.click('#btnWeaponAddCaliber');
  await page.click('#btnWeaponFormSave');
  await backToList(page);
  await openSection(page, 'masterAmmo');
  await page.click('#btnNewAmmo');
  await page.fill('#ammoFormManufacturer', 'Testmarke');
  await page.fill('#ammoFormCaliber', '.22 lr');
  if (await page.locator('#ammoFormVelocity').isHidden()) await page.click('#ammoFormDetails summary');
  await page.fill('#ammoFormVelocity', '327');
  await page.selectOption('#ammoFormVelocityUnit', 'm/s');
  await page.selectOption('#ammoFormDrag', 'kk');
  await page.fill('#ammoFormBc', '0,12');
  await page.click('#btnAmmoFormSave');
  await backToList(page);
  await openSection(page, 'masterCombos');
  await page.click('#btnNewCombo');
  await page.fill('#comboFormSightHeight', '55');
  await page.fill('#comboFormZero', '50');
  await page.click('#btnComboFormSave');
  await goHome(page);
  await page.click('#homeTileBallistics');
  await page.fill('#balDistance', '100');
  await page.press('#balDistance', 'Enter');
  // Kappen und Haltemarken: Absehen voreingestellt, wie bei den eingebauten
  await expect(page.locator('#balMode [data-mode="reticle"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#balRetMini svg[data-kind="own"]')).toBeVisible();
  await expect(page.locator('#balRetName')).toHaveText(`Absehen ${NAME}`);
  await expect(page.locator('#btnBalRetUnverified')).toBeVisible();
  await page.click('#balMode [data-mode="combined"]');
  const y = Number(await page.locator('#balRetMini [data-mark="x"]').getAttribute('data-y'));
  expect(y).toBeGreaterThan(0);
  expect(y % 1).toBe(0); // nur ganze Striche vorhanden

  await page.click('#btnBalRetBig');
  await expect(page.locator('#balRetModalTitle')).toContainText('ungeprüft');
  await expect(page.locator('#balRetModalView [data-view]')).toHaveText(['Haltebereich', 'Gesamt']);
  await page.goBack();
  await page.click('#btnBalRetUnverified');
  await expect(page.locator('#itemTitle')).toHaveText(NAME);
  await page.click('#btnItemEdit');
  await page.locator('#reticleFormVerified').check();
  await page.click('#btnReticleFormSave');
  await page.click('#btnItemBack');
  await visible(page, 'viewBallistics');
  await expect(page.locator('#balRetName')).toHaveText(`Absehen ${NAME}`);
  await expect(page.locator('#btnBalRetUnverified')).toBeHidden();
});
