import { backToList, editItem, expect, openItem, removeItem, test, visible, newItem, masterSummary, openMasterPage } from './helpers.js';

// Diese Tests bauen auf den eingebauten Standard-Wertungsmodi und -Scheiben auf (neue App startet ohne)
test.use({ masterData: 'defaults' });

async function openMaster(page) {
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
}

test('Stammdaten: Waffe mit zwei Kalibern anlegen und im Setup auswählen', async ({ page }) => {
  await openMaster(page);
  await newItem(page, 'weapons');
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

  await newItem(page, 'ammo');
  await page.fill('#ammoFormManufacturer', 'Testhersteller');
  await page.fill('#ammoFormCaliber', '9×19');
  await page.click('#btnAmmoFormSave');
  await backToList(page);
  await expect(page.locator('#ammoList')).toContainText('Testhersteller');

  await newItem(page, 'ranges');
  await page.fill('#rangeFormName', 'Teststand Nord');
  await page.fill('#rangeFormCity', 'Linz');
  await page.locator('#rangeFormDistances input[type="checkbox"]').first().check();
  await page.click('#btnRangeFormSave');
  await backToList(page);
  await expect(page.locator('#rangeList')).toContainText('Teststand Nord');

  await newItem(page, 'profiles');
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
  await newItem(page, 'ammo');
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
  await newItem(page, 'weapons');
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
  await newItem(page, 'weapons');
  await page.fill('#weaponFormName', 'Enter-Pistole');
  await page.fill('#weaponFormCaliber', '9×19');
  await page.press('#weaponFormCaliber', 'Enter');
  await expect(page.locator('#weaponFormCaliberChips')).toContainText('9×19');
  await visible(page, 'weaponForm');
  await page.press('#weaponFormCaliber', 'Enter'); // leeres Feld: speichern
  await expect(page.locator('#weaponForm')).toBeHidden();
  await expect(page.locator('#itemTitle')).toHaveText('Enter-Pistole');
  await backToList(page);

  await newItem(page, 'clubs');
  await page.fill('#clubFormName', 'SV Enter');
  await page.press('#clubFormCity', 'Enter');
  await expect(page.locator('#itemTitle')).toHaveText('SV Enter');
  await backToList(page);
  await expect(page.locator('#clubList')).toContainText('SV Enter');
});

test('Stammdaten: Pflichtfeld-Fehler und Abbrechen', async ({ page }) => {
  await openMaster(page);
  await newItem(page, 'weapons');
  await page.click('#btnWeaponFormSave');
  await visible(page, 'weaponFormError');
  await page.click('#btnWeaponFormCancel'); // nichts eingegeben: ohne Rückfrage zurück zur Liste
  await expect(page.locator('#weaponForm')).toBeHidden();
  await visible(page, 'viewMaster');
});

test('Stammdaten: Escape schließt das offene Formular', async ({ page }) => {
  await openMaster(page);
  for (const [key, form] of [['weapons', 'weaponForm'], ['ranges', 'rangeForm'], ['profiles', 'profileForm'],
    ['clubs', 'clubForm'], ['shooter', 'shooterForm'], ['ammo', 'ammoForm'], ['targets', 'targetForm']]) {
    await newItem(page, key);
    await visible(page, form);
    await page.keyboard.press('Escape');
    await expect(page.locator(`#${form}`)).toBeHidden();
    await visible(page, 'viewMaster');
  }
});

test('Escape schließt nur das oberste Fenster: Rückfrage zu, Formular bleibt offen', async ({ page }) => {
  await openMaster(page);
  await newItem(page, 'weapons');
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
  await newItem(page, 'weapons');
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
  await visible(page, 'masterHub');
  await page.goBack();
  await visible(page, 'viewHome');
});

test('Stammdaten: Waffe bearbeiten und löschen', async ({ page }) => {
  await openMaster(page);
  await newItem(page, 'weapons');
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
  await expect(page.locator('#confirmMessage')).toContainText('Du kannst dies danach kurz rückgängig machen.');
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
  await newItem(page, 'clubs');
  await page.fill('#clubFormName', 'Testverein');
  await page.click('#btnClubFormSave');
  await backToList(page);
  await expect(page.locator('#clubList')).toContainText('Testverein');
  await removeItem(page, 'clubList', 'Testverein');
  await expect(page.locator('#confirmTitle')).toHaveText('Verein löschen?');
  await expect(page.locator('#confirmMessage')).toHaveText('„Testverein“ löschen? Du kannst dies danach kurz rückgängig machen.');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#clubList')).not.toContainText('Testverein');
  await page.click('#toastAction');
  await expect(page.locator('#clubList')).toContainText('Testverein');
});

test('Stammdaten: IPSC-Wertungsmodus mit Öffnungszeiten-Stand', async ({ page }) => {
  await openMaster(page);
  await newItem(page, 'profiles');
  await page.fill('#profileFormName', 'IPSC Major Test');
  await page.click('[data-profile-mode="ipsc-major"]');
  await page.click('#btnProfileFormSave');
  await backToList(page);
  await expect(page.locator('#profileList')).toContainText('IPSC Major Test');

  await newItem(page, 'ranges');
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

// Nutzer 2026-12-31 (E1 A, E2 B, E3 A): Übersicht in drei Gruppen, je Liste eine Seite, „+ Neu“ nur dort
test('Stammdaten: Übersicht, Seite einer Liste und Zurück', async ({ page }) => {
  await openMaster(page);
  await visible(page, 'masterHub');
  await expect(page.locator('#masterHub .set-group')).toHaveText(['Waffen und Munition', 'Scheiben und Wertung', 'Schießstände und Vereine']);
  // ohne Ballistik und Laser Academy fehlen deren Listen
  await expect(page.locator('#masterHub .set-title:visible')).toHaveText(['Waffen', 'Munition', 'Scheiben', 'Wertungsmodi', 'Scheibenkarten', 'Kürzel', 'Schießstände', 'Vereine', 'Schütze']);
  await expect(masterSummary(page, 'weapons')).toHaveText('0');
  await expect(masterSummary(page, 'shooter')).toHaveText('leer');
  await expect(page.locator('#btnNewWeapon')).toBeHidden();

  // Zeile öffnet genau eine Liste; Datensatz → Liste → Übersicht → Startseite
  await page.click('#masterRow-weapons');
  await expect(page.locator('#masterPageTitle')).toHaveText('Waffen');
  await visible(page, 'weaponList');
  await expect(page.locator('#masterHub')).toBeHidden();
  await expect(page.locator('#masterPages > section:visible')).toHaveCount(1);
  await expect(page.locator('#masterPageHeader button:visible')).toHaveCount(2); // Zurück und „+ Neue Waffe“
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Seitenpistole');
  await page.click('#btnWeaponFormSave');
  await backToList(page);
  await expect(page.locator('#masterPageTitle')).toHaveText('Waffen');
  await expect(page.locator('#weaponList button')).toBeVisible();
  await page.click('#btnMasterBack');
  await visible(page, 'masterHub');
  await expect(masterSummary(page, 'weapons')).toHaveText('1');

  // Zurück-Taste geht denselben Weg
  await page.click('#masterRow-weapons');
  await openItem(page, 'weaponList', 'Seitenpistole');
  await page.goBack();
  await visible(page, 'masterWeapons');
  await page.goBack();
  await visible(page, 'masterHub');
  await page.goBack();
  await visible(page, 'viewHome');

  // Sprung aus dem Eintrag öffnet gleich die Liste, Zurück führt in den Eintrag
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await page.click('[data-goto-master="ranges"]');
  await visible(page, 'masterRanges');
  await page.click('#btnMasterBack');
  await visible(page, 'viewEditor');
});

test('Stammdaten: Wertungsmodus wählt Scheibe und Punkte, Setup zeigt beides', async ({ page }) => {
  await openMaster(page);
  await newItem(page, 'profiles');
  await page.fill('#profileFormName', 'LP 1–12');
  await expect(page.locator('#profileFormTarget')).toBeEnabled();
  await expect(page.locator('#profileFormTarget option')).toHaveCount(5); // „ohne Scheibe“ und alle aus den Stammdaten
  await page.selectOption('#profileFormTarget', 'tg_lp');
  await expect(page.locator('#profileFormTargetHint')).toContainText('Ø 120 mm, Ringbreite 5 mm · 11 Ringe');
  await expect(page.locator('[data-inner-scoring="x"]')).toHaveText('1–11 + XMitte zählt 11');
  await expect(page.locator('#profileFormPointsHint')).toHaveText('Höchstwert 11');
  await page.click('[data-inner-scoring="plus"]');
  await expect(page.locator('[data-inner-scoring="plus"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#profileFormPointsHint')).toHaveText('Höchstwert 12');
  await expect(page.locator('#profileFormTargetPreview svg')).toHaveCount(1);
  await page.click('[data-profile-mode="ipsc-minor"]');
  await expect(page.locator('#profileFormTargetWrap')).toBeVisible(); // ausgegraut statt ausgeblendet
  await expect(page.locator('#profileFormTarget')).toBeDisabled();
  await expect(page.locator('#profileFormTargetHint')).toHaveText('nur bei Ringwertung und Streuung');
  await expect(page.locator('[data-inner-scoring="plus"]')).toBeDisabled();
  await page.click('[data-profile-mode="rings"]');
  await page.click('#btnProfileFormSave');
  await expect(page.locator('#itemFacts')).toContainText('Luftpistole (Ø 120 mm');
  await expect(page.locator('#itemFacts')).toContainText('1–12 (Höchstwert 12)');
  await backToList(page);
  await expect(page.locator('#profileList')).toContainText('Ringe/Punkte • Zielscheibe • Luftpistole 1–12');

  // Verwendete Scheibe lässt sich nicht löschen; „Verwendet in“ nennt den Wertungsmodus (zugeklappt)
  await openMasterPage(page, 'targets');
  await openItem(page, 'targetList', 'Luftpistole');
  await expect(page.locator('#itemUsage .collapse-summary')).toHaveText('1 Wertungsmodus');
  await expect(page.locator('#itemUsageBody')).toBeHidden();
  await page.click('#itemUsage .collapse-toggle');
  await expect(page.locator('#itemUsageBody')).toContainText('LP 1–12');
  await page.click('#btnItemDelete');
  await expect(page.locator('#toastInner')).toContainText('„Luftpistole“ wird noch verwendet: Wertungsmodus „LP 1–12“');
  await expect(page.locator('#confirmModal')).toBeHidden();
  await visible(page, 'viewItem');

  await page.click('#btnHeaderHome');
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#sessionTargetName')).toHaveText('Präzision · Wertung 1–10 + X');
  const option = page.locator('#selectScoringProfile option', { hasText: 'LP 1–12' });
  await page.selectOption('#selectScoringProfile', await option.getAttribute('value'));
  await expect(page.locator('#sessionTargetName')).toHaveText('Luftpistole · Wertung 1–12');
  await expect(page.locator('#sessionTargetHint')).toHaveText('Ø 120 mm, Ringbreite 5 mm · 11 Ringe');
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

test('Stammdaten: Scheiben – nur Maße, Vorlagen mit Bild, neue Scheibe aus Vorlage', async ({ page }) => {
  await openMaster(page);
  await expect(masterSummary(page, 'targets')).toHaveText('4');
  await openMasterPage(page, 'targets');
  await visible(page, 'targetList');
  await expect(page.locator('#targetList')).toContainText('Präzision');
  await expect(page.locator('#targetList')).toContainText('Ø 120 mm, Ringbreite 5 mm · 11 Ringe');
  await expect(page.locator('#targetList')).not.toContainText('Wertung');
  await expect(page.locator('#targetList svg')).toHaveCount(4); // Bild je Scheibe

  // Neue Scheibe aus Vorlage „Schnellfeuer“, eigener Name
  await newItem(page, 'targets');
  await visible(page, 'targetForm');
  await page.fill('#targetFormName', 'Duell Verein');
  await page.selectOption('#targetFormTemplate', 'tg_duel');
  await expect(page.locator('#targetFormName')).toHaveValue('Duell Verein');
  await expect(page.locator('#targetFormTopDiameter')).toHaveValue('100');
  await expect(page.locator('#targetFormSummary')).toHaveText('Ø 820 mm, Ringbreite 40 mm · 10 Ringe');
  await expect(page.locator('#targetFormPreview svg')).toHaveCount(1);
  await page.fill('#targetFormRingWidth', '30');
  await expect(page.locator('#targetFormSummary')).toHaveText('Ø 640 mm, Ringbreite 30 mm · 10 Ringe');
  await page.press('#targetFormRingWidth', 'Enter'); // Enter speichert
  await expect(page.locator('#targetForm')).toBeHidden();
  await expect(page.locator('#itemExtra svg')).toHaveCount(1); // Bild auf der Detailseite
  await backToList(page);
  await expect(masterSummary(page, 'targets')).toHaveText('5');
  await expect(page.locator('#targetList')).toContainText('Duell Verein');

  // Bleibt nach Neuladen erhalten
  await page.reload();
  await openMaster(page);
  await expect(masterSummary(page, 'targets')).toHaveText('5');
});

test('Stammdaten: Rasterscheibe – Vorlage, eigene Felder, im Wertungsmodus nur bei Streuung', async ({ page }) => {
  await newItem(page, 'targets');
  await visible(page, 'targetForm');
  await expect(page.locator('#targetFormGridFields')).toBeHidden();
  await page.selectOption('#targetFormTemplate', 'tg_mrad_grid');
  await expect(page.locator('#targetFormName')).toHaveValue('MRAD-Raster 26 × 26 cm');
  await expect(page.locator('#targetFormRingFields')).toBeHidden();
  await expect(page.locator('#targetFormStep')).toHaveValue('10');
  await expect(page.locator('#targetFormDiamond')).toHaveValue('52');
  await expect(page.locator('#targetFormKindHint')).toContainText('für die Wertung „Streuung“ und den Fleck-Assistenten');
  await expect(page.locator('#targetFormSummary')).toHaveText('Raster 18 × 18 cm, Rasterweite 10 mm · Raute in der Mitte');
  await expect(page.locator('#targetFormPreview svg path[d="M0 -26 L26 0 L0 26 L-26 0Z"]')).toHaveCount(2); // Raute + Schnittmaske
  await page.fill('#targetFormStep', '5');
  await expect(page.locator('#targetFormSummary')).toHaveText('Raster 18 × 18 cm, Rasterweite 5 mm · Raute in der Mitte');
  await page.fill('#targetFormStep', '10');
  await page.click('#btnTargetFormSave');
  await expect(page.locator('#itemFacts')).toContainText('Raster (Streuung, Fleck-Assistent)');
  await page.click('#btnItemEdit');
  await expect(page.locator('[data-target-kind="rings"]')).toBeDisabled(); // die Art bleibt
  await expect(page.locator('#targetFormTemplate option')).toHaveCount(2); // – keine – und das Raster
  await page.click('#btnTargetFormCancel');
  await backToList(page);
  await expect(masterSummary(page, 'targets')).toHaveText('5');

  // Wertungsmodus: bei Ringwertung nur Ringscheiben zur Wahl, bei Streuung nur Rasterscheiben
  await newItem(page, 'profiles');
  await expect(page.locator('#profileFormTarget option')).toHaveCount(5); // ohne Scheibe + 4 Ringscheiben
  await expect(page.locator('#profileFormTarget')).not.toContainText('MRAD');
  const ringTarget = await page.locator('#profileFormTarget').inputValue();
  await page.click('[data-profile-mode="group"]');
  await expect(page.locator('#profileFormTarget option')).toHaveText(['MRAD-Raster 26 × 26 cm']);
  await expect(page.locator('#profileFormTargetHint')).toContainText('nur Rasterscheiben');
  await expect(page.locator('#profileFormSort')).toBeDisabled();
  await page.click('[data-profile-mode="rings"]');
  await expect(page.locator('#profileFormTarget')).toHaveValue(ringTarget);
});

test('Stammdaten: Wertungsmodus ohne Scheibe hat einen Höchstwert und kein Trefferbild', async ({ page }) => {
  await openMaster(page);
  await newItem(page, 'profiles');
  await page.fill('#profileFormName', 'Wild bis 5');
  await expect(page.locator('#profileFormRingMax')).toBeHidden();
  await page.selectOption('#profileFormTarget', { label: 'ohne Scheibe' });
  await expect(page.locator('#profileFormTargetHint')).toHaveText('Nur Punkte, kein Trefferbild.');
  await expect(page.locator('[data-inner-scoring="x"]')).toBeHidden();
  await page.fill('#profileFormRingMax', '5');
  await expect(page.locator('#profileFormRingMaxHint')).toHaveText('0–5 + X');
  await page.press('#profileFormRingMax', 'Enter'); // Enter speichert
  await expect(page.locator('#itemTitle')).toHaveText('Wild bis 5');
  await expect(page.locator('#itemFacts')).toContainText('0–5 (Höchstwert 5)');

  await page.click('#btnHeaderHome');
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await page.selectOption('#selectScoringProfile', { label: 'Wild bis 5' });
  await expect(page.locator('#sessionTargetName')).toHaveText('Ohne Scheibe · Wertung 0–5');
  await page.click('#tabBtnHits');
  await expect(page.locator('#keypadGrid button')).toHaveCount(8); // X, 5 … 0, N/A
  await expect(page.locator('#btnOpenShotPlot')).toBeHidden();
});

test('Stammdaten: Einträge alphanumerisch sortiert (Vereine, Stände, Wertungen, Scheiben, Waffen je Art)', async ({ page }) => {
  await openMaster(page);
  const titles = (list) => page.locator(`#${list} > button > span.min-w-0 > span:first-child`);

  for (const name of ['P10', 'p2', 'Glock 17']) {
    await newItem(page, 'weapons');
    await page.fill('#weaponFormName', name);
    await page.click('#btnWeaponFormSave');
    await backToList(page);
  }
  await expect(titles('weaponList')).toHaveText(['Glock 17', 'p2', 'P10']);

  for (const name of ['Stand 10', 'Stand 9', 'Alpen']) {
    await newItem(page, 'ranges');
    await page.fill('#rangeFormName', name);
    await page.click('#btnRangeFormSave');
    await backToList(page);
  }
  await expect(titles('rangeList')).toHaveText(['Alpen', 'Stand 9', 'Stand 10']);

  for (const name of ['SV 12', 'sv 3', 'Adler']) {
    await newItem(page, 'clubs');
    await page.fill('#clubFormName', name);
    await page.click('#btnClubFormSave');
    await backToList(page);
  }
  await expect(titles('clubList')).toHaveText(['Adler', 'sv 3', 'SV 12']);

  // Vorlagen und Standard-Wertungsmodi stehen ebenfalls sortiert
  await expect(titles('targetList')).toHaveText([
    'Luftpistole', 'Luftpistole 10 m (ISSF)', 'Präzision', 'Schnellfeuer'
  ]);
  await expect(titles('profileList')).toHaveText([/^Fallscheiben/, /^IPSC Minor/, /^Ringwertung/]);
  await expect(page.locator('#selectScoringProfile option')).toHaveText(['Fallscheiben', 'IPSC Minor', 'Ringwertung']);
});
