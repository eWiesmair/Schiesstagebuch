// Laufzeit-Test (5000 Einträge, CPU gedrosselt) gegen die gebaute dist/Schiesstagebuch.html: "npm run test:perf".
// Läuft allein (ein Worker, nur Desktop-Chrome), damit parallele Tests die Messung nicht verfälschen.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e-perf',
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: { trace: 'off' },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }],
});
