import { defineConfig } from "@playwright/test";

// Lógica da chamada (sem navegador). Rodar: playwright test -c "app/(professor)/professor/chamada/playwright.unit.config.ts"
export default defineConfig({ testDir: ".", testMatch: "*.test.ts", reporter: "list" });
