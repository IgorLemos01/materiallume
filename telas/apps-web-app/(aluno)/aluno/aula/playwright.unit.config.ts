import { defineConfig } from "@playwright/test";

// Lógica da entrada do aluno e do cookie do aparelho (sem navegador).
export default defineConfig({ testDir: "../../../..", testMatch: ["lib/sala/*.test.ts", "lib/sala/quadro/*.test.ts", "app/(aluno)/aluno/aula/*.test.ts"], reporter: "list" });
