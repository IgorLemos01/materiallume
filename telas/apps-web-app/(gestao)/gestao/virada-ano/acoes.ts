'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { emLotes } from '../../../../lib/leitura/lotes';
import { lerTodas } from '../../../../lib/leitura/paginas';
import { EntradaSchema, PedidoAplicarSchema, PedidoDesfazerSchema, ReferenciasSchema, ResultadoAplicarSchema, SimulacaoSchema, erroRpc, type Referencias, type ResultadoAplicar, type Resposta, type Simulacao } from './modelo';

const invalido = erroRpc('22023');
const ReferenciaAno = z.object({ escola: z.uuid(), origem: z.number().int().min(2000).max(2098) });

/** Cada chamada refaz a simulação no servidor. A tela nunca calcula sozinha. */
export async function simular(entrada: unknown): Promise<Resposta<Simulacao>> {
  const e = EntradaSchema.safeParse(entrada);
  if (!e.success) return invalido;
  if (modoTesteAtivo()) return (await import('./teste')).simularTeste(e.data);
  const contexto = await contextoClassroom();
  if (!contexto) return erroRpc('42501');
  const { data, error } = await contexto.cliente.rpc('virada_ano_simular', { p: e.data });
  if (error) return erroRpc(error.code, error.message);
  const s = SimulacaoSchema.safeParse(data);
  return s.success ? { ok: true, dados: s.data } : erroRpc();
}

/** Nomes de alunos, turmas de origem e professores. Só para mostrar na tela; não vão para URL, log nem armazenamento. */
export async function referencias(pedido: unknown): Promise<Resposta<Referencias>> {
  const p = ReferenciaAno.safeParse(pedido);
  if (!p.success) return invalido;
  if (modoTesteAtivo()) return (await import('./teste')).referenciasTeste(p.data.escola);
  const contexto = await contextoClassroom();
  if (!contexto) return erroRpc('42501');
  const c = contexto.cliente;
  try {
    const alunos = await lerTodas<{ id: string; nome: string; matricula: string }>((i, f) => c.from('alunos').select('id,nome,matricula', { count: 'exact' }).eq('escola_id', p.data.escola).order('id').range(i, f), a => a.id);
    const turmas = await lerTodas<{ id: string; codigo: string; nome: string }>((i, f) => c.from('turmas').select('id,codigo,nome', { count: 'exact' }).eq('escola_id', p.data.escola).eq('ano_letivo', p.data.origem).order('id').range(i, f), t => t.id);
    const professores = await lerTodas<{ id: string; nome: string }>((i, f) => c.rpc('gestao_equipe_professores', { p_escola: p.data.escola }, { count: 'exact' }).order('id').range(i, f), x => x.id)
      .catch(() => [] as { id: string; nome: string }[]); // sem a função de equipe, a lista de professores fica vazia e o resto segue
    const r = ReferenciasSchema.safeParse({ alunos, turmas, professores });
    return r.success ? { ok: true, dados: r.data } : erroRpc();
  } catch { return erroRpc(); }
}

export async function aplicar(pedido: unknown): Promise<Resposta<ResultadoAplicar>> {
  const p = PedidoAplicarSchema.safeParse(pedido);
  if (!p.success) return invalido;
  let resposta: Resposta<ResultadoAplicar>;
  if (modoTesteAtivo()) resposta = await (await import('./teste')).aplicarTeste(p.data);
  else {
    const contexto = await contextoClassroom();
    if (!contexto) return erroRpc('42501');
    const { data, error } = await contexto.cliente.rpc('virada_ano_aplicar', { p: p.data.entrada, p_versao: p.data.versao, p_pedido: p.data.pedido, p_confirmado: true });
    const r = ResultadoAplicarSchema.safeParse(data);
    resposta = error ? erroRpc(error.code, error.message) : r.success ? { ok: true, dados: r.data } : erroRpc();
  }
  if (resposta.ok) revalidatePath('/gestao/virada-ano');
  return resposta;
}

export async function desfazer(pedido: unknown): Promise<Resposta<{ desfeita: true }>> {
  const p = PedidoDesfazerSchema.safeParse(pedido);
  if (!p.success) return invalido;
  let resposta: Resposta<{ desfeita: true }>;
  if (modoTesteAtivo()) resposta = await (await import('./teste')).desfazerTeste(p.data);
  else {
    const contexto = await contextoClassroom();
    if (!contexto || contexto.sessao.perfil !== 'direcao') return erroRpc('42501');
    const { error } = await contexto.cliente.rpc('virada_ano_desfazer', { p_virada: p.data.virada, p_pedido: p.data.pedido });
    resposta = error ? erroRpc(error.code, error.message) : { ok: true, dados: { desfeita: true } };
  }
  if (resposta.ok || resposta.tipo === 'bloqueio') revalidatePath('/gestao/virada-ano');
  return resposta;
}

/** Resultado oficial para a primeira conferência. Não aplica a virada. */
export async function resultados(pedido: unknown): Promise<Resposta<import('./resultados').Sugestoes>> {
  const p = ReferenciaAno.safeParse(pedido);
  if (!p.success) return invalido;
  if (modoTesteAtivo()) return { ok: true, dados: { usaResultado: false, passou: [], retidos: {}, prontas: [] } };
  const ctx = await contextoClassroom();
  if (!ctx) return erroRpc('42501');
  try {
    const { listarResultadoAno } = await import('../../../../../../packages/server/src/resultado-ano/servico');
    const { sugerirResultados } = await import('./resultados');
    const c = ctx.cliente;
    const ler = async (ano: number) => z.array(z.object({ id: z.uuid(), codigo: z.string(), serie: z.string().nullable().transform(v => v ?? ''), turno: z.enum(['manha', 'tarde', 'integral', 'noite']) })).parse(await lerTodas((i, f) => c.from('turmas').select('id,codigo,serie,turno', { count: 'exact' }).eq('escola_id', p.data.escola).eq('ano_letivo', ano).order('id').range(i, f), (t: { id: string }) => t.id));
    const [turmas, prontas] = await Promise.all([ler(p.data.origem), ler(p.data.origem + 1)]);
    return { ok: true, dados: sugerirResultados(await emLotes(turmas, async t => ({ ...t, resultado: await listarResultadoAno(c, { turmaId: t.id }) })), prontas.map(({ codigo, serie, turno }) => ({ codigo, serie, turno }))) };
  } catch { return erroRpc(); }
}
