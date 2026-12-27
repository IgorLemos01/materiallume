'use server';
import { lerTodas } from '../../../../lib/leitura/paginas';
import { ServicoAtividades } from '../../../../../../packages/server/src/sala/servico-atividades';
import { ServicoQuiz } from '../../../../../../packages/server/src/sala/servico-quiz';
import { mensagemAtividade } from '../../../../lib/sala/atividade';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { escolherModo } from '../../../../lib/sessao/modo';
import { criarClienteServidor, obterSessao } from '../../../../lib/sessao/servidor';
import { cookieSessaoTeste, lerSessaoTeste } from '../../../../lib/sessao-teste';
import { ALUNOS_TESTE, ESCOLA_TESTE, PROFESSOR_TESTE, TURMA_TESTE, ipAtual, servicoDaSala } from '../../../../lib/sala/contexto';
import { mensagemDeCorrecao } from '../../../../lib/sala/mensagens';
import { listarPlanos } from '../copiloto/planos';
import { espelharPlanosDeTeste, paraEscolher, TURMA_DO_COPILOTO_TESTE, type PlanoParaEscolher } from './planos';
import { credencial, type CredencialDoQuadro } from '../../../../lib/sala/quadro/config';
import { abrir, alunosDaConsulta, aulaDoProfessor, encerrar, exibirEtapa, marcarEtapa, mexerNaMesa, renovar, turmasDaConsulta, type AlunoDaTurma, type Retorno, type TurmaDoProfessor } from './dominio';

const SEM_PERMISSAO = 'Sem permissão. Entre com seu perfil de professor.';
const INDISPONIVEL = 'A sala está indisponível agora. Tente de novo em instantes.';

/** Cada chamada autentica de novo: o middleware não é a única barreira. */
async function professorAtual(): Promise<{ usuarioId: string; turmas: TurmaDoProfessor[] } | null> {
  if (escolherModo() === 'memoria') {
    if (lerSessaoTeste((await cookies()).get(cookieSessaoTeste)?.value) !== 'professor') return null;
    return { usuarioId: PROFESSOR_TESTE, turmas: [{ id: TURMA_TESTE, escolaId: ESCOLA_TESTE, nome: 'Turma de demonstração' }] };
  }
  const sessao = await obterSessao();
  const cliente = await criarClienteServidor();
  if (!sessao || sessao.perfil !== 'professor' || !cliente) return null;
  // O RLS já limita às turmas com lotação vigente (0030).
  const turmas = turmasDaConsulta(await cliente.from('turmas').select('id, escola_id, nome').order('nome'));
  return { usuarioId: sessao.usuarioId, turmas };
}

export async function turmasEAula(): Promise<{ turmas: TurmaDoProfessor[] } & Retorno> {
  try {
    const prof = await professorAtual();
    if (!prof) return { turmas: [], erro: SEM_PERMISSAO };
    const sala = servicoDaSala();
    if (!sala) return { turmas: prof.turmas, erro: INDISPONIVEL };
    for (const escolaId of new Set(prof.turmas.map((t) => t.escolaId))) {
      const aula = await aulaDoProfessor(sala.repo, escolaId, prof.usuarioId);
      if (aula) return { turmas: prof.turmas, aula };
    }
    return { turmas: prof.turmas, aula: null };
  } catch {
    return { turmas: [], erro: INDISPONIVEL };
  }
}

/** Token de 2 min para o canal do quadro. Só o professor que abriu a aula, e só com a aula aberta. `null`: não há como (fecha de vez). */
export async function credencialDoQuadro(): Promise<CredencialDoQuadro | { erro: string } | null> {
  try {
    const prof = await professorAtual();
    const sala = servicoDaSala();
    if (!prof || !sala) return null;
    for (const escolaId of new Set(prof.turmas.map((t) => t.escolaId))) {
      const aula = await aulaDoProfessor(sala.repo, escolaId, prof.usuarioId);
      if (aula) { const c = credencial({ aulaId: aula.aulaId, papel: 'professor', usuarioId: prof.usuarioId }); return 'erro' in c ? null : c; }
    }
    return null;
  } catch { throw new Error('indisponivel'); } // falha passageira: o canal tenta de novo
}

/** A tela só mostra o botão se o quadro está ligado. */
export async function quadroLigado(): Promise<boolean> {
  return !('erro' in credencial({ aulaId: '-', papel: 'professor', usuarioId: '-' }));
}

async function contexto() {
  const prof = await professorAtual();
  if (!prof) return { erro: SEM_PERMISSAO } as const;
  const sala = servicoDaSala();
  const ip = await ipAtual();
  if (!sala) return { erro: INDISPONIVEL } as const;
  if (!ip) return { erro: 'Não foi possível confirmar a rede da escola. Conecte-se ao Wi-Fi dela.' } as const;
  return { prof, sala, ator: { usuarioId: prof.usuarioId, ip } } as const;
}

/** Correção de presença não depende do Wi-Fi da escola: a sessão do professor já foi conferida. */
async function contextoSemRede() {
  const prof = await professorAtual();
  if (!prof) return { erro: SEM_PERMISSAO } as const;
  const sala = servicoDaSala();
  if (!sala) return { erro: INDISPONIVEL } as const;
  return { prof, sala } as const;
}

export async function abrirAula(_: Retorno, dados: FormData): Promise<Retorno> {
  try {
    const turmaId = z.uuid().safeParse(dados.get('turmaId'));
    const c = await contexto();
    if ('erro' in c) return { erro: c.erro };
    const turma = turmaId.success ? c.prof.turmas.find((t) => t.id === turmaId.data) : undefined;
    if (!turma) return { erro: 'Escolha uma das suas turmas.' };
    // Campo vazio = sem plano. Plano preenchido tem de ser uuid; o banco confere dono, turma e arquivo.
    const bruto = dados.get('planoId');
    const planoId = typeof bruto === 'string' && bruto !== '' ? z.uuid().safeParse(bruto) : null;
    if (planoId && !planoId.success) return { erro: 'Confira os dados e tente de novo.' };
    if (planoId && escolherModo() === 'memoria') await espelharPlanosDeTeste(c.sala.repo, turma.id, c.prof.usuarioId);
    return await abrir(c.sala.servico, c.sala.repo, turma, c.ator, randomUUID(), planoId?.data);
  } catch {
    return { erro: INDISPONIVEL };
  }
}

async function sobreAula(dados: FormData, acao: typeof renovar | typeof encerrar): Promise<Retorno> {
  try {
    const aulaId = z.string().trim().min(1).max(64).safeParse(dados.get('aulaId'));
    const escolaId = z.uuid().safeParse(dados.get('escolaId'));
    const c = await contexto();
    if ('erro' in c) return { erro: c.erro };
    if (!aulaId.success || !escolaId.success || !c.prof.turmas.some((t) => t.escolaId === escolaId.data)) return { erro: 'Confira os dados e tente de novo.' };
    return await acao(c.sala.servico, c.sala.repo, escolaId.data, aulaId.data, c.ator);
  } catch {
    return { erro: INDISPONIVEL };
  }
}

/** Planos aprovados da turma, último primeiro. Falha = `erro` (a tela deixa abrir sem plano, nunca diz "nenhum plano"). */
export async function planosDaTurma(turmaId: string): Promise<{ planos: PlanoParaEscolher[]; erro?: string }> {
  try {
    const id = z.uuid().safeParse(turmaId);
    const prof = await professorAtual();
    if (!prof) return { planos: [], erro: SEM_PERMISSAO };
    if (!id.success || !prof.turmas.some((t) => t.id === id.data)) return { planos: [], erro: 'Escolha uma das suas turmas.' };
    const lista = await listarPlanos(escolherModo() === 'memoria' ? TURMA_DO_COPILOTO_TESTE : id.data);
    return { planos: lista.map(paraEscolher) };
  } catch {
    return { planos: [], erro: 'Os planos não carregaram. Você pode abrir a aula sem plano.' };
  }
}

const EtapaSchema = z.object({ aulaId: z.string().trim().min(1).max(64), escolaId: z.uuid(), etapa: z.coerce.number().int().min(0).max(99) });

export async function marcarEtapaFeita(_: Retorno, dados: FormData): Promise<Retorno> {
  try {
    const p = EtapaSchema.safeParse({ aulaId: dados.get('aulaId'), escolaId: dados.get('escolaId'), etapa: dados.get('etapa') });
    const c = await contexto();
    if ('erro' in c) return { erro: c.erro };
    if (!p.success || !c.prof.turmas.some((t) => t.escolaId === p.data.escolaId)) return { erro: 'Confira os dados e tente de novo.' };
    return await marcarEtapa(c.sala.servico, c.sala.repo, p.data.escolaId, p.data.aulaId, p.data.etapa, c.ator);
  } catch {
    return { erro: INDISPONIVEL };
  }
}

const ExibirSchema = z.object({
  aulaId: z.string().trim().min(1).max(64), escolaId: z.uuid(),
  // Vazio = parar de mostrar.
  etapa: z.union([z.literal(''), z.coerce.number().int().min(0).max(99)]).transform((v) => (v === '' ? null : v)),
  recado: z.string().max(2000),
});

/** "Mostrar para a turma" (etapa) ou "Parar de mostrar" (etapa vazia). O motor confere professor, aula aberta e recado. */
export async function exibirEtapaAcao(_: Retorno, dados: FormData): Promise<Retorno> {
  try {
    const p = ExibirSchema.safeParse({ aulaId: dados.get('aulaId'), escolaId: dados.get('escolaId'), etapa: dados.get('etapa') ?? '', recado: dados.get('recado') ?? '' });
    const c = await contexto();
    if ('erro' in c) return { erro: c.erro };
    if (!p.success || !c.prof.turmas.some((t) => t.escolaId === p.data.escolaId)) return { erro: 'Confira os dados e tente de novo.' };
    return await exibirEtapa(c.sala.servico, c.sala.repo, p.data.escolaId, p.data.aulaId, p.data.etapa, p.data.recado, c.ator);
  } catch {
    return { erro: INDISPONIVEL };
  }
}

export async function renovarSenha(_: Retorno, dados: FormData): Promise<Retorno> { return sobreAula(dados, renovar); }
export async function encerrarAula(_: Retorno, dados: FormData): Promise<Retorno> { return sobreAula(dados, encerrar); }

/** Releitura para "quem entrou" (a tela chama a cada poucos segundos). */
export async function atualizarAula(): Promise<Retorno> {
  const r = await turmasEAula();
  return r.erro ? { erro: r.erro } : { aula: r.aula ?? null };
}

const MesaSchema = z.object({
  aulaId: z.string().trim().min(1).max(64), escolaId: z.uuid(),
  dispositivoId: z.string().trim().min(1).max(64), alunoId: z.uuid(), acao: z.enum(['por', 'tirar']),
});

/** Só o professor da aula mexe nas mesas: o motor confere de novo (nao_e_o_professor). */
export async function mexerNaMesaAcao(entrada: unknown): Promise<Retorno> {
  try {
    const p = MesaSchema.safeParse(entrada);
    const c = await contexto();
    if ('erro' in c) return { erro: c.erro };
    if (!p.success || !c.prof.turmas.some((t) => t.escolaId === p.data.escolaId)) return { erro: 'Confira os dados e tente de novo.' };
    const d = p.data;
    return await mexerNaMesa(c.sala.servico, c.sala.repo, d.escolaId, d.aulaId, d.dispositivoId, d.alunoId, d.acao, c.ator);
  } catch {
    return { erro: INDISPONIVEL };
  }
}

const PresenteSemMesaSchema = z.object({
  aulaId: z.string().trim().min(1).max(64), escolaId: z.uuid(), alunoId: z.uuid(),
});

/** Marca um aluno presente sem mesa na conferência antes de encerrar. */
export async function marcarPresenteSemMesa(_: Retorno, dados: FormData): Promise<Retorno> {
  try {
    const p = PresenteSemMesaSchema.safeParse({
      aulaId: dados.get('aulaId'), escolaId: dados.get('escolaId'), alunoId: dados.get('alunoId'),
    });
    const c = await contextoSemRede();
    if ('erro' in c) return { erro: c.erro };
    if (!p.success || !c.prof.turmas.some((t) => t.escolaId === p.data.escolaId)) return { erro: 'Confira os dados e tente de novo.' };
    const r = await c.sala.repo.corrigirPresenca({
      aulaId: p.data.aulaId, alunoId: p.data.alunoId, professorId: c.prof.usuarioId,
      presente: true, semMesa: true,
    });
    const aula = await aulaDoProfessor(c.sala.repo, p.data.escolaId, c.prof.usuarioId);
    return r === 'ok' ? { aula } : { erro: mensagemDeCorrecao[r], aula };
  } catch {
    return { erro: INDISPONIVEL };
  }
}

/** Alunos com matrícula ativa na turma (só de turma do professor; o RLS limita de novo). */
export async function alunosDaTurma(turmaId: string): Promise<{ alunos: AlunoDaTurma[]; erro?: string }> {
  try {
    const id = z.uuid().safeParse(turmaId);
    const prof = await professorAtual();
    if (!prof) return { alunos: [], erro: SEM_PERMISSAO };
    if (!id.success || !prof.turmas.some((t) => t.id === id.data)) return { alunos: [], erro: 'Escolha uma das suas turmas.' };
    if (escolherModo() === 'memoria') return { alunos: ALUNOS_TESTE };
    const cliente = await criarClienteServidor();
    if (!cliente) return { alunos: [], erro: INDISPONIVEL };
    const linhas = await lerTodas<{ alunos: { id: string; nome: string } }>(async (inicio, fim) => {
      const pagina = await cliente.rpc('sala_alunos_elegiveis', { p_turma: id.data }, { count: 'exact' }).order('alunos->>id').range(inicio, fim);
      // Banco anterior à 0064: não existe encerramento de matrícula, vale a lista de ativos.
      if (pagina.error && ['PGRST202', '42883'].includes(pagina.error.code))
        return cliente.from('matriculas').select('alunos!inner(id, nome)', { count: 'exact' }).eq('turma_id', id.data).eq('situacao', 'ativa').order('aluno_id').range(inicio, fim).returns<{ alunos: { id: string; nome: string } }[]>();
      return pagina;
    }, l => l.alunos.id);
    return { alunos: alunosDaConsulta({ data: linhas, error: null }) };
  } catch {
    return { alunos: [], erro: 'Não foi possível carregar os alunos. Tente de novo.' };
  }
}


/** Alunos de uma chamada de dia passado: inclui quem saiu da turma depois (0075). Banco sem a função: lista de hoje. */
export async function alunosDaChamada(turmaId: string, dia: string): Promise<{ alunos: AlunoDaTurma[]; erro?: string }> {
  try {
    const id = z.uuid().safeParse(turmaId);
    const d = z.iso.date().safeParse(dia);
    const prof = await professorAtual();
    if (!prof) return { alunos: [], erro: SEM_PERMISSAO };
    if (!id.success || !prof.turmas.some((t) => t.id === id.data)) return { alunos: [], erro: 'Escolha uma das suas turmas.' };
    if (!d.success) return { alunos: [], erro: 'Escolha um dia válido.' };
    if (escolherModo() === 'memoria') return { alunos: ALUNOS_TESTE };
    const cliente = await criarClienteServidor();
    if (!cliente) return { alunos: [], erro: INDISPONIVEL };
    let semFuncao = false;
    const linhas = await lerTodas<{ alunos: { id: string; nome: string } }>(async (inicio, fim) => {
      const pagina = await cliente.rpc('sala_alunos_da_chamada', { p_turma: id.data, p_dia: d.data }, { count: 'exact' }).order('alunos->>id').range(inicio, fim);
      if (pagina.error && ['PGRST202', '42883'].includes(pagina.error.code)) { semFuncao = true; return { data: [], error: null, count: 0 } as never; }
      return pagina;
    }, l => l.alunos.id);
    if (semFuncao) return alunosDaTurma(turmaId);
    return { alunos: alunosDaConsulta({ data: linhas, error: null }) };
  } catch {
    return { alunos: [], erro: 'Não foi possível carregar os alunos. Tente de novo.' };
  }
}


/** Atividades coletivas: perfil conferido a cada chamada; ator nunca vem do corpo. */
export async function questoesParaAtividade(aulaId: string) {
  try {
    const c = await contextoSemRede();
    if ('erro' in c) return { questoes: [], erro: c.erro };
    if (!z.string().min(1).max(64).safeParse(aulaId).success) return { questoes: [], erro: 'Aula inválida.' };
    return { questoes: await c.sala.repo.questoesPublicadas(aulaId, c.prof.usuarioId) };
  } catch { return { questoes: [], erro: 'Não foi possível carregar as questões. Tente de novo.' }; }
}

export async function comandarAtividade(entrada: unknown, acao: 'lancar' | 'encerrar') {
  try {
    const c = await contextoSemRede();
    if ('erro' in c) return { erro: c.erro };
    // A escolha da operação também é validada: uma chamada forjada não vira encerramento.
    if (acao !== 'lancar' && acao !== 'encerrar') return { erro: 'Ação inválida.' };
    // Lançar passa pelo quiz (modo individual é o padrão); encerrar é o mesmo da atividade.
    const r = acao === 'lancar' ? await new ServicoQuiz(c.sala.repo).lancar(entrada, { usuarioId: c.prof.usuarioId })
      : await new ServicoAtividades(c.sala.repo).encerrar(entrada, { usuarioId: c.prof.usuarioId });
    if (r !== 'ok') return { erro: mensagemAtividade[r] };
    const p = z.object({ aulaId: z.string().min(1).max(64) }).parse(entrada);
    return { atividade: await c.sala.repo.atividadeDoProfessor(p.aulaId, c.prof.usuarioId), indicador: await c.sala.repo.indicadorQuiz(p.aulaId, c.prof.usuarioId) };
  } catch { return { erro: 'Não foi possível salvar. Suas questões continuam aqui. Tente de novo.' }; }
}

/** Indicador e placar do quiz: só do professor da aula (o banco confere); sem nome de aluno. */
export async function indicadorDoQuiz(aulaId: string) {
  try {
    const c = await contextoSemRede();
    if ('erro' in c || !z.string().min(1).max(64).safeParse(aulaId).success) return { indicador: null };
    return { indicador: await c.sala.repo.indicadorQuiz(aulaId, c.prof.usuarioId) };
  } catch { return { indicador: null, erro: 'Não foi possível atualizar o resultado agora.' }; }
}
