import { defineConfig } from 'vitest/config';

// Tests gegen den Firebase-Emulator (Sicherheitsregeln). Start: npm run test:firebase
export default defineConfig({ test: { include: ['tests-firebase/**/*.test.js'], testTimeout: 20000, fileParallelism: false } });
