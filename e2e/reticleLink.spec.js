import { expect, goHome, openFeature, openSettingsPage, test, visible } from './helpers.js';

// KI-Absehen (Nutzer 2026-12-31, Teil 3): Absehen-Link (#absehen?…) öffnet „Neues Absehen“ vorausgefüllt; mit dem Optik-Link in einer
// Antwort verbindet die App beide über den Namen, die Reihenfolge ist egal. Alle Werte erfunden.

const NAME = 'Muster MR-2';
const RETICLE = 'v=1&name=Muster%20MR-2&hersteller=Testwerk&einheit=mrad&strich=1&unten=12&zahlen=2&seite=1&seitebis=10&fein=0.5&feinab=4'
  + '&wind=1-2:1-2;3-4:1-3&wpunkt=0.08&wpunkt2=0.15&punkt=0.15&frei=0.5&kreis=1.4&kreisstrich=0.2&kreisform=luecken&balkenseite=14&balkenbreite=1&linie=ja&quelle=example.com';
const OPTIC = 'v=1&name=Testoptik%201-10x28&ebene=ffp&vmin=1&vmax=10&einheit=mrad&klick=0.1&absehen=Muster%20MR-2&quelle=example.com';
const openLink = (page, kind, params) => page.evaluate(([k, p]) => { location.hash = `${k}?${p}`; }, [kind, params]);
const meta = (page, key) => page.evaluate(k => new Promise((resolve) => {
  indexedDB.open('SchiessTagebuchDB').onsuccess = (e) => {
    const req = e.target.result.transaction('meta').objectStore('meta').get(k);
    req.onsuccess = () => { e.target.result.close(); resolve(req.result ? req.result.value : null); };
  };
}), key);

async function enableBallistics(page) {
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureBallistics');
  await page.locator('#toggleBallistics').check({ force: true });
  await goHome(page);
}

test('Absehen-Link: ausgefülltes Formular mit Vorschau, ungeprüft; danach verbindet der Optik-Link', async ({ page }) => {
  await enableBallistics(page);
  await openLink(page, 'absehen', RETICLE);
  await visible(page, 'reticleForm');
  expect(await page.evaluate(() => location.hash)).toBe('');
  await expect(page.locator('#itemTitle')).toHaveText('Neues Absehen');
  await expect(page.locator('#reticleFormKiNote')).toContainText('Von der KI vorgeschlagen (Quelle: example.com)');
  for (const [id, value] of Object.entries({ Name: NAME, Maker: 'Testwerk', Unit: 'mrad', Step: '1', Down: '12', SideFine: '0,5', WindDotEven: '0,15', Ring: '1,4',
    RingShape: 'cross', PostSide: '14', Source: 'example.com (KI)' })) await expect(page.locator(`#reticleForm${id}`), id).toHaveValue(value);
  await expect(page.locator('#reticleFormWindRows')).toHaveValue(/1–2: 1–2/);
  await expect(page.locator('#reticleFormDown')).toHaveClass(/field-ki/);
  await expect(page.locator('#reticleFormUp')).not.toHaveClass(/field-ki/);
  await expect(page.locator('#reticleFormVerified')).not.toBeChecked();
  await expect(page.locator('#reticleFormPreview svg')).toBeVisible();
  await page.fill('#reticleFormDown', '11');
  await expect(page.locator('#reticleFormDown')).not.toHaveClass(/field-ki/);
  expect(await meta(page, 'customReticles') || []).toHaveLength(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.click('#btnReticleFormSave');
  await expect(page.locator('#itemTitle')).toHaveText(NAME);
  await expect(page.locator('#itemFacts')).toContainText('ungeprüft');
  await expect.poll(async () => (await meta(page, 'customReticles') || []).length).toBe(1);

  // Optik danach: wählt das eigene Absehen über den Namen
  await openLink(page, 'optik', OPTIC);
  await visible(page, 'opticForm');
  const id = (await meta(page, 'customReticles'))[0].id;
  await expect(page.locator('#opticFormReticle')).toHaveValue(id);
  await expect(page.locator('#opticFormReticlePreview svg')).toBeVisible();

  // Gleicher Link noch einmal (nach dem Speichern der Optik): nichts Neues; abweichender Wert fragt
  await page.click('#btnOpticFormSave');
  await expect(page.locator('#itemTitle')).toHaveText('Testoptik 1-10x28');
  await openLink(page, 'absehen', RETICLE.replace('unten=12', 'unten=11'));
  await expect(page.locator('#toast')).toContainText('bereits mit diesen Werten vorhanden');
  await expect(page.locator('#itemTitle')).toHaveText(NAME);
  await openLink(page, 'absehen', RETICLE);
  await expect(page.locator('#confirmTitle')).toHaveText('Absehen bereits vorhanden');
  await expect(page.locator('#confirmMessage')).toHaveText('„Muster MR-2“ ist bereits angelegt. Die KI liefert neue oder abweichende Werte für: Höhe: unten bis. Danach ist es wieder ungeprüft.');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#reticleFormDown')).toHaveValue('12');
  await expect(page.locator('#reticleFormDown')).toHaveClass(/field-ki/);
  await expect(page.locator('#reticleFormStep')).not.toHaveClass(/field-ki/);
});

test('Antwort mit beiden Links: erst Absehen, nach dem Speichern die Optik mit diesem Absehen', async ({ page }) => {
  await enableBallistics(page);
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureOpticKi');
  await page.fill('#inputOpticLink', `**Testoptik 1-10x28**\n[Im Schießtagebuch anlegen](https://example.org/Schiesstagebuch.html#optik?${OPTIC})\n\n`
    + `**Absehen ${NAME}**\n[Absehen im Schießtagebuch anlegen](https://example.org/Schiesstagebuch.html#absehen?${RETICLE})`);
  await page.click('#btnOpenOpticLink');
  await visible(page, 'reticleForm');
  await expect(page.locator('#reticleFormName')).toHaveValue(NAME);
  await page.click('#btnReticleFormSave');
  await visible(page, 'opticForm');
  await expect(page.locator('#itemTitle')).toHaveText('Neue Optik');
  const id = (await meta(page, 'customReticles'))[0].id;
  await expect(page.locator('#opticFormReticle')).toHaveValue(id);
  await page.click('#btnOpticFormSave');
  await expect(page.locator('#itemTitle')).toHaveText('Testoptik 1-10x28');
  await expect.poll(async () => (await meta(page, 'customOptics') || [])[0]?.reticleId).toBe(id);
});

test('Optik zuerst, Absehen danach: Speichern verknüpft; eingebautes Absehen legt nichts an; Einstieg bei Absehen', async ({ page }) => {
  await enableBallistics(page);
  await openLink(page, 'optik', OPTIC);
  await visible(page, 'opticForm');
  await expect(page.locator('#opticFormReticleName')).toHaveValue(NAME);
  await page.click('#btnOpticFormSave');
  await expect(page.locator('#itemTitle')).toHaveText('Testoptik 1-10x28');
  await openLink(page, 'absehen', RETICLE);
  await visible(page, 'reticleForm');
  await page.click('#btnReticleFormSave');
  await expect(page.locator('#toast')).toContainText('mit 1 Optik');
  await expect.poll(async () => (await meta(page, 'customOptics'))[0].reticleId).toMatch(/^ret_/);

  await openLink(page, 'absehen', 'v=1&name=VPA-2&einheit=mrad&strich=1');
  await expect(page.locator('#toast')).toContainText('„VPA-2 MIL“ ist fest in der App');
  expect(await meta(page, 'customReticles')).toHaveLength(1);

  await goHome(page);
  await page.click('#homeTileMaster');
  if (await page.locator('#masterReticlesBody').isHidden()) await page.click('#masterReticles .collapse-toggle');
  await page.click('#btnReticleKi');
  await visible(page, 'featureOpticKi');
});
