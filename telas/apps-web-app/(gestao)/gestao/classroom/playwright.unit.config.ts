import { defineConfig } from '@playwright/test';

// Testes de unidade do Classroom: a demonstração só existe com LUME_E2E.
const ambiente = process.env as Record<string, string | undefined>;
ambiente.NODE_ENV = 'test';
ambiente.LUME_E2E = '1';

export default defineConfig({ testDir: '.', testMatch: '*.unit.ts', workers: 1 });
