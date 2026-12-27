'use server';
import { revalidatePath } from 'next/cache';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { contextoInstalacao } from './dados';
import { EntradaDefinirSchema, EntradaSimularSchema, ResultadoSchema, SimulacaoSchema, erroRpc, type Resposta } from './modelo';
import type { z } from 'zod';

type Simulacao = z.infer<typeof SimulacaoSchema>;
type Resultado = z.infer<typeof ResultadoSchema>;

async function direcao() {
  const ctx = await contextoInstalacao();
  return ctx && ctx.sessao.perfil === 'direcao' ? ctx.cliente : null;
}

/** Quantos alunos mudam de situação. Sempre calculado no banco. */
export async function simular(entrada: unknown): Promise<Resposta<Simulacao>> {
  const e = EntradaSimularSchema.safeParse(entrada);
  if (!e.success) return erroRpc('22023');
  if (modoTesteAtivo()) return (await import('./teste')).simularTeste(e.data);
  const c = await direcao();
  if (!c) return erroRpc('42501');
  const { data, error } = await c.rpc('media_aprovacao_simular', { p: { escolaId: e.data.escola, anoLetivo: e.data.ano, media: e.data.media } });
  const s = SimulacaoSchema.safeParse(data);
  return error ? erroRpc(error.code, error.message) : s.success ? { ok: true, dados: s.data } : erroRpc();
}

export async function definir(entrada: unknown): Promise<Resposta<Resultado>> {
  const e = EntradaDefinirSchema.safeParse(entrada);
  if (!e.success) return erroRpc('22023');
  let r: Resposta<Resultado>;
  if (modoTesteAtivo()) r = await (await import('./teste')).definirTeste(e.data);
  else {
    const c = await direcao();
    if (!c) return erroRpc('42501');
    const { data, error } = await c.rpc('media_aprovacao_definir', { p: {
      escolaId: e.data.escola, anoLetivo: e.data.ano, media: e.data.media, pedido: e.data.pedido,
      ...(e.data.motivo ? { motivo: e.data.motivo } : {}), ...(e.data.alunosMudam === undefined ? {} : { alunosMudam: e.data.alunosMudam }),
    } });
    const s = ResultadoSchema.safeParse(data);
    r = error ? erroRpc(error.code, error.message) : s.success ? { ok: true, dados: s.data } : erroRpc();
  }
  if (r.ok || r.tipo === 'bloqueio') { revalidatePath('/gestao/instalacao'); revalidatePath('/gestao'); }
  return r;
}
