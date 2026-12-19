import { expect, test, visible } from './helpers.js';

// Diese Tests bauen auf den eingebauten Standard-Wertungsmodi und -Scheiben auf (neue App startet ohne)
test.use({ masterData: 'defaults' });

async function openMaster(page) {
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
}

test('Stammdaten: Waffe mit zwei Kalibern anlegen und im Setup auswählen', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await visible(page, 'weaponForm');
  await page.fill('#weaponFormName', 'Testpistole');
  for (const caliber of ['9×19', '.22lr']) {
    await page.fill('#weaponFormCaliber', caliber);
    await page.click('#btnWeaponAddCaliber');
  }
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#weaponForm')).toBeHidden();
  await expect(page.locator('#weaponList')).toContainText('Testpistole');

  await page.click('#btnHeaderHome');
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  const option = page.locator('#selectWeapon option', { hasText: 'Testpistole' });
  await expect(option).toHaveCount(1);
  await page.selectOption('#selectWeapon', await option.getAttribute('value'));
  await expect(page.locator('#weaponCaliberChips')).toContainText('.22lr');
});

test('Stammdaten: Munition, Schießstand und Wertungsmodus anlegen', async ({ page }) => {
  await openMaster(page);

  await page.click('#btnNewAmmo');
  await page.fill('#ammoFormManufacturer', 'Testhersteller');
  await page.fill('#ammoFormCaliber', '9×19');
  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#ammoList')).toContainText('Testhersteller');

  await page.click('#btnNewRange');
  await page.fill('#rangeFormName', 'Teststand Nord');
  await page.fill('#rangeFormCity', 'Linz');
  await page.locator('#rangeFormDistances input[type="checkbox"]').first().check();
  await page.click('#btnRangeFormSave');
  await expect(page.locator('#rangeList')).toContainText('Teststand Nord');

  await page.click('#btnNewProfile');
  await page.fill('#profileFormName', 'Testwertung');
  await page.click('#btnProfileFormSave');
  await expect(page.locator('#profileList')).toContainText('Testwertung');

  await page.reload();
  await page.click('#homeTileMaster');
  for (const [list, text] of [['ammoList', 'Testhersteller'], ['rangeList', 'Teststand Nord'], ['profileList', 'Testwertung']]) {
    await expect(page.locator(`#${list}`)).toContainText(text);
  }
});

test('Stammdaten: Vorschläge stehen als Liste unter dem Feld (keine Datalist), Escape schließt erst die Liste', async ({ page }) => {
  await openMaster(page);
  await expect(page.locator('input[list]')).toHaveCount(0);
  await page.click('#btnNewAmmo');
  const list = page.locator('#suggestList');
  await expect(list).toHaveCount(0); // Fokus beim Öffnen allein öffnet keine Liste

  const maker = page.locator('#ammoFormManufacturer');
  await maker.click();
  await maker.pressSequentially('p');
  await expect(page.locator('#ammoFormManufacturer + #suggestList')).toBeVisible();
  await expect(list.getByRole('option').first()).toHaveText('PMC');
  await list.getByRole('option', { name: 'Prvi Partizan' }).click();
  await expect(maker).toHaveValue('Prvi Partizan');
  await expect(list).toHaveCount(0);
  await expect(maker).toBeFocused();

  // Tastatur: Pfeil runter + Enter übernimmt, statt das Formular zu speichern
  const caliber = page.locator('#ammoFormCaliber');
  await caliber.click();
  await caliber.pressSequentially('.22');
  await caliber.press('ArrowDown');
  await caliber.press('Enter');
  await expect(caliber).toHaveValue('.22lr');
  await visible(page, 'ammoForm');

  // Escape: zuerst nur die Liste, dann das Formular (leeres Feld + Pfeil runter: die ersten Vorschläge)
  await caliber.fill('');
  await page.click('#ammoFormProduct');
  await expect(list).toHaveCount(0);
  await caliber.focus();
  await caliber.press('ArrowDown');
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await visible(page, 'ammoForm');
  await page.keyboard.press('Escape');
  await expect(page.locator('#ammoForm')).toBeHidden();
});

test('Stammdaten: Waffen-Kaliber – Vorschlagsliste unter der ganzen Zeile', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  const cal = page.locator('#weaponFormCaliber');
  await cal.click();
  await cal.pressSequentially('9×');
  const list = page.locator('#suggestList');
  await expect(list).toBeVisible();
  // steht nicht in der Zeile neben dem „+“-Knopf, sondern darunter
  await expect(page.locator('#weaponFormCaliber ~ #suggestList')).toHaveCount(0);
  await list.getByRole('option', { name: '9×21' }).click();
  await expect(cal).toHaveValue('9×21');
});

test('Stammdaten: Pflichtfeld-Fehler und Abbrechen', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await page.click('#btnWeaponFormSave');
  await visible(page, 'weaponFormError');
  await page.click('#btnWeaponFormCancel');
  await expect(page.locator('#weaponForm')).toBeHidden();
});

test('Stammdaten: Escape schließt das offene Formular', async ({ page }) => {
  await openMaster(page);
  for (const [button, form] of [['btnNewWeapon', 'weaponForm'], ['btnNewRange', 'rangeForm'], ['btnNewProfile', 'profileForm'],
    ['btnNewClub', 'clubForm'], ['btnEditShooter', 'shooterForm'], ['btnNewAmmo', 'ammoForm'], ['btnNewTarget', 'targetForm']]) {
    await page.click(`#${button}`);
    await visible(page, form);
    await page.keyboard.press('Escape');
    await expect(page.locator(`#${form}`)).toBeHidden();
  }
});

test('Escape schließt nur das oberste Fenster: Rückfrage zu, Formular bleibt offen', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Escape-Test');
  await page.click('[data-weapon-type="precision"]');
  await page.click('#btnWeaponFormSave');
  await page.click('#weaponList button[aria-label="Escape-Test bearbeiten"]');
  await visible(page, 'weaponForm');
  await page.click('#weaponList button[aria-label="Escape-Test löschen"]');
  await visible(page, 'confirmModal');
  await page.keyboard.press('Escape');
  await expect(page.locator('#confirmModal')).toBeHidden();
  await visible(page, 'weaponForm');
  await expect(page.locator('#weaponList')).toContainText('Escape-Test');
  await page.keyboard.press('Escape');
  await expect(page.locator('#weaponForm')).toBeHidden();
});

test('Stammdaten: Waffe bearbeiten und löschen', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Altname');
  await page.click('[data-weapon-type="precision"]');
  await page.click('#btnWeaponFormSave');

  await page.click('#weaponList button[aria-label="Altname bearbeiten"]');
  await expect(page.locator('#weaponFormName')).toHaveValue('Altname');
  await page.fill('#weaponFormName', 'Neuname');
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#weaponList')).toContainText('Neuname');
  await expect(page.locator('#weaponList')).not.toContainText('Altname');

  await page.click('#weaponList button[aria-label="Neuname löschen"]');
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmMessage')).toContainText('Danach kurz rückgängig machbar.');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#weaponList')).not.toContainText('Neuname');

  // Rückgängig im Hinweis stellt die Waffe wieder her (auch nach Neuladen)
  await expect(page.locator('#toastText')).toHaveText('Waffe gelöscht');
  await page.click('#toastAction');
  await expect(page.locator('#toastText')).toHaveText('Waffe wiederhergestellt');
  await expect(page.locator('#weaponList')).toContainText('Neuname');
  await page.reload();
  await openMaster(page);
  await expect(page.locator('#weaponList')).toContainText('Neuname');
});

test('Stammdaten: Verein löschen mit Rückfrage und Rückgängig', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewClub');
  await page.fill('#clubFormName', 'Testverein');
  await page.click('#btnClubFormSave');
  await expect(page.locator('#clubList')).toContainText('Testverein');
  await page.click('#clubList button[aria-label="Testverein löschen"]');
  await expect(page.locator('#confirmTitle')).toHaveText('Verein löschen?');
  await expect(page.locator('#confirmMessage')).toHaveText('„Testverein“ löschen? Danach kurz rückgängig machbar.');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#clubList')).not.toContainText('Testverein');
  await page.click('#toastAction');
  await expect(page.locator('#clubList')).toContainText('Testverein');
});

test('Stammdaten: IPSC-Wertungsmodus mit Öffnungszeiten-Stand', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewProfile');
  await page.fill('#profileFormName', 'IPSC Major Test');
  await page.click('[data-profile-mode="ipsc-major"]');
  await page.click('#btnProfileFormSave');
  await expect(page.locator('#profileList')).toContainText('IPSC Major Test');

  await page.click('#btnNewRange');
  await page.fill('#rangeFormName', 'Stand mit Zeiten');
  const monday = page.locator('#rangeFormHours > *').first();
  await monday.locator('.range-day-cb').check();
  await expect(monday.locator('input[type="time"]').first()).toBeEnabled();
  await monday.locator('input[type="time"]').first().fill('09:00');
  await monday.locator('input[type="time"]').last().fill('18:00');
  await page.click('#btnRangeFormSave');
  await expect(page.locator('#rangeList')).toContainText('09:00');
});

test('Setup: Sprung zu den Stammdaten', async ({ page }) => {
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await page.locator('[data-goto-master="ranges"]').first().click();
  await visible(page, 'viewMaster');
  await visible(page, 'masterRanges');
});

test('Stammdaten: Bereiche sind zugeklappt und lassen sich auf- und zuklappen', async ({ page }) => {
  await openMaster(page);
  const sections = ['masterWeapons', 'masterAmmo', 'masterTargets', 'masterProfiles', 'masterShooter', 'masterClubs', 'masterRanges'];
  for (const id of sections) {
    await expect(page.locator(`#${id} .collapse-toggle`)).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator(`#${id}Body`)).toBeHidden();
  }
  await expect(page.locator('#masterWeapons .collapse-summary')).toHaveText('0');
  await expect(page.locator('#masterShooter .collapse-summary')).toHaveText('leer');

  // Kopf antippen klappt auf und wieder zu
  await page.click('#masterRanges .collapse-toggle');
  await expect(page.locator('#masterRanges .collapse-toggle')).toHaveAttribute('aria-expanded', 'true');
  await visible(page, 'rangeList');
  await page.click('#masterRanges .collapse-toggle');
  await expect(page.locator('#masterRangesBody')).toBeHidden();

  // „+ Neu“ klappt den Bereich automatisch auf; Anzahl im Kopf folgt
  await page.click('#btnNewWeapon');
  await visible(page, 'weaponForm');
  await page.fill('#weaponFormName', 'Klapppistole');
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#masterWeapons .collapse-summary')).toHaveText('1');
  await expect(page.locator('#masterAmmoBody')).toBeHidden();

  // Sprung aus dem Eintrag öffnet den passenden Bereich
  await page.click('#btnHeaderHome');
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await page.click('[data-goto-master="ranges"]');
  await visible(page, 'viewMaster');
  await visible(page, 'masterRangesBody');
});

test('Stammdaten: Wertungsmodus wählt eine Scheibe, Setup zeigt sie (ohne Höchstwert-Eingabe)', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewProfile');
  await page.fill('#profileFormName', 'LP 1–12');
  await expect(page.locator('#profileFormTarget')).toBeEnabled();
  await expect(page.locator('#profileFormTarget option')).toHaveCount(8); // alle Scheiben aus den Stammdaten
  await page.selectOption('#profileFormTarget', 'tg_lp_12');
  await expect(page.locator('#profileFormTargetHint')).toContainText('Höchstwert 12');
  await expect(page.locator('#profileFormTargetPreview svg')).toHaveCount(1);
  await page.click('[data-profile-mode="ipsc-minor"]');
  await expect(page.locator('#profileFormTargetWrap')).toBeVisible(); // ausgegraut statt ausgeblendet
  await expect(page.locator('#profileFormTarget')).toBeDisabled();
  await expect(page.locator('#profileFormTargetHint')).toHaveText('nur bei Ringwertung');
  await page.click('[data-profile-mode="rings"]');
  await page.click('#btnProfileFormSave');
  await expect(page.locator('#profileList')).toContainText('Ringe/Punkte • Zielscheibe • Luftpistole 1–12');

  // Verwendete Scheibe lässt sich nicht löschen
  await page.click('#masterTargets .collapse-toggle');
  await page.click('#targetList button[aria-label="Luftpistole 1–12 löschen"]');
  await expect(page.locator('#toastInner')).toContainText('„Luftpistole 1–12“ wird noch verwendet: Wertungsmodus „LP 1–12“');
  await expect(page.locator('#confirmModal')).toBeHidden();

  await page.click('#btnHeaderHome');
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#inputRingMax')).toHaveCount(0);
  await expect(page.locator('#sessionTargetName')).toHaveText('Scheibe: Präzision 1–10 + X');
  const option = page.locator('#selectScoringProfile option', { hasText: 'LP 1–12' });
  await page.selectOption('#selectScoringProfile', await option.getAttribute('value'));
  await expect(page.locator('#sessionTargetName')).toHaveText('Scheibe: Luftpistole 1–12');
  await expect(page.locator('#sessionTargetHint')).toContainText('Höchstwert 12');
  await page.click('#tabBtnHits');
  await expect(page.locator('#uiRoundRow_0')).toBeVisible();
  await expect(page.locator('#keypadGrid')).toContainText('12');
  // Wertung „höchster Ring + 1“: kein X im Tastenfeld, auch nicht per Tastatur
  await expect(page.locator('#keypadGrid button', { hasText: /^X$/ })).toHaveCount(0);
  await expect(page.locator('#keypadGrid button')).toHaveCount(14); // 12 … 0 + N/A
  await page.locator('#uiRoundRow_0 button').nth(1).click();
  await page.keyboard.press('x');
  await expect(page.locator('#uiRoundRow_0 button').nth(1)).toHaveText('–');
});

test('Stammdaten: Scheiben – Vorlagen mit Bild, neue Scheibe aus Vorlage, ohne Maße', async ({ page }) => {
  await openMaster(page);
  await expect(page.locator('#masterTargets .collapse-summary')).toHaveText('8');
  await page.click('#masterTargets .collapse-toggle');
  await visible(page, 'targetList');
  await expect(page.locator('#targetList')).toContainText('Präzision 1–10 + X');
  await expect(page.locator('#targetList')).toContainText('Wertung 1–11 + X · Ø 120 mm, Ringbreite 5 mm');
  await expect(page.locator('#targetList svg')).toHaveCount(8); // Bild je Scheibe

  // Neue Scheibe aus Vorlage „Schnellfeuer 1–11“, eigener Name
  await page.click('#btnNewTarget');
  await visible(page, 'targetForm');
  await page.fill('#targetFormName', 'Duell Verein');
  await page.selectOption('#targetFormTemplate', 'tg_duel_11');
  await expect(page.locator('#targetFormName')).toHaveValue('Duell Verein');
  await expect(page.locator('#targetFormTopDiameter')).toHaveValue('100');
  await expect(page.locator('#targetFormSummary')).toContainText('Wertung 1–11');
  await expect(page.locator('#targetFormPreview svg')).toHaveCount(1);
  // Wertung der Innenzone umstellen → Höchstwert 10
  await page.click('[data-inner-scoring="x"]');
  await expect(page.locator('#targetFormSummary')).toContainText('Wertung 1–10 + X');
  await expect(page.locator('#targetFormSummary')).toContainText('Höchstwert 10');
  await page.click('#btnTargetFormSave');
  await expect(page.locator('#targetForm')).toBeHidden();
  await expect(page.locator('#masterTargets .collapse-summary')).toHaveText('9');
  await expect(page.locator('#targetList')).toContainText('Duell Verein');

  // Ohne Maße: nur Höchstwert
  await page.click('#btnNewTarget');
  await page.fill('#targetFormName', 'Wildscheibe 0–5');
  await page.uncheck('#targetFormScaled', { force: true });
  await visible(page, 'targetFormRingMax');
  await page.fill('#targetFormRingMax', '5');
  await expect(page.locator('#targetFormSummary')).toContainText('Wertung 0–5 · ohne Maße');
  await page.click('#btnTargetFormSave');
  await expect(page.locator('#targetList')).toContainText('Wildscheibe 0–5');

  // Bleibt nach Neuladen erhalten
  await page.reload();
  await openMaster(page);
  await expect(page.locator('#masterTargets .collapse-summary')).toHaveText('10');
});

test('Stammdaten: Einträge alphanumerisch sortiert (Vereine, Stände, Wertungen, Scheiben, Waffen je Art)', async ({ page }) => {
  await openMaster(page);
  const titles = (list) => page.locator(`#${list} > div > div.min-w-0 > div:first-child`);

  for (const name of ['P10', 'p2', 'Glock 17']) {
    await page.click('#btnNewWeapon');
    await page.fill('#weaponFormName', name);
    await page.click('#btnWeaponFormSave');
  }
  await expect(titles('weaponList')).toHaveText(['Glock 17', 'p2', 'P10']);

  for (const name of ['Stand 10', 'Stand 9', 'Alpen']) {
    await page.click('#btnNewRange');
    await page.fill('#rangeFormName', name);
    await page.click('#btnRangeFormSave');
  }
  await expect(titles('rangeList')).toHaveText(['Alpen', 'Stand 9', 'Stand 10']);

  for (const name of ['SV 12', 'sv 3', 'Adler']) {
    await page.click('#btnNewClub');
    await page.fill('#clubFormName', name);
    await page.click('#btnClubFormSave');
  }
  await expect(titles('clubList')).toHaveText(['Adler', 'sv 3', 'SV 12']);

  // Vorlagen und Standard-Wertungsmodi stehen ebenfalls sortiert
  await expect(titles('targetList')).toHaveText([
    'Luftpistole 1–11 + X', 'Luftpistole 1–12', 'Luftpistole 10 m (ISSF) 1–10 + X',
    'Präzision 1–10 + X', 'Präzision 1–11', 'Ringe 0–10 (ohne Maße)', 'Schnellfeuer 1–10 + X', 'Schnellfeuer 1–11'
  ]);
  await expect(titles('profileList')).toHaveText([/^Fallscheiben/, /^IPSC Minor/, /^Ringwertung/]);
  await expect(page.locator('#selectScoringProfile option')).toHaveText(['Fallscheiben', 'IPSC Minor', 'Ringwertung']);
});
