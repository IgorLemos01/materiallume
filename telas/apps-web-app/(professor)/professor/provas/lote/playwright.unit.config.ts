import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', testMatch: ['*.test.ts', 'sem-folha/*.test.ts'], reporter: 'list' });
