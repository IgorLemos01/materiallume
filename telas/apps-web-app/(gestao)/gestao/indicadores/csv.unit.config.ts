import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', testMatch: 'csv.spec.ts', reporter: 'list' });
