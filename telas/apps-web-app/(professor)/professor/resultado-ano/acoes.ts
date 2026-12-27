'use server';
import { z } from 'zod';
import { lerTodas } from '../../../../lib/leitura/paginas';
import { criarClienteServidor, obterSessao } from '../../../../lib/sessao/servidor';

const ERRO = 'Não foi possível carregar. Tente novamente.';
const Id = z.uuid();

/** Turmas e matérias do professor (lotação vigente). Lista lida por inteiro. */
export async function consultarMateriasDoProfessor() {
  try {
    const s = await obterSessao();
    const c = await criarClienteServidor();
    if (s?.perfil !== 'professor') return { semPermissao: true as const };
    if (!c) return { erro: 'Conexão indisponível.' };
    const l = z.array(z.object({ turma_id: Id, componente: z.string() })).parse(await lerTodas<{ turma_id: string; componente: string }>((de, ate) =>
      c.rpc('prova_disciplinas', {}, { count: 'exact' }).order('turma_id').order('componente').range(de, ate), x => JSON.stringify([x.turma_id, x.componente])));
    const ids = [...new Set(l.map(x => x.turma_id))];
    const turmas = ids.length ? z.array(z.object({ id: Id, nome: z.string() })).parse(await lerTodas<{ id: string; nome: string }>((de, ate) =>
      c.from('turmas').select('id,nome', { count: 'exact' }).in('id', ids).order('id').range(de, ate), x => x.id)) : [];
    const nome = new Map(turmas.map(t => [t.id, t.nome]));
    return { materias: l.map(x => ({ turmaId: x.turma_id, disciplina: x.componente, turma: nome.get(x.turma_id) ?? 'Turma' })) };
  } catch { return { erro: ERRO }; }
}

/** Média do ano de cada aluno, média da escola e situação, de uma matéria. */
export async function consultarResultadoMateria(entrada: unknown) {
  try {
    const s = await obterSessao();
    const c = await criarClienteServidor();
    if (s?.perfil !== 'professor') return { semPermissao: true as const };
    if (!c) return { erro: 'Conexão indisponível.' };
    const { listarResultadoMateria, ErroResultadoAno } = await import('../../../../../../packages/server/src/resultado-ano/servico');
    try { return { resultado: await listarResultadoMateria(c, entrada) }; }
    catch (e) {
      if (e instanceof ErroResultadoAno) return e.codigo === 'sem_permissao' ? { semPermissao: true as const } : { erro: e.mensagem };
      throw e;
    }
  } catch { return { erro: ERRO }; }
}

/** Habilidades de menor acerto da turma no ano. Só percentuais por habilidade: nenhum nome nem nota de aluno. */
export async function consultarHabilidadesDaTurma(turmaId: string, disciplina: string) {
  try {
    const s = await obterSessao();
    const c = await criarClienteServidor();
    if (s?.perfil !== 'professor') return { semPermissao: true as const };
    if (!c) return { erro: 'Conexão indisponível.' };
    const { data, error } = await c.rpc('indicadores_turma_habilidades', { p: { turmaId: Id.parse(turmaId) } });
    if (error) return { erro: ERRO };
    const h = z.array(z.object({ habilidade: z.string(), percentual: z.number() })).parse(data);
    const provas = z.array(z.object({ id: Id })).parse(await lerTodas<{ id: string }>((de, ate) => c.from('avaliacoes').select('id', { count: 'exact' }).eq('turma_id', Id.parse(turmaId)).eq('disciplina', z.string().trim().min(1).parse(disciplina)).order('id').range(de, ate), x => x.id));
    const habilidades = new Set<string>();
    for (const prova of provas) {
      const questoes = z.array(z.object({ id: Id, habilidade: z.string().nullable() })).parse(await lerTodas<{ id: string; habilidade: string | null }>((de, ate) => c.from('questoes').select('id,habilidade', { count: 'exact' }).eq('avaliacao_id', prova.id).order('id').range(de, ate), x => x.id));
      for (const q of questoes) if (q.habilidade) habilidades.add(q.habilidade);
    }
    return { habilidades: h.filter(x => habilidades.has(x.habilidade)) };
  } catch { return { erro: ERRO }; }
}

/** Cria a prova de recuperação só depois do clique. `pedido` nasce na tela: repetir o clique devolve a mesma prova. */
export async function gerarRecuperacao(entrada: unknown) {
  try {
    const s = await obterSessao();
    const c = await criarClienteServidor();
    if (s?.perfil !== 'professor' || !c) return { erro: 'Você não tem permissão para isso.' };
    const { criarRecuperacao, ErroResultadoAno } = await import('../../../../../../packages/server/src/resultado-ano/servico');
    try { const r = await criarRecuperacao(c, entrada); return { avaliacaoId: r.avaliacaoId, repetido: r.repetido }; }
    catch (e) { return { erro: e instanceof ErroResultadoAno ? e.mensagem : ERRO }; }
  } catch { return { erro: ERRO }; }
}
