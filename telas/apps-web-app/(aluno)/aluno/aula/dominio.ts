import type { AtividadeAluno } from "../../../../../../packages/server/src/sala/atividade";
import type { DispositivoDaEscola, EtapaParaOAluno, RepositorioSala } from '../../../../../../packages/server/src/sala/tipos';
import { recursoParaOAluno, type RecursoParaOAluno } from '../../../../../../packages/server/src/sala/recurso';
import type { ServicoSala } from '../../../../../../packages/server/src/sala/servico';
import { mensagemDeDesbloqueio } from '../../../../lib/sala/mensagens';

export type SituacaoAluno = 'na_aula' | 'aguardando' | 'sem_aula';
/** A etapa como a tela recebe: recurso sem licença verificada nunca chega, e o interativo já vem decidido. */
export type EtapaDaTela = Omit<EtapaParaOAluno, 'recurso'> & { recurso: RecursoParaOAluno | null };
export const etapaDaTela = (e: EtapaParaOAluno | null | undefined): EtapaDaTela | null =>
  e ? { ...e, recurso: recursoParaOAluno(e.recurso) } : null;

export type EstadoAula = {
  situacao?: SituacaoAluno;
  mesa?: number;
  erro?: string;
  /** Etapa que o professor está mostrando (0050). `null`: nada em exibição. Só com `na_aula`. */
  etapa?: EtapaDaTela | null;
  /** Não deu para ler a etapa agora: a tela mantém a última e avisa. */
  etapaIndisponivel?: boolean;
  atividade?: AtividadeAluno | null;
  atividadeIndisponivel?: boolean;
};

/** O servidor confere a cada uso: aparelho existe, é mesa, está ativo. A escola vem do cadastro, nunca do navegador. */
export function aparelhoUsavel(d: DispositivoDaEscola | null): d is DispositivoDaEscola {
  return !!d && d.tipo === 'mesa' && d.ativo;
}

/**
 * Uma ida ao banco (0056), que já traz o cadastro: a escola vem dele, nunca do navegador.
 * `null`: aparelho inexistente, revogado ou que não é mesa.
 */
export async function estadoDoAluno(repo: RepositorioSala, aparelhoId: string): Promise<EstadoAula | null> {
  const e = await repo.estadoDoAparelho(aparelhoId);
  if (!e || !aparelhoUsavel(e.aparelho)) return null;
  const mesa = e.aparelho.numeroDaMesa;
  if (e.situacao !== 'na_aula') return { situacao: e.situacao, mesa };
  return {
    situacao: 'na_aula', mesa,
    atividade: e.atividade, atividadeIndisponivel: e.atividadeIndisponivel ?? false,
    ...(e.etapaIndisponivel ? { etapaIndisponivel: true } : { etapa: etapaDaTela(e.etapa) }),
  };
}

export async function situacaoDoAluno(repo: RepositorioSala, d: DispositivoDaEscola): Promise<EstadoAula> {
  return (await estadoDoAluno(repo, d.id)) ?? { situacao: 'sem_aula', mesa: d.numeroDaMesa };
}

export async function entrar(servico: ServicoSala, repo: RepositorioSala, d: DispositivoDaEscola, senha: string, ip: string): Promise<EstadoAula> {
  const r = await servico.desbloquear({ escolaId: d.escolaId, dispositivoId: d.id, senha }, { ip });
  if (!r.ok) return { ...(await situacaoDoAluno(repo, d)), erro: mensagemDeDesbloqueio[r.resultado === 'liberado' ? 'senha_errada' : r.resultado] };
  return situacaoDoAluno(repo, d);
}

/** Sair tira só este aparelho da lista de liberados; a aula e os outros seguem. Repetir não muda nada. */
export async function sair(repo: RepositorioSala, d: DispositivoDaEscola): Promise<EstadoAula> {
  const aula = await repo.aulaAbertaDaEscola(d.escolaId);
  // Retirada atômica (0037): não regrava a aula, então não reabre nem apaga quem entrou junto.
  if (aula?.desbloqueados.includes(d.id)) await repo.retirarAparelho(aula.aulaId, d.id);
  return situacaoDoAluno(repo, d);
}
