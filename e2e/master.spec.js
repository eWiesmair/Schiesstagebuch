import { backToList, editItem, expect, openItem, removeItem, test, visible } from './helpers.js';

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
  // Nach dem Speichern: Detailseite der neuen Waffe (Nutzer G2 A), Zurück zur Liste
  await expect(page.locator('#itemTitle')).toHaveText('Testpistole');
  await expect(page.locator('#itemFacts')).toContainText('9×19 · .22lr');
  await backToList(page);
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
  await backToList(page);
  await expect(page.locator('#ammoList')).toContainText('Testhersteller');

  await page.click('#btnNewRange');
  await page.fill('#rangeFormName', 'Teststand Nord');
  await page.fill('#rangeFormCity', 'Linz');
  await page.locator('#rangeFormDistances input[type="checkbox"]').first().check();
  await page.click('#btnRangeFormSave');
  await backToList(page);
  await expect(page.locator('#rangeList')).toContainText('Teststand Nord');

  await page.click('#btnNewProfile');
  await page.fill('#profileFormName', 'Testwertung');
  await page.press('#profileFormName', 'Enter'); // Enter speichert
  await expect(page.locator('#itemTitle')).toHaveText('Testwertung');
  await backToList(page);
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
  // Formular mit Eingaben: Escape fragt erst nach (Nutzer G3 A)
  await page.keyboard.press('Escape');
  await expect(page.locator('#confirmTitle')).toHaveText('Änderungen verwerfen?');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#ammoForm')).toBeHidden();
  await visible(page, 'viewMaster');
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

test('Stammdaten: Enter speichert in jedem Formular, im Kaliber-Feld fügt Enter erst das Kaliber hinzu', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Enter-Pistole');
  await page.fill('#weaponFormCaliber', '9×19');
  await page.press('#weaponFormCaliber', 'Enter');
  await expect(page.locator('#weaponFormCaliberChips')).toContainText('9×19');
  await visible(page, 'weaponForm');
  await page.press('#weaponFormCaliber', 'Enter'); // leeres Feld: speichern
  await expect(page.locator('#weaponForm')).toBeHidden();
  await expect(page.locator('#itemTitle')).toHaveText('Enter-Pistole');
  await backToList(page);

  await page.click('#btnNewClub');
  await page.fill('#clubFormName', 'SV Enter');
  await page.press('#clubFormCity', 'Enter');
  await expect(page.locator('#itemTitle')).toHaveText('SV Enter');
  await backToList(page);
  await expect(page.locator('#clubList')).toContainText('SV Enter');
});

test('Stammdaten: Pflichtfeld-Fehler und Abbrechen', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await page.click('#btnWeaponFormSave');
  await visible(page, 'weaponFormError');
  await page.click('#btnWeaponFormCancel'); // nichts eingegeben: ohne Rückfrage zurück zur Liste
  await expect(page.locator('#weaponForm')).toBeHidden();
  await visible(page, 'viewMaster');
});

test('Stammdaten: Escape schließt das offene Formular', async ({ page }) => {
  await openMaster(page);
  for (const [button, form] of [['btnNewWeapon', 'weaponForm'], ['btnNewRange', 'rangeForm'], ['btnNewProfile', 'profileForm'],
    ['btnNewClub', 'clubForm'], ['btnEditShooter', 'shooterForm'], ['btnNewAmmo', 'ammoForm'], ['btnNewTarget', 'targetForm']]) {
    await page.click(`#${button}`);
    await visible(page, form);
    await page.keyboard.press('Escape');
    await expect(page.locator(`#${form}`)).toBeHidden();
    await visible(page, 'viewMaster');
  }
});

test('Escape schließt nur das oberste Fenster: Rückfrage zu, Formular bleibt offen', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Escape-Test');
  await page.click('[data-weapon-type="precision"]');
  await page.click('#btnWeaponFormSave');
  await page.click('#btnItemEdit');
  await page.fill('#weaponFormName', 'Escape-Test geändert');
  await page.keyboard.press('Escape');
  await expect(page.locator('#confirmTitle')).toHaveText('Änderungen verwerfen?');
  await page.keyboard.press('Escape'); // schließt nur die Rückfrage
  await expect(page.locator('#confirmModal')).toBeHidden();
  await visible(page, 'weaponForm');
  await expect(page.locator('#weaponFormName')).toHaveValue('Escape-Test geändert');
  await page.keyboard.press('Escape');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#weaponForm')).toBeHidden();
  await expect(page.locator('#itemTitle')).toHaveText('Escape-Test'); // Details, unverändert
  await page.keyboard.press('Escape');
  await visible(page, 'viewMaster');
  await expect(page.locator('#weaponList')).toContainText('Escape-Test');
});

test('Zurück-Taste (Android): Bearbeiten → Details → Liste; geänderte Eingaben fragen erst nach', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Zurück-Test');
  await page.click('[data-weapon-type="precision"]');
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#itemTitle')).toHaveText('Zurück-Test');
  await expect(page.locator('#toastInner')).toContainText('Zurück-Test angelegt');
  await page.click('#btnItemEdit');
  await page.fill('#weaponFormName', 'Zurück-Test geändert');
  // Zurück mit Änderungen: Rückfrage, Formular bleibt offen
  await page.goBack();
  await expect(page.locator('#confirmTitle')).toHaveText('Änderungen verwerfen?');
  await page.click('#btnConfirmCancel');
  await visible(page, 'weaponForm');
  await expect(page.locator('#weaponFormName')).toHaveValue('Zurück-Test geändert');
  // Erneut Zurück und verwerfen: Details mit dem alten Namen
  await page.goBack();
  await page.click('#btnConfirmOk');
  await expect(page.locator('#weaponForm')).toBeHidden();
  await expect(page.locator('#itemTitle')).toHaveText('Zurück-Test');
  // Unverändertes Formular: Zurück ohne Rückfrage
  await page.click('#btnItemEdit');
  await page.goBack();
  await expect(page.locator('#confirmModal')).toBeHidden();
  await expect(page.locator('#itemDetail')).toBeVisible();
  // Details → Liste (der neu angelegte Datensatz liegt nicht doppelt im Verlauf)
  await page.goBack();
  await visible(page, 'viewMaster');
  await expect(page.locator('#weaponList')).toContainText('Zurück-Test');
  await expect(page.locator('#weaponList')).not.toContainText('geändert');
  await page.goBack();
  await visible(page, 'viewHome');
});

test('Stammdaten: Waffe bearbeiten und löschen', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Altname');
  await page.click('[data-weapon-type="precision"]');
  await page.click('#btnWeaponFormSave');
  await backToList(page);

  await editItem(page, 'weaponList', 'Altname');
  await expect(page.locator('#weaponFormName')).toHaveValue('Altname');
  await page.fill('#weaponFormName', 'Neuname');
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#toastText')).toHaveText('Waffe aktualisiert');
  await expect(page.locator('#itemTitle')).toHaveText('Neuname');
  await expect(page.locator('#weaponList')).toContainText('Neuname');
  await expect(page.locator('#weaponList')).not.toContainText('Altname');

  // Löschen auf der Detailseite; danach zurück in der Liste
  await page.click('#btnItemDelete');
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmMessage')).toContainText('Danach kurz rückgängig machbar.');
  await page.click('#btnConfirmOk');
  await visible(page, 'viewMaster');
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
  await backToList(page);
  await expect(page.locator('#clubList')).toContainText('Testverein');
  await removeItem(page, 'clubList', 'Testverein');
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
  await backToList(page);
  await expect(page.locator('#profileList')).toContainText('IPSC Major Test');

  await page.click('#btnNewRange');
  await page.fill('#rangeFormName', 'Stand mit Zeiten');
  const monday = page.locator('#rangeFormHours > *').first();
  await monday.locator('.range-day-cb').check();
  await expect(monday.locator('input[type="time"]').first()).toBeEnabled();
  await monday.locator('input[type="time"]').first().fill('09:00');
  await monday.locator('input[type="time"]').last().fill('18:00');
  await page.click('#btnRangeFormSave');
  // Öffnungszeiten stehen auf der Detailseite (nicht mehr in der Liste)
  await expect(page.locator('#itemFacts')).toContainText('09:00');
  await expect(page.locator('#itemUsage .collapse-summary')).toHaveText('nirgends');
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
  await backToList(page);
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
  await expect(page.locator('#itemFacts')).toContainText('Luftpistole 1–12');
  await backToList(page);
  await expect(page.locator('#profileList')).toContainText('Ringe/Punkte • Zielscheibe • Luftpistole 1–12');

  // Verwendete Scheibe lässt sich nicht löschen; „Verwendet in“ nennt den Wertungsmodus (zugeklappt)
  await page.click('#masterTargets .collapse-toggle');
  await openItem(page, 'targetList', 'Luftpistole 1–12');
  await expect(page.locator('#itemUsage .collapse-summary')).toHaveText('1 Wertungsmodus');
  await expect(page.locator('#itemUsageBody')).toBeHidden();
  await page.click('#itemUsage .collapse-toggle');
  await expect(page.locator('#itemUsageBody')).toContainText('LP 1–12');
  await page.click('#btnItemDelete');
  await expect(page.locator('#toastInner')).toContainText('„Luftpistole 1–12“ wird noch verwendet: Wertungsmodus „LP 1–12“');
  await expect(page.locator('#confirmModal')).toBeHidden();
  await visible(page, 'viewItem');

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
  await expect(page.locator('#itemExtra svg')).toHaveCount(1); // Bild auf der Detailseite
  await backToList(page);
  await expect(page.locator('#masterTargets .collapse-summary')).toHaveText('9');
  await expect(page.locator('#targetList')).toContainText('Duell Verein');

  // Ohne Maße: nur Höchstwert
  await page.click('#btnNewTarget');
  await page.fill('#targetFormName', 'Wildscheibe 0–5');
  await page.uncheck('#targetFormScaled', { force: true });
  await visible(page, 'targetFormRingMax');
  await page.fill('#targetFormRingMax', '5');
  await expect(page.locator('#targetFormSummary')).toContainText('Wertung 0–5 · ohne Maße');
  await page.press('#targetFormRingMax', 'Enter'); // Enter speichert
  await expect(page.locator('#targetForm')).toBeHidden();
  await expect(page.locator('#itemTitle')).toHaveText('Wildscheibe 0–5');
  await expect(page.locator('#targetList')).toContainText('Wildscheibe 0–5');

  // Bleibt nach Neuladen erhalten
  await page.reload();
  await openMaster(page);
  await expect(page.locator('#masterTargets .collapse-summary')).toHaveText('10');
});

test('Stammdaten: Einträge alphanumerisch sortiert (Vereine, Stände, Wertungen, Scheiben, Waffen je Art)', async ({ page }) => {
  await openMaster(page);
  const titles = (list) => page.locator(`#${list} > button > span.min-w-0 > span:first-child`);

  for (const name of ['P10', 'p2', 'Glock 17']) {
    await page.click('#btnNewWeapon');
    await page.fill('#weaponFormName', name);
    await page.click('#btnWeaponFormSave');
    await backToList(page);
  }
  await expect(titles('weaponList')).toHaveText(['Glock 17', 'p2', 'P10']);

  for (const name of ['Stand 10', 'Stand 9', 'Alpen']) {
    await page.click('#btnNewRange');
    await page.fill('#rangeFormName', name);
    await page.click('#btnRangeFormSave');
    await backToList(page);
  }
  await expect(titles('rangeList')).toHaveText(['Alpen', 'Stand 9', 'Stand 10']);

  for (const name of ['SV 12', 'sv 3', 'Adler']) {
    await page.click('#btnNewClub');
    await page.fill('#clubFormName', name);
    await page.click('#btnClubFormSave');
    await backToList(page);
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
