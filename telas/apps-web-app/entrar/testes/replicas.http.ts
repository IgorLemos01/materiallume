import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
const base = Number(process.env.LUME_PORTA_BASE ?? 38100);
const auth = `http://127.0.0.1:${base + 97}`;
const copiaB = `http://127.0.0.1:${base + 98}`;
const senha = 'senha-ficticia-recuperada';

test('duas cópias: revogação impede nova troca e renovação; JWT emitido dura só até exp', async ({ request, baseURL }) => {
  await request.post(`${auth}/teste/reset`, { data: { perfil: 'professor' } });
  const login = await request.post(`${auth}/auth/v1/token?grant_type=password`, { data: {} });
  const antiga = await login.json();
  const claims = JSON.parse(Buffer.from(antiga.access_token.split('.')[1], 'base64url').toString());
  expect(claims.exp - claims.iat).toBe(900);
  const headers = { origin: baseURL!, 'Idempotency-Key': randomUUID() };
  expect((await request.post('/api/sessao/nova-senha', { headers, data: { token: 'token-ficticio-valido-para-recuperacao' } })).status()).toBe(200);
  const cookie = (await request.storageState()).cookies.find(c => c.name === 'lume-recuperacao-senha')!;
  expect((await request.put('/api/sessao/nova-senha', { headers, data: { senha } })).status()).toBe(200);
  // Reapresenta o selo antigo à outra cópia, sem compartilhar os Maps do processo A.
  const repetida = await request.put(`${copiaB}/api/sessao/nova-senha`, {
    headers: { origin: copiaB, 'Idempotency-Key': randomUUID(), cookie: `${cookie.name}=${cookie.value}` }, data: { senha: 'outra-senha-ficticia-longa' },
  });
  const recusa = await repetida.json();
  expect(repetida.status(), JSON.stringify(recusa)).toBe(401);
  expect(recusa).toEqual({ erro: 'Link inválido, vencido ou já usado. Peça outro link.' });
  expect(await (await request.get(`${auth}/teste/estado`)).json()).toMatchObject({ trocas: 1, ultimaSaida: 'global' });
  expect((await request.post(`${auth}/auth/v1/token?grant_type=refresh_token`, { data: { refresh_token: antiga.refresh_token } })).status()).toBe(400);
  const bearer = { authorization: `Bearer ${antiga.access_token}` };
  expect((await request.post(`${auth}/teste/acesso`, { headers: bearer, data: { agora: claims.exp - 1 } })).status()).toBe(200);
  expect((await request.post(`${auth}/teste/acesso`, { headers: bearer, data: { agora: claims.exp } })).status()).toBe(401);
});
