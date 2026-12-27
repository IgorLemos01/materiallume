import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', testMatch: 'previa.spec.ts', workers: 1 });
