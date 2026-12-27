import { defineConfig } from '@playwright/test';
const porta=38251;
const url=`http://127.0.0.1:${porta}`;
export default defineConfig({testDir:'.',testMatch:'api.spec.ts',workers:1,use:{baseURL:url},webServer:{command:`LUME_E2E=1 pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`,cwd:process.cwd(),url,timeout:120000,reuseExistingServer:false}});
