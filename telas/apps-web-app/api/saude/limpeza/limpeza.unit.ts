import { test, expect } from '@playwright/test';
import { criarLimite } from '../saude';
import { responder } from './limpeza';
import { GET } from './route';

const SEGREDO = 'segredo-ficticio-com-mais-de-32-letras-abc';
const env = { LUME_SAUDE_SEGREDO: SEGREDO };
const pedido = (auth?: string) => new Request('http://x/api/saude/limpeza', { headers: auth ? { authorization: auth } : {} });
const ok = (atrasada: boolean) => async () => ({ atrasada, tarefas: { manuscrito: '2026-12-13T10:00:00Z' } });
const chamar = (auth: string | undefined, consulta: () => Promise<unknown>, e = env) =>
  responder(pedido(auth), consulta, criarLimite(), e);

test('sem a variável (ou curta demais) a rota responde 404', async () => {
  expect((await chamar(`Bearer ${SEGREDO}`, ok(false), {} as never)).status).toBe(404);
  expect((await chamar('Bearer curto', ok(false), { LUME_SAUDE_SEGREDO: 'curto' })).status).toBe(404);
  const antes = process.env.LUME_SAUDE_SEGREDO; delete process.env.LUME_SAUDE_SEGREDO;
  expect((await GET(pedido())).status).toBe(404);
  if (antes) process.env.LUME_SAUDE_SEGREDO = antes;
});

test('sem segredo ou com segredo errado: 401', async () => {
  for (const auth of [undefined, 'Bearer errado', `Bearer ${SEGREDO}x`, SEGREDO, 'Basic abc']) {
    const r = await chamar(auth, ok(false));
    expect(r.status).toBe(401);
    expect(await r.text()).not.toContain('em_dia');
  }
});

test('em dia: 200 e só a situação', async () => {
  const r = await chamar(`Bearer ${SEGREDO}`, ok(false));
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ situacao: 'em_dia' });
});

test('atrasada: 503 sem detalhe', async () => {
  const r = await chamar(`Bearer ${SEGREDO}`, ok(true));
  expect(r.status).toBe(503);
  expect(await r.json()).toEqual({ situacao: 'atrasada' });
});

test('função inexistente, erro ou resposta estranha: indisponível, 503, sem detalhe', async () => {
  for (const consulta of [async () => undefined, async () => { throw new Error('function limpeza_saude() does not exist'); }, async () => ({ atrasada: 'x' })]) {
    const r = await chamar(`Bearer ${SEGREDO}`, consulta);
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ situacao: 'indisponivel' });
  }
});

test('limite de pedidos como em /api/saude', async () => {
  const limitar = criarLimite(2);
  const f = () => responder(pedido(`Bearer ${SEGREDO}`), ok(false), limitar, env);
  await f(); await f();
  const r = await f();
  expect(r.status).toBe(429);
  expect(r.headers.get('retry-after')).toBeTruthy();
});
