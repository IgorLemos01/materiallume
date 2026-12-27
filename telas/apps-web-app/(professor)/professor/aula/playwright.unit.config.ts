import { defineConfig } from "@playwright/test";

// Lógica da tela de aula (sem navegador). Rodar: playwright test -c "app/(professor)/professor/aula/playwright.unit.config.ts"
export default defineConfig({ testDir: ".", testMatch: "*.test.ts", reporter: "list" });
