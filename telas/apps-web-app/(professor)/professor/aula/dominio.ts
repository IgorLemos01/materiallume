import type { AtividadeProfessor } from "../../../../../../packages/server/src/sala/atividade";
import type { AtorDaSala, ExibicaoDaAula, PlanoDaAula, RepositorioSala } from '../../../../../../packages/server/src/sala/tipos';
import type { ServicoSala } from '../../../../../../packages/server/src/sala/servico';
import { LIMITE_ALUNOS_POR_APARELHO } from '../../../../../../packages/contracts/src/sala-aula';
import { mensagemDeErroSala } from '../../../../lib/sala/mensagens';

export type TurmaDoProfessor = { id: string; escolaId: string; nome: string };
export type AparelhoNaAula = { id: string; mesa: number | null; alunos: number; alunoIds: string[] };
export type AlunoDaTurma = { id: string; nome: string };
export type AulaVista = {
  aulaId: string; turmaId: string; expiraEm: string; aparelhos: AparelhoNaAula[];
  /** Alunos já marcados presentes sem mesa na conferência (0047). */
  presentesSemMesa: string[];
  /** Plano fixado ao abrir (0049). `null`: aula sem plano. */
  plano: PlanoDaAula | null;
  /** O plano existe mas não carregou agora: a tela avisa, nunca finge "sem plano". */
  planoIndisponivel?: boolean;
  /** Etapa mostrada à turma e recado guardado (0050). */
  exibicao: ExibicaoDaAula;
  atividade?: AtividadeProfessor | null;
  atividadeIndisponivel?: boolean;
};
export type Retorno = { aula?: AulaVista | null; senha?: string; erro?: string };

/** Erro do banco não vira "nenhuma turma": quem chama trata como indisponível. */
export function turmasDaConsulta(r: { data: unknown; error: unknown }): TurmaDoProfessor[] {
  if (r.error || !Array.isArray(r.data)) throw new Error('turmas_indisponiveis');
  return (r.data as { id: string; escola_id: string; nome: string }[]).map((t) => ({ id: t.id, escolaId: t.escola_id, nome: t.nome }));
}

/** Só a aula aberta por este professor; os outros nunca veem a de colegas. Uma ida ao banco (0056). */
export async function aulaDoProfessor(repo: RepositorioSala, escolaId: string, professorId: string): Promise<AulaVista | null> {
  const p = await repo.painelDoProfessor(escolaId, professorId);
  if (!p) return null;
  const aparelhos = p.aula.desbloqueados.map((id): AparelhoNaAula => ({
    id,
    mesa: p.mesas[id] ?? null,
    alunos: p.aula.mesas[id]?.length ?? 0,
    alunoIds: [...(p.aula.mesas[id] ?? [])],
  }));
  aparelhos.sort((a, b) => (a.mesa ?? 999) - (b.mesa ?? 999) || a.id.localeCompare(b.id));
  return {
    atividade: p.atividade, atividadeIndisponivel: p.atividadeIndisponivel ?? false,
    aulaId: p.aula.aulaId, turmaId: p.aula.turmaId, expiraEm: p.aula.senhaExpiraEm, aparelhos, presentesSemMesa: p.presentesSemMesa,
    plano: p.plano, exibicao: p.exibicao ?? { etapa: null, recado: '' },
    ...(p.planoIndisponivel ? { planoIndisponivel: true } : {}),
  };
}

export async function abrir(servico: ServicoSala, repo: RepositorioSala, turma: TurmaDoProfessor, ator: AtorDaSala, aulaId: string, planoId?: string): Promise<Retorno> {
  const r = await servico.abrirAula({ escolaId: turma.escolaId, turmaId: turma.id, aulaId }, ator, planoId);
  if (!r.ok) return { erro: mensagemDeErroSala[r.erro], aula: await aulaDoProfessor(repo, turma.escolaId, ator.usuarioId) };
  return { senha: r.senha, aula: await aulaDoProfessor(repo, turma.escolaId, ator.usuarioId) };
}

export async function renovar(servico: ServicoSala, repo: RepositorioSala, escolaId: string, aulaId: string, ator: AtorDaSala): Promise<Retorno> {
  const r = await servico.renovarSenha(aulaId, ator);
  if (!r.ok) return { erro: mensagemDeErroSala[r.erro], aula: await aulaDoProfessor(repo, escolaId, ator.usuarioId) };
  return { senha: r.senha, aula: await aulaDoProfessor(repo, escolaId, ator.usuarioId) };
}

export async function encerrar(servico: ServicoSala, repo: RepositorioSala, escolaId: string, aulaId: string, ator: AtorDaSala): Promise<Retorno> {
  const r = await servico.fecharAula(aulaId, ator);
  if (!r.ok) return { erro: mensagemDeErroSala[r.erro], aula: await aulaDoProfessor(repo, escolaId, ator.usuarioId) };
  return { aula: null };
}

/** Matrículas ativas com o nome do aluno (nome real só nesta tela do professor, nunca em prompt). */
export function alunosDaConsulta(r: { data: unknown; error: unknown }): AlunoDaTurma[] {
  if (r.error || !Array.isArray(r.data)) throw new Error('alunos_indisponiveis');
  const lista: AlunoDaTurma[] = [];
  for (const linha of r.data as { alunos: unknown }[]) {
    const a = (Array.isArray(linha.alunos) ? linha.alunos[0] : linha.alunos) as { id?: unknown; nome?: unknown } | undefined;
    if (a && typeof a.id === 'string' && typeof a.nome === 'string') lista.push({ id: a.id, nome: a.nome });
  }
  return lista.sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
}

/** Põe ou tira um aluno de uma mesa. Lê a mesa de novo a cada pedido; o motor decide a corrida. */
export async function mexerNaMesa(
  servico: ServicoSala, repo: RepositorioSala, escolaId: string, aulaId: string,
  dispositivoId: string, alunoId: string, acao: 'por' | 'tirar', ator: AtorDaSala,
): Promise<Retorno> {
  const atual = await repo.aula(aulaId);
  const recarregar = () => aulaDoProfessor(repo, escolaId, ator.usuarioId);
  if (!atual || atual.escolaId !== escolaId) return { erro: mensagemDeErroSala.aula_inexistente, aula: await recarregar() };
  const lista = atual.mesas[dispositivoId] ?? [];
  const nova = acao === 'por' ? (lista.includes(alunoId) ? lista : [...lista, alunoId]) : lista.filter((a) => a !== alunoId);
  if (nova.length > LIMITE_ALUNOS_POR_APARELHO) return { erro: `Cada mesa tem até ${LIMITE_ALUNOS_POR_APARELHO} alunos.`, aula: await recarregar() };
  const r = await servico.atribuirAlunos({ aulaId, dispositivoId, alunoIds: nova }, ator);
  if (!r.ok) {
    const erro = r.erro === 'aluno_em_outra_mesa'
      ? 'Outro pedido já pôs este aluno em outra mesa. Mostramos a situação atual.'
      : mensagemDeErroSala[r.erro];
    return { erro, aula: await recarregar() };
  }
  return { aula: await recarregar() };
}

/** Marca uma etapa do plano como feita e devolve a aula como está agora. */
export async function marcarEtapa(servico: ServicoSala, repo: RepositorioSala, escolaId: string, aulaId: string, etapa: number, ator: AtorDaSala): Promise<Retorno> {
  const r = await servico.marcarEtapa(aulaId, etapa, ator);
  const aula = await aulaDoProfessor(repo, escolaId, ator.usuarioId);
  return r.ok ? { aula } : { erro: mensagemDeErroSala[r.erro], aula };
}

/** Mostra uma etapa à turma (ou para: `etapa` null) e devolve a aula como está agora. */
export async function exibirEtapa(servico: ServicoSala, repo: RepositorioSala, escolaId: string, aulaId: string, etapa: number | null, recado: string, ator: AtorDaSala): Promise<Retorno> {
  const r = await servico.exibirEtapa(aulaId, etapa, recado, ator);
  const aula = await aulaDoProfessor(repo, escolaId, ator.usuarioId);
  return r.ok ? { aula } : { erro: mensagemDeErroSala[r.erro], aula };
}
