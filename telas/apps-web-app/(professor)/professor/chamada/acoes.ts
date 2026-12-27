'use server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { escolherModo } from '../../../../lib/sessao/modo';
import { criarClienteServidor, obterSessao } from '../../../../lib/sessao/servidor';
import { cookieSessaoTeste, lerSessaoTeste } from '../../../../lib/sessao-teste';
import { ESCOLA_TESTE, PROFESSOR_TESTE, TURMA_TESTE, servicoDaSala } from '../../../../lib/sala/contexto';
import { mensagemDeCorrecao } from '../../../../lib/sala/mensagens';
import { alunosDaChamada } from '../aula/acoes';
import { turmasDaConsulta, type TurmaDoProfessor } from '../aula/dominio';
import { diaValido, lerChamada, voltaSemMesa, type AulaNaChamadaView } from './dominio';

const SEM_PERMISSAO = 'Sem permissão. Entre com seu perfil de professor.';
const INDISPONIVEL = 'A chamada está indisponível agora. Tente de novo em instantes.';

async function professorAtual(): Promise<{ usuarioId: string; turmas: TurmaDoProfessor[] } | null> {
  if (escolherModo() === 'memoria') {
    if (lerSessaoTeste((await cookies()).get(cookieSessaoTeste)?.value) !== 'professor') return null;
    return { usuarioId: PROFESSOR_TESTE, turmas: [{ id: TURMA_TESTE, escolaId: ESCOLA_TESTE, nome: 'Turma de demonstração' }] };
  }
  const sessao = await obterSessao();
  const cliente = await criarClienteServidor();
  if (!sessao || sessao.perfil !== 'professor' || !cliente) return null;
  return { usuarioId: sessao.usuarioId, turmas: turmasDaConsulta(await cliente.from('turmas').select('id, escola_id, nome').order('nome')) };
}

export type RetornoChamada = { turmas: TurmaDoProfessor[]; chamadas?: AulaNaChamadaView[]; erro?: string };

/** Carrega a tela inteira: turmas do professor e, se escolhida, a chamada do dia. */
export async function carregarPagina(turmaId: string, dia: string): Promise<RetornoChamada> {
  let turmas: TurmaDoProfessor[] = [];
  try {
    const prof = await professorAtual();
    if (!prof) return { turmas, erro: SEM_PERMISSAO };
    turmas = prof.turmas;
    if (!turmaId) return { turmas };
    const id = z.uuid().safeParse(turmaId);
    if (!id.success || !turmas.some((t) => t.id === id.data)) return { turmas, erro: 'Escolha uma das suas turmas.' };
    if (!diaValido(dia)) return { turmas, erro: 'Escolha um dia válido.' };
    const sala = servicoDaSala();
    if (!sala) return { turmas, erro: INDISPONIVEL };
    const alunos = await alunosDaChamada(id.data, dia);
    if (alunos.erro) return { turmas, erro: alunos.erro };
    return { turmas, chamadas: await lerChamada(sala.repo, id.data, dia, prof.usuarioId, alunos.alunos) };
  } catch {
    return { turmas, erro: INDISPONIVEL };
  }
}

const SituacaoSchema = z.enum(['presente', 'atrasado', 'faltou', 'falta_justificada']);

const CorrecaoSchema = z.object({
  turmaId: z.uuid(), dia: z.iso.date(), aulaId: z.string().trim().min(1).max(64), alunoId: z.uuid(),
  /** Situação pedida e a que a aba viu; a segunda detecta a outra aba (0066). */
  situacao: SituacaoSchema, antes: SituacaoSchema,
});

/** Correção de um aluno. Reenvio é idempotente; o banco decide o prazo, a lotação e o conflito entre abas. */
export async function corrigirPresencaAcao(entrada: unknown): Promise<RetornoChamada> {
  try {
    const p = CorrecaoSchema.safeParse(entrada);
    const prof = await professorAtual();
    if (!prof) return { turmas: [], erro: SEM_PERMISSAO };
    if (!p.success || !prof.turmas.some((t) => t.id === p.data.turmaId)) {
      return { turmas: prof.turmas, erro: 'Confira os dados e tente de novo.' };
    }
    const sala = servicoDaSala();
    if (!sala) return { turmas: prof.turmas, erro: INDISPONIVEL };
    // A mesa anterior vale: "sem mesa" só para quem nunca teve (a regra é do servidor, não da tela).
    const alunosAntes = await alunosDaChamada(p.data.turmaId, p.data.dia);
    if (alunosAntes.erro) return { turmas: prof.turmas, erro: alunosAntes.erro };
    const chamada = await lerChamada(sala.repo, p.data.turmaId, p.data.dia, prof.usuarioId, alunosAntes.alunos);
    const linhaAtual = chamada.find((a) => a.aulaId === p.data.aulaId)?.alunos.find((a) => a.alunoId === p.data.alunoId);
    const presente = p.data.situacao === 'presente' || p.data.situacao === 'atrasado';
    const r = await sala.repo.corrigirPresenca({
      aulaId: p.data.aulaId, alunoId: p.data.alunoId, professorId: prof.usuarioId,
      situacao: p.data.situacao, antes: p.data.antes, presente,
      semMesa: presente && voltaSemMesa({ numeroDaMesa: linhaAtual?.numeroDaMesa ?? null }),
    });
    const alunos = await alunosDaChamada(p.data.turmaId, p.data.dia);
    if (alunos.erro) return { turmas: prof.turmas, erro: alunos.erro };
    const chamadas = await lerChamada(sala.repo, p.data.turmaId, p.data.dia, prof.usuarioId, alunos.alunos);
    // Conflito devolve a lista recarregada: a segunda aba vê o que a primeira gravou.
    if (r !== 'ok') return { turmas: prof.turmas, erro: mensagemDeCorrecao[r], chamadas };
    return { turmas: prof.turmas, chamadas };
  } catch {
    return { turmas: [], erro: INDISPONIVEL };
  }
}

