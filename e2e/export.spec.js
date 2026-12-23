import { captureHits, expect, expectPngDownload, saveSession, test, visible } from './helpers.js';

test('PNG-Dialog: Grafik speichern und ansehen', async ({ page }) => {
  await captureHits(page, ['9', 'T', '8']);
  await saveSession(page);

  await page.click('#btnCreatePng');
  await visible(page, 'pngModal');
  await expect(page.locator('#pngReportBlock')).toBeHidden();
  await expect(page.locator('#pngHint')).toContainText('Teilen-Menü');

  await expectPngDownload(page, () => page.click('#btnPngDownload'));

  await page.click('#btnPngView');
  await visible(page, 'zoomModal');
  await expect(page.locator('#zoomPreviewImg')).toHaveAttribute('src', /^blob:/);
  await expectPngDownload(page, () => page.click('#btnZoomDownload'));

  await page.keyboard.press('Escape');
  await expect(page.locator('#zoomModal')).toBeHidden();
});

test('PNG speichern am Handy: Teilen-Menü wie beim Backup (Grafik, Bewerbsbericht)', async ({ page }) => {
  test.skip(!(await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches)), 'nur Touch-Geräte');
  await captureHits(page, ['9', 'T', '8']);
  await page.click('#tabBtnSetup');
  await page.click('[data-session-type="competition"]');
  await page.fill('#inputCompetitionName', 'Vereinsmeisterschaft');
  await page.fill('#inputCompetitionReport', 'Testbericht.');
  await saveSession(page);
  await page.evaluate(() => {
    window.__shared = [];
    navigator.canShare = () => true;
    navigator.share = async ({ files, title }) => { window.__shared.push({ name: files[0].name, type: files[0].type, title }); };
  });

  await page.click('#btnCreatePng');
  await visible(page, 'pngModal');
  await page.click('#btnPngDownload');
  await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
  await expect(page.locator('#toast')).toContainText('Grafik geteilt');
  await page.click('#btnReportDownload');
  await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(2);
  const shared = await page.evaluate(() => window.__shared);
  expect(shared.map(s => s.type)).toEqual(['image/png', 'image/png']);
  expect(shared.map(s => s.title)).toEqual(['Ergebnisgrafik', 'Bewerbsbericht']);
  expect(shared[0].name).toMatch(/\.png$/);
  await expect(page.locator('#toast')).toContainText('Bewerbsbericht geteilt');
});

test('Teilen startet noch im Antippen, sobald das Bild vorbereitet ist (iPhone verlangt das)', async ({ page }) => {
  test.skip(!(await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches)), 'nur Touch-Geräte');
  await captureHits(page, ['9', 'T', '8']);
  await page.evaluate(() => {
    window.__shared = 0;
    navigator.canShare = () => true;
    navigator.share = async () => { window.__shared += 1; };
  });
  await page.click('#btnCreatePng');
  await visible(page, 'pngModal');
  // click() löst das Ereignis sofort aus: Das Teilen-Menü muss schon offen sein, wenn es zurückkehrt
  await expect.poll(() => page.evaluate(() => {
    const before = window.__shared;
    document.getElementById('btnPngDownload').click();
    return window.__shared - before;
  })).toBe(1);
});

test('Gerät ohne toBlob: Bild kommt über den Ausweichweg, ohne PNG gibt es einen Hinweis', async ({ page }) => {
  await captureHits(page, ['9']);
  await page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = (done) => done(null); });
  await page.click('#btnCreatePng');
  await expectPngDownload(page, () => page.click('#btnPngDownload'));
  await page.click('#btnPngClose');

  await page.evaluate(() => { HTMLCanvasElement.prototype.toDataURL = () => 'data:,'; });
  await page.click('#btnCreatePng');
  await page.click('#btnPngDownload');
  await expect(page.locator('#toast')).toContainText('PNG konnte nicht erstellt werden.');
});

test('Bewerb: Bewerbsbericht als eigenes PNG', async ({ page }) => {
  await captureHits(page, ['9']);
  await page.click('#tabBtnSetup');
  await page.click('[data-session-type="competition"]');
  await visible(page, 'competitionFields');
  await page.fill('#inputCompetitionName', 'Vereinsmeisterschaft');
  await page.fill('#inputCompetitionReport', 'Guter Wettkampf, Wind von links.');
  await saveSession(page);

  await page.click('#btnCreatePng');
  await visible(page, 'pngReportBlock');
  await expectPngDownload(page, () => page.click('#btnReportDownload'));

  await page.click('#btnReportView');
  await visible(page, 'zoomModal');
  await expect(page.locator('#zoomPreviewImg')).toHaveAttribute('src', /^blob:/);
});

test('Vorschau-Grafik wird gezeichnet', async ({ page }) => {
  await captureHits(page, ['9']);
  const filled = await page.locator('#previewCanvas').evaluate(canvas => {
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    let colored = 0;
    for (let i = 0; i < data.length; i += 4 * 97) if (data[i] + data[i + 1] + data[i + 2] > 60) colored++;
    return colored;
  });
  expect(filled).toBeGreaterThan(100);
});
