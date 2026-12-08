import { defineConfig } from 'vitest/config';

// Nur Unit-Tests; die Oberflächentests unter e2e/ laufen mit Playwright.
export default defineConfig({ test: { include: ['tests/**/*.test.js'] } });
