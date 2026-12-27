import { test, expect } from '@playwright/test';
import { erroRpc, formatarData, formatarMedia, lerMedia } from './modelo';

test('lerMedia aceita 0 a 10 com uma casa e vírgula', () => {
  expect(lerMedia('6')).toBe(6); expect(lerMedia('6,5')).toBe(6.5); expect(lerMedia(' 10 ')).toBe(10); expect(lerMedia('0')).toBe(0);
});
test('lerMedia recusa o resto', () => {
  for (const t of ['', '10,1', '-1', '6,25', 'seis', '11', '6.', '.5']) expect(lerMedia(t), t).toBeNull();
});
test('formatação em português e data DD/MM/AAAA', () => {
  expect(formatarMedia(6)).toBe('6,0');
  expect(formatarData('2026-12-14T02:00:00Z')).toBe('13/12/2026');
});
test('erros do banco viram frases curtas', () => {
  expect(erroRpc('42501').tipo).toBe('permissao'); expect(erroRpc('40001').tipo).toBe('mudou');
  expect(erroRpc('55000', 'ano letivo encerrado pela virada').tipo).toBe('bloqueio'); expect(erroRpc('PGRST202').tipo).toBe('indisponivel');
});
