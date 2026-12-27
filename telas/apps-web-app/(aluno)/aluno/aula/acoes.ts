'use server';
import { ServicoQuiz } from '../../../../../../packages/server/src/sala/servico-quiz';
import type { QuizDoAparelho } from '../../../../../../packages/server/src/sala/quiz';
import { z } from 'zod';
import { mensagemAtividade } from '../../../../lib/sala/atividade';
import { cookies } from 'next/headers';
import { escolherModo } from '../../../../lib/sessao/modo';
import { obterSessao } from '../../../../lib/sessao/servidor';
import { cookieSessaoTeste, lerSessaoTeste } from '../../../../lib/sessao-teste';
import { cookieAparelho, lerAparelho, segredoDoAparelho } from '../../../../lib/sala/aparelho';
import { gestorDeAparelhos } from '../../../../lib/sala/aparelhos';
import { ipAtual, servicoDaSala } from '../../../../lib/sala/contexto';
import { SenhaDaAulaSchema } from '../../../../../../packages/contracts/src/sala-aula';
import { credencial, type CredencialDoQuadro } from '../../../../lib/sala/quadro/config';
import { aparelhoUsavel, entrar, estadoDoAluno, sair, situacaoDoAluno, type EstadoAula } from './dominio';

const INDISPONIVEL = 'A entrada na aula está indisponível agora. Avise o professor.';
const SEM_APARELHO = 'Este aparelho não está cadastrado como mesa. Fale com a direção.';

async function ehAluno(): Promise<boolean> {
  if (escolherModo() === 'memoria') return lerSessaoTeste((await cookies()).get(cookieSessaoTeste)?.value) === 'aluno';
  return (await obterSessao())?.perfil === 'aluno';
}

async function contexto() {
  if (!(await ehAluno())) return { erro: 'Sem permissão. Entre com seu perfil de aluno.' } as const;
  const segredo = segredoDoAparelho();
  const sala = servicoDaSala();
  const gestor = gestorDeAparelhos();
  if (!segredo || !sala || !gestor) return { erro: INDISPONIVEL } as const;
  const id = lerAparelho((await cookies()).get(cookieAparelho)?.value, segredo);
  const disp = id ? await gestor.ler(id) : null;
  if (!aparelhoUsavel(disp)) return { erro: SEM_APARELHO } as const;
  return { sala, disp } as const;
}

/** Consulta periódica: sessão (1 leitura) + estado do aparelho (1 RPC). O cadastro vem junto na RPC. */
export async function lerEstado(): Promise<EstadoAula> {
  try {
    if (!(await ehAluno())) return { erro: 'Sem permissão. Entre com seu perfil de aluno.' };
    const segredo = segredoDoAparelho();
    const sala = servicoDaSala();
    if (!segredo || !sala) return { erro: INDISPONIVEL };
    const id = lerAparelho((await cookies()).get(cookieAparelho)?.value, segredo);
    return (id && (await estadoDoAluno(sala.repo, id))) || { erro: SEM_APARELHO };
  } catch { return { erro: INDISPONIVEL }; }
}

/** A tela só oferece o quadro se ele está ligado nesta escola (LUME_SALA_URL e LUME_SALA_SEGREDO). */
export async function quadroLigado(): Promise<boolean> {
  return !('erro' in credencial({ aulaId: '-', papel: 'aluno', usuarioId: '-' }));
}

const ALUNO_TESTE = '00000000-0000-4000-8000-0000000000e1';

/**
 * Token de 2 min para o canal do quadro: só para o aparelho desta mesa, liberado na aula aberta da escola.
 * Ter o token não dá o direito de escrever: quem escreve é só o aluno chamado, e o servidor confere (F4-3.2).
 */
export async function credencialDoQuadro(): Promise<CredencialDoQuadro | { erro: string } | null> {
  try {
    const c = await contexto();
    if ('erro' in c) return null;
    const aula = await c.sala.repo.aulaAbertaDaEscola(c.disp.escolaId);
    if (!aula || !aula.desbloqueados.includes(c.disp.id)) return null;
    const usuarioId = escolherModo() === 'memoria' ? ALUNO_TESTE : (await obterSessao())?.usuarioId;
    if (!usuarioId) return null;
    const r = credencial({ aulaId: aula.aulaId, papel: 'aluno', usuarioId, dispositivoId: c.disp.id });
    return 'erro' in r ? null : r;
  } catch { throw new Error('indisponivel'); }
}

export async function entrarNaAula(_: EstadoAula, dados: FormData): Promise<EstadoAula> {
  try {
    const c = await contexto();
    if ('erro' in c) return { erro: c.erro };
    const senha = SenhaDaAulaSchema.safeParse(dados.get('senha'));
    if (!senha.success) return { ...(await situacaoDoAluno(c.sala.repo, c.disp)), erro: 'A senha tem 6 letras e números.' };
    const ip = await ipAtual();
    if (!ip) return { erro: 'Conecte-se ao Wi-Fi da escola para entrar.' };
    return await entrar(c.sala.servico, c.sala.repo, c.disp, senha.data, ip);
  } catch { return { erro: INDISPONIVEL }; }
}

export async function sairDaAula(): Promise<EstadoAula> {
  try {
    const c = await contexto();
    return 'erro' in c ? { erro: c.erro } : await sair(c.sala.repo, c.disp);
  } catch { return { erro: INDISPONIVEL }; }
}


/**
 * O id da mesa vem exclusivamente do cookie assinado e do cadastro ativo.
 * `alunoId` é quem a mesa diz que está respondendo (modo individual): o banco confere que ele é desta mesa na aula.
 */
export async function responderAtividade(entrada: unknown) {
  try {
    const c = await contexto();
    if ('erro' in c) return { erro: c.erro };
    const aluno = z.object({ alunoId: z.uuid().optional() }).safeParse(entrada);
    const resultado = await new ServicoQuiz(c.sala.repo).responder(entrada, c.disp.id, aluno.success ? aluno.data.alunoId ?? null : null);
    if (resultado !== 'ok') return { erro: mensagemAtividade[resultado] };
    return { ok: true as const };
  } catch { return { erro: 'Não foi possível salvar. Sua opção continua marcada. Tente de novo.' }; }
}

/** Modo do quiz, grupo desta mesa e respostas dos alunos desta mesa. Sem gabarito. */
export async function lerQuizDaMesa(): Promise<{ quiz: QuizDoAparelho | null; erro?: string }> {
  try {
    const c = await contexto();
    if ('erro' in c) return { quiz: null, erro: c.erro };
    return { quiz: await c.sala.repo.quizParaAparelho(c.disp.id) };
  } catch { return { quiz: null, erro: 'Não foi possível atualizar agora.' }; }
}
