import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', testMatch: ['modelo.spec.ts', 'familia-modelo.spec.ts'], workers: 1 });
