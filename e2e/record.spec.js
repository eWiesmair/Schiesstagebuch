import { captureHits, expect, goHome, saveSession, test, visible } from './helpers.js';

test('Stammdaten: Schütze und mehrere Vereine anlegen', async ({ page }) => {
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
  // Reihenfolge: Munition ganz oben, dann Waffen; Schießstände ganz am Ende, direkt nach Schütze und Vereinen; Optiken und Kombinationen (nur mit Ballistik sichtbar) nach den Waffen; Laser-Scheiben (nur mit Laser Academy sichtbar) nach den Scheiben
  const order = await page.locator('#viewMaster section').evaluateAll(list => list.map(s => s.id));
  expect(order).toEqual(['masterAmmo', 'masterWeapons', 'masterOptics', 'masterCombos', 'masterTargets', 'masterLaser', 'masterProfiles', 'masterShooter', 'masterClubs', 'masterRanges']);
  await expect(page.locator('#btnEditShooter')).toHaveText('+ Anlegen');
  await page.click('#btnEditShooter');
  await page.click('#btnShooterFormSave');
  await visible(page, 'shooterFormError');
  await page.fill('#shooterFormName', 'Max Mustermann');
  await page.fill('#shooterFormBirthDate', '1980-05-23');
  await page.fill('#shooterFormCity', 'Linz');
  await page.click('#btnShooterFormSave');
  await expect(page.locator('#shooterView')).toContainText('geb. 23.05.1980');

  for (const [name, no] of [['SV Musterdorf', '0815'], ['IPSC Club Beispiel', 'A-77']]) {
    await page.click('#btnNewClub');
    await page.fill('#clubFormName', name);
    await page.fill('#clubFormMemberNo', no);
    await page.click('#btnClubFormSave');
  }
  // Wie beim Schießstand: Adresse, Homepage (geprüft) und Links
  await page.click('#clubList button[aria-label="SV Musterdorf bearbeiten"]');
  await page.fill('#clubFormHomepage', 'javascript:alert(1)');
  await page.click('#btnClubFormSave');
  await expect(page.locator('#clubFormError')).toContainText('gültige Homepage');
  await page.fill('#clubFormHomepage', 'www.sv-musterdorf.at');
  await page.fill('#clubFormCity', 'Linz');
  await page.fill('#clubFormPhone', '+43 732 123456');
  await page.click('#btnClubFormSave');
  const club = page.locator('#clubList > div', { hasText: 'SV Musterdorf' });
  await expect(club).toContainText('Linz, Österreich');
  await expect(club.locator('a', { hasText: 'Homepage' })).toHaveAttribute('href', 'https://www.sv-musterdorf.at');
  await expect(club.locator('a', { hasText: 'Navigation' })).toHaveCount(1);
  await expect(club.locator('a[href^="tel:"]')).toHaveCount(1);
  await page.click('#btnNewClub');
  await page.fill('#clubFormName', 'sv musterdorf');
  await page.click('#btnClubFormSave');
  await expect(page.locator('#clubFormError')).toContainText('bereits vorhanden');
  await page.click('#btnClubFormCancel');

  await page.reload();
  await page.click('#homeTileMaster');
  await expect(page.locator('#shooterView')).toContainText('Max Mustermann');
  await expect(page.locator('#clubList')).toContainText('Mitgl.-Nr. 0815');
  await expect(page.locator('#clubList')).toContainText('IPSC Club Beispiel');
  await expect(page.locator('#masterClubs .collapse-summary')).toHaveText('2');

  await page.click('#masterClubs .collapse-toggle');
  await page.click('#clubList button[aria-label="IPSC Club Beispiel löschen"]');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#clubList')).not.toContainText('IPSC Club Beispiel');
});

test('Trainingsnachweis: Filter, Vorschau und Drucken', async ({ page }) => {
  for (const keys of [['9', 'T'], ['8']]) {
    await captureHits(page, keys);
    await saveSession(page);
    await goHome(page);
  }
  await page.click('#homeTileProof');
  await visible(page, 'viewProof');
  await page.click('#btnOpenRecord');
  await visible(page, 'recordModal');
  await visible(page, 'recordShooterHint');
  await expect(page.locator('#recordCount')).toHaveText('1 Termin · 3 Schuss');

  // Art (Checkboxen, frei kombinierbar)
  await expect(page.locator('#recordTypes input[type="checkbox"]')).toHaveCount(5);
  await page.uncheck('[data-record-type="training"]');
  await expect(page.locator('#recordCount')).toHaveText('0 Termine · 0 Schuss');
  await page.click('#btnRecordPreview');
  await expect(page.locator('#recordPreview')).toBeHidden();
  await page.check('[data-record-type="training"]');

  // Stände
  await page.click('#btnRecordLocNone');
  await expect(page.locator('#recordCount')).toHaveText('0 Termine · 0 Schuss');
  await page.click('#btnRecordLocAll');
  await expect(page.locator('#recordCount')).toHaveText('1 Termin · 3 Schuss');

  // Zeitraum: Vorjahr enthält die heutigen Einträge nicht
  await page.click('[data-record-period="lastYear"]');
  await expect(page.locator('#recordCount')).toHaveText('0 Termine · 0 Schuss');
  await page.click('[data-record-period="12m"]');

  // Inhalt: ohne Unterschriftsspalte
  await page.uncheck('#recordShowSignatureColumn');
  await page.click('#btnRecordPreview');
  await visible(page, 'recordPreview');
  const sheet = page.locator('#recordSheet');
  await expect(sheet).toContainText('Trainingsnachweis Sportschießen');
  await expect(sheet.locator('.tn-kpi').first()).toHaveText('1Termin');
  await expect(sheet).not.toContainText('Summe:');
  await expect(sheet).toContainText('Erklärung des Schützen');
  await expect(sheet).not.toContainText('Bestätigung Standaufsicht');

  // Drucken: nur das Blatt, Titel als Dateiname
  await page.evaluate(() => { window.__prints = []; window.print = () => window.__prints.push([document.title, document.body.className]); });
  await page.click('#btnRecordPrint');
  const [[title, bodyClass]] = await page.evaluate(() => window.__prints);
  expect(title).toMatch(/^Trainingsnachweis_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}$/);
  expect(bodyClass).toContain('print-record');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('body')).not.toHaveClass(/print-record/);

  // Zurück: Optionen bleiben erhalten (auch nach Neuladen)
  await page.click('#btnRecordBack');
  await visible(page, 'recordModal');
  await expect(page.locator('#recordShowSignatureColumn')).not.toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.locator('#recordModal')).toBeHidden();
  await page.reload();
  await page.click('#homeTileProof');
  await visible(page, 'viewProof');
  await page.click('#btnOpenRecord');
  await expect(page.locator('#recordShowSignatureColumn')).not.toBeChecked();
});

test('Nachweis: Behördenkontakte & Kontrollen erfassen, bearbeiten, löschen', async ({ page }) => {
  await page.click('#homeTileProof');
  await visible(page, 'viewProof');
  await expect(page.locator('#headerTitle')).toHaveText('Nachweis');
  await expect(page.locator('#proofRecordCount')).toHaveText('0 Termine');
  await visible(page, 'proofShooterHint');
  await expect(page.locator('#authorityList')).toContainText('Noch keine Einträge');

  // Pflichtfelder: Datum ist vorbelegt, Behörde fehlt
  await page.click('#btnNewAuthority');
  await expect(page.locator('#authorityFormType')).toHaveValue('check');
  await page.click('#btnAuthorityFormSave');
  await expect(page.locator('#authorityFormError')).toContainText('Behörde');

  await page.fill('#authorityFormDate', '2026-02-10');
  await page.fill('#authorityFormAuthority', 'BH Linz-Land');
  await page.fill('#authorityFormSubject', 'Verwahrungskontrolle');
  await page.fill('#authorityFormPerson', 'RevInsp. Huber');
  await page.fill('#authorityFormReference', 'LLS-2026-123');
  await page.selectOption('#authorityFormResult', 'ok');
  await page.fill('#authorityFormNote', 'Tresor kontrolliert');
  await page.click('#btnAuthorityFormSave');
  await expect(page.locator('#authorityForm')).toBeHidden();

  // Zweiter Eintrag mit fälliger Frist
  await page.click('#btnNewAuthority');
  await page.selectOption('#authorityFormType', 'letter');
  await page.fill('#authorityFormDate', '2026-01-05');
  await page.fill('#authorityFormAuthority', 'BH Linz-Land');
  await page.fill('#authorityFormSubject', 'Nachreichung Unterlagen');
  await page.selectOption('#authorityFormResult', 'pending');
  await page.fill('#authorityFormFollowUp', '2020-01-31');
  await page.click('#btnAuthorityFormSave');

  const rows = page.locator('#authorityList > div');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('10.02.2026 · Kontrolle'); // neueste zuerst
  await expect(rows.first()).toContainText('GZ: LLS-2026-123');
  await expect(rows.first()).toContainText('Ohne Beanstandung');
  await expect(rows.nth(1)).toContainText('⚠ Frist 31.01.2020');
  await expect(page.locator('#authoritySummary')).toContainText('Letzte Kontrolle / Überprüfung: 10.02.2026');
  await expect(page.locator('#authoritySummary')).toContainText('Frist fällig: 31.01.2020');

  // Escape schließt das Formular
  await page.click('#btnNewAuthority');
  await page.keyboard.press('Escape');
  await expect(page.locator('#authorityForm')).toBeHidden();

  // Nach Neuladen vorhanden; Startseite zeigt die fällige Frist
  await page.reload();
  await expect(page.locator('#homeProofBadge')).toHaveText('⚠ Frist fällig');
  await expect(page.locator('#homeProofInfo')).toContainText('Kontrolle 10.02.2026');
  await page.click('#homeTileProof');
  await expect(rows).toHaveCount(2);

  // Bearbeiten: Frist erledigt -> keine Warnung mehr
  await rows.nth(1).locator('button[aria-label$="bearbeiten"]').click();
  await expect(page.locator('#authorityFormTitle')).toHaveText('Eintrag bearbeiten');
  await expect(page.locator('#authorityFormSubject')).toHaveValue('Nachreichung Unterlagen');
  await page.selectOption('#authorityFormResult', 'ok');
  await page.click('#btnAuthorityFormSave');
  await expect(page.locator('#authorityList')).not.toContainText('⚠');

  // Löschen
  await page.click('#authorityList button[aria-label="Eintrag vom 05.01.2026 löschen"]');
  await page.click('#btnConfirmOk');
  await expect(rows).toHaveCount(1);

  // Hinweis-Link öffnet die Schützendaten in den Stammdaten
  await page.click('#proofShooterHint button');
  await visible(page, 'viewMaster');
  await visible(page, 'masterShooterBody');
});
