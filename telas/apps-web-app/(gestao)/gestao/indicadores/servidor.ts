'use server';

import { criarClienteServidor, obterSessao } from '../../../../lib/sessao/servidor';
import { escolherModo } from '../../../../lib/sessao/modo';
import { criarAdaptador, criarAdaptadorFalso, type Perfil, type Resultado, type Consulta } from './adaptador';

import { PeriodoSchema, periodoPadrao, type Periodo, funcaoAusente } from './periodo';

// Evita truncar escolas, turmas ou habilidades no limite padrão do PostgREST.
async function todas<T>(ler: (inicio: number, fim: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const linhas: T[] = [];
  for (let inicio = 0; ; inicio += 500) {
    const { data, error } = await ler(inicio, inicio + 499);
    if (error) throw error;
    linhas.push(...(data ?? []));
    if (!data || data.length < 500) return linhas;
  }
}

export async function carregarIndicadores(perfil: Perfil, periodo: Periodo = periodoPadrao()): Promise<Resultado> {
  const validacao = PeriodoSchema.safeParse(periodo);
  if (!validacao.success) return { estado: 'erro' };
  if (perfil !== 'direcao' && perfil !== 'secretaria') return { estado: 'sem-permissao' };
  if (escolherModo() === 'memoria') return criarAdaptadorFalso().carregar(perfil);
  try {
    const sessao = await obterSessao();
    if (!sessao || sessao.perfil !== perfil) return { estado: 'sem-permissao' };
    const vinculo = sessao.perfil === 'direcao' && sessao.escolaId
      ? { perfil: 'direcao' as const, pessoaId: sessao.usuarioId, escolaId: sessao.escolaId }
      : sessao.perfil === 'secretaria' && sessao.redeId
        ? { perfil: 'secretaria' as const, pessoaId: sessao.usuarioId, redeId: sessao.redeId } : null;
    if (!vinculo) return { estado: 'sem-permissao' };
    const cliente = await criarClienteServidor();
    if (!cliente) return { estado: 'erro' };
    const consulta: Consulta = {
      async turmas(escolaId) {
        return todas((inicio, fim) => cliente.from('turmas').select('id, nome').eq('escola_id', escolaId).order('id').range(inicio, fim));
      },
      async escolas(redeId) {
        return todas((inicio, fim) => cliente.from('escolas').select('id, nome').eq('rede_id', redeId).order('id').range(inicio, fim));
      },
      async presenca(nivel) {
        const turma = nivel === 'turma';
        const coluna = turma ? 'turma_id' : 'escola_id';
        return todas((inicio, fim) => (turma
          ? cliente.rpc('indicadores_presenca_turma_periodo', { p_inicio: periodo.inicio, p_fim: periodo.fim })
          : cliente.rpc('indicadores_presenca_escola_periodo', { p_inicio: periodo.inicio, p_fim: periodo.fim }))
          .select(`${coluna}, alunos, registros, percentual`).order(coluna).range(inicio, fim) as unknown as PromiseLike<{ data: Awaited<ReturnType<NonNullable<Consulta['presenca']>>> | null; error: unknown }>);
      },
      async ler(view) {
        const coluna = view === 'indicadores_turma_habilidade' ? 'turma_id' : 'escola_id';
        const data = await todas((inicio, fim) => (view === 'indicadores_turma_habilidade'
          ? cliente.rpc('indicadores_turma_habilidade_periodo', { p_inicio: periodo.inicio, p_fim: periodo.fim })
          : cliente.rpc('indicadores_escola_habilidade_periodo', { p_inicio: periodo.inicio, p_fim: periodo.fim }))
          .select(`${coluna}, habilidade, alunos, percentual_acerto`).order(coluna).order('habilidade').range(inicio, fim) as unknown as PromiseLike<{ data: Awaited<ReturnType<Consulta['ler']>> | null; error: unknown }>);
        return (data ?? []) as unknown as Awaited<ReturnType<Consulta['ler']>>;
      },
    };
    return criarAdaptador(vinculo, consulta).carregar(perfil);
  } catch (erro) { return { estado: funcaoAusente(erro) ? 'funcao-ausente' : 'erro' }; }
}
