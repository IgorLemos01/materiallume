'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { contextoGestaoProvas } from '../../../../lib/gestao-provas/acesso';
import { emLotes } from '../../../../lib/leitura/lotes';
import { lerTodas } from '../../../../lib/leitura/paginas';
import { agruparPorSituacao, materiasAbertas } from './dominio';

const ERRO = 'Não foi possível carregar. Tente novamente.';
const Id = z.uuid();

async function servico() { return import('../../../../../../packages/server/src/resultado-ano/servico'); }

/** Resultado de uma turma (ou da escola) no ano escolhido, com a média exigida e os avisos. Os detalhes de cada aluno vêm só ao abrir. */
export async function carregarResultadoDoAno(entrada: unknown = {}) {
  const filtro = z.object({ ano: z.number().int().min(2000).max(2100).optional(), turmaId: z.union([Id, z.literal('todas')]).optional() }).safeParse(entrada);
  if (!filtro.success) return { erro: 'Confira o ano e a turma.' };
  try {
    const ctx = await contextoGestaoProvas();
    if (!ctx) return { semPermissao: true as const };
    const { cliente: c, sessao } = ctx;
    const escolaId = sessao.escolaId!;
    const s = await servico();
    const catalogo = z.array(z.object({ id: Id, nome: z.string(), ano_letivo: z.number().int() })).parse(await lerTodas((i, f) => c.from('turmas').select('id,nome,ano_letivo', { count: 'exact' }).eq('escola_id', escolaId).order('ano_letivo', { ascending: false }).order('id').range(i, f), (t: { id: string }) => t.id));
    const anos = [...new Set(catalogo.map(t => t.ano_letivo))].sort((a, b) => b - a);
    const ano = filtro.data.ano ?? anos[0];
    if (!ano) return { vazio: true as const, direcao: sessao.perfil === 'direcao' };
    if (!anos.includes(ano)) return { erro: 'Este ano não tem turmas nesta escola.' };
    const opcoesTurma = catalogo.filter(t => t.ano_letivo === ano).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const turmaId = filtro.data.turmaId ?? opcoesTurma[0]!.id;
    if (turmaId !== 'todas' && !opcoesTurma.some(t => t.id === turmaId)) return { erro: 'Turma indisponível neste ano.' };
    const turmas = opcoesTurma.filter(t => turmaId === 'todas' || t.id === turmaId);
    const med = await c.from('escola_media_aprovacao').select('media').eq('escola_id', escolaId).eq('ano_letivo', ano).limit(1);
    if (med.error) return { erro: ERRO };
    const media = z.array(z.object({ media: z.coerce.number() })).parse(med.data)[0]?.media ?? null;
    const comAno = await emLotes(turmas, async t => { const r = await s.listarResultadoAno(c, { turmaId: t.id }); return { id: t.id, nome: t.nome, ano: r, abertas: materiasAbertas(r) }; });
    const avisos: Awaited<ReturnType<typeof s.listarAvisosDeResultado>>['itens'] = [];
    let depois: { depoisEm: string; depoisId: string } | null = null;
    const cursores = new Set<string>();
    for (;;) {
      const r = await s.listarAvisosDeResultado(c, { escolaId, limite: 100, ...(depois ?? {}) });
      avisos.push(...r.itens.filter(v => v.anoLetivo === ano && (turmaId === 'todas' || v.turmaId === turmaId)));
      const ult2 = r.itens.at(-1);
      if (!r.temMais) break;
      if (!ult2 || cursores.has(ult2.id)) throw new Error('Paginação sem avanço');
      cursores.add(ult2.id);
      depois = { depoisEm: ult2.criadoEm, depoisId: ult2.id };
    }
    return { escolaId, ano, anos, turmaId, opcoesTurma, mediaExigida: media, direcao: sessao.perfil === 'direcao', turmas: comAno, grupos: agruparPorSituacao(comAno), avisos };
  } catch { return { erro: ERRO }; }
}

/** Quantos alunos ainda têm prova sem nota, lido na hora de conferir o encerramento. */
export async function conferirMateria(entrada: { turmaId: string; disciplina: string }) {
  try {
    const ctx = await contextoGestaoProvas();
    if (!ctx) return { erro: 'Você não tem permissão para isso.' };
    const r = await (await servico()).listarResultadoMateria(ctx.cliente, { turmaId: entrada.turmaId, disciplina: entrada.disciplina });
    return { pendentes: r.itens.filter(i => i.pendentes > 0).length };
  } catch { return { erro: ERRO }; }
}

/** Notas publicadas e recuperação de um aluno, lidas só quando alguém abre. */
export async function conferirAluno(entrada: { turmaId: string; alunoId: string; disciplinas: string[] }) {
  try {
    const { turmaId, alunoId, disciplinas } = z.object({ turmaId: Id, alunoId: Id, disciplinas: z.array(z.string()).max(60) }).parse(entrada);
    const ctx = await contextoGestaoProvas();
    if (!ctx) return { erro: 'Você não tem permissão para isso.' };
    const c = ctx.cliente; const s = await servico();
    const [materias, provas, notas] = await Promise.all([
      emLotes(disciplinas, async disciplina => {
        const i = (await s.listarResultadoMateria(c, { turmaId, disciplina })).itens.find(x => x.alunoId === alunoId);
        return { disciplina, pendentes: i?.pendentes ?? 0, recuperacaoNota: i?.recuperacaoNota ?? null };
      }),
      lerTodas<{ id: string }>((i, f) => c.from('avaliacoes').select('id,disciplina,titulo,data', { count: 'exact' }).eq('turma_id', turmaId).order('id').range(i, f), x => x.id),
      lerTodas<{ id: string }>((i, f) => c.from('notas').select('id,avaliacao_id,valor', { count: 'exact' }).eq('aluno_id', alunoId).eq('estado', 'publicada').order('id').range(i, f), x => x.id),
    ]);
    const prova = new Map(z.array(z.object({ id: Id, disciplina: z.string(), titulo: z.string(), data: z.string() })).parse(provas).map(x => [x.id, x]));
    const lista = z.array(z.object({ id: Id, avaliacao_id: Id, valor: z.coerce.number() })).parse(notas).flatMap(n => {
      const a = prova.get(n.avaliacao_id);
      return a ? [{ id: n.id, disciplina: a.disciplina, titulo: a.titulo, data: a.data, valor: n.valor }] : [];
    });
    return { materias, notas: lista.sort((a, b) => a.disciplina.localeCompare(b.disciplina, 'pt-BR') || a.data.localeCompare(b.data)) };
  } catch { return { erro: ERRO }; }
}

async function agir<T>(papel: 'gestao' | 'direcao', f: (s: Awaited<ReturnType<typeof servico>>, c: NonNullable<Awaited<ReturnType<typeof contextoGestaoProvas>>>['cliente'], escolaId: string) => Promise<T>) {
  try {
    const ctx = await contextoGestaoProvas();
    if (!ctx || (papel === 'direcao' && ctx.sessao.perfil !== 'direcao')) return { erro: 'Você não tem permissão para isso.' };
    const s = await servico();
    try { const r = await f(s, ctx.cliente, ctx.sessao.escolaId!); revalidatePath('/gestao/resultado-ano'); return { ok: true as const, resultado: r }; }
    catch (e) { return { erro: e instanceof s.ErroResultadoAno ? e.mensagem : ERRO }; }
  } catch { return { erro: ERRO }; }
}

export async function encerrar(entrada: unknown) { return agir('gestao', (s, c) => s.encerrarMateria(c, entrada)); }
export async function confirmar(entrada: { anoLetivo: number; alunoId: string; pedido: string }) {
  return agir('direcao', (s, c, escolaId) => s.confirmarRetencao(c, { ...entrada, escolaId }));
}
export async function desfazer(entrada: { anoLetivo: number; alunoId: string; pedido: string; motivo: string }) {
  return agir('direcao', (s, c, escolaId) => s.desfazerRetencao(c, { ...entrada, escolaId }));
}
