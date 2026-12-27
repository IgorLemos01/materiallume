import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', testMatch: 'modelo.spec.ts', workers: 1 });
