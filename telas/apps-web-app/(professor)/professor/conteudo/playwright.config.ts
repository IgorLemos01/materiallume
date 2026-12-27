import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { defineConfig } from '@playwright/test';

const porta = Number(process.env.LUME_PORTA_BASE ?? 38100) + 66;
const portaOcr = Number(process.env.LUME_PORTA_BASE ?? 38100) + 67;
const segredo = 'segredo-ficticio-do-conteudo-e2e-000000';
const raiz = resolve(__dirname, '../../../../../../');

/** Usa o serviço Python real quando houver um interpretador com as dependências. */
function pythonDoServico(): string | null {
  const candidatos = new Set<string>();
  if (process.env.LUME_OCR_PYTHON) candidatos.add(process.env.LUME_OCR_PYTHON);
  candidatos.add(resolve(raiz, 'services/ocr/.venv/bin/python'));
  try {
    const comum = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    candidatos.add(resolve(dirname(comum), 'services/ocr/.venv/bin/python'));
  } catch { /* repositório sem git: tenta só os caminhos locais */ }
  candidatos.add('python3');
  for (const python of candidatos) {
    if (python !== 'python3' && !existsSync(python)) continue;
    try {
      execFileSync(python, ['-c', 'import pypdfium2, cv2, PIL'], { stdio: 'ignore' });
      return python;
    } catch { /* falta dependência: tenta o próximo */ }
  }
  return null;
}

const python = pythonDoServico();
const next = {
  cwd: resolve(raiz, 'apps/web'),
  command: `pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`,
  url: `http://127.0.0.1:${porta}`,
  timeout: 120_000,
  reuseExistingServer: false,
  env: {
    LUME_E2E: '1', NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
    ...(python ? { LUME_OCR_URL: `http://127.0.0.1:${portaOcr}`, LUME_OCR_SEGREDO: segredo } : {}),
  },
};
const ocr = {
  cwd: resolve(raiz, 'services/ocr'),
  command: `"${python}" -m servico`,
  port: portaOcr,
  timeout: 60_000,
  reuseExistingServer: false,
  env: { PATH: process.env.PATH ?? '', PYTHONPATH: resolve(raiz, 'services/ocr'), LUME_OCR_SEGREDO: segredo, LUME_OCR_PORTA: String(portaOcr) },
};

export default defineConfig({
  testDir: '.', testMatch: '*.spec.ts', workers: 1, timeout: 120_000,
  metadata: { ocrReal: Boolean(python) },
  use: { baseURL: `http://127.0.0.1:${porta}`, headless: true },
  webServer: python ? [next, ocr] : [next],
});
