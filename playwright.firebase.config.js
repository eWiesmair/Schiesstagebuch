// Oberflächentests des Cloud-Abgleichs gegen die Firebase-Emulatoren ("npm run test:firebase" startet sie).
// Die App wird über einen lokalen Webserver geladen (als Datei geöffnet ist Firebase abgeschaltet).
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e-firebase',
  workers: 1, // gemeinsame Emulator-Datenbank und -Regeln
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-firebase' }]] : 'list',
  use: { trace: 'off', baseURL: 'http://127.0.0.1:4173', serviceWorkers: 'block' },
  webServer: { command: 'node scripts/serve.mjs 4173', url: 'http://127.0.0.1:4173/Schiesstagebuch.html', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
});
