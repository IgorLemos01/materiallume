import { defineConfig } from "@playwright/test";

// Testes de lógica pura do painel (sem navegador, sem servidor).
// Rodar: pnpm --filter @lume/web exec playwright test -c "app/(professor)/indicadores/playwright.unit.config.ts"
export default defineConfig({
  testDir: ".",
  testMatch: "*.test.ts",
  fullyParallel: true,
  reporter: "list",
});
