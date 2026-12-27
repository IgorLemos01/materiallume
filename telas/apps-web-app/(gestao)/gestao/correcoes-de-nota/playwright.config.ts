import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', testMatch: '*.spec.tsx', workers: 1, use: { headless: true }, projects: [{ name: '375px', use: { viewport: { width: 375, height: 812 } } }, { name: '1440px', use: { viewport: { width: 1440, height: 900 } } }] });
