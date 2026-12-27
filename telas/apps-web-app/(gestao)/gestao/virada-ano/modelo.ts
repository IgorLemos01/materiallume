import { z } from 'zod';
import { TurnoSchema } from '@lume/contracts';

export const turnos = { manha: 'Manhã', tarde: 'Tarde', integral: 'Integral', noite: 'Noite' } as const;
export const acoes = { promovido: 'Passou', retido: 'Ficou retido', outra_turma: 'Outra turma', saiu: 'Saiu' } as const;
export type Acao = keyof typeof acoes;
const AcaoSchema = z.enum(['promovido', 'retido', 'outra_turma', 'saiu']);

// Entrada da RPC (docs/qualidade/virada-ano-contrato.md). Só ids e escolhas: nenhum nome de aluno.
const TurmaAjuste = z.object({ origem: z.uuid(), codigo: z.string().trim().min(1).max(32).optional(), serie: z.string().trim().max(32).optional(), turno: TurnoSchema.optional() });
const TurmaNova = z.object({ codigo: z.string().trim().min(1).max(32), serie: z.string().trim().max(32), turno: TurnoSchema });
const AlunoAjuste = z.object({ aluno: z.uuid(), acao: AcaoSchema, destino: z.string().trim().min(1).max(32).optional() })
  .refine(a => a.acao === 'saiu' ? a.destino === undefined : a.acao === 'promovido' || a.destino !== undefined);
export const EntradaSchema = z.object({
  escola: z.uuid(), origem: z.number().int().min(2000).max(2098), destino: z.number().int().min(2001).max(2099),
  turmas: z.array(TurmaAjuste).max(500), turmasNovas: z.array(TurmaNova).max(200), alunos: z.array(AlunoAjuste).max(5000),
}).refine(e => e.destino === e.origem + 1);
export type Entrada = z.infer<typeof EntradaSchema>;

export const MovimentoSchema = z.object({ matricula: z.uuid(), aluno: z.uuid(), origem: z.uuid(), acao: AcaoSchema, destino: z.string().nullable(), motivo: z.string().nullable() });
export const SimulacaoSchema = z.object({
  escola: z.uuid(), origem: z.number(), destino: z.number(), versao: z.string().min(1),
  turmas: z.array(z.object({ codigo: z.string(), serie: z.string().nullable().transform(v => v ?? ''), turno: TurnoSchema, destino: z.uuid().nullable(), origens: z.array(z.uuid()), criar: z.boolean(), conflito: z.string().nullable(), alunos: z.array(z.uuid()) })),
  movimentos: z.array(MovimentoSchema),
  conflitos: z.array(z.object({ codigo: z.string(), origens: z.array(z.uuid()), conflito: z.string() })),
  lotacoesPropostas: z.array(z.object({ origem: z.uuid(), destino: z.string(), pessoa: z.uuid(), componente: z.string() })),
  resumo: z.object({ alunos: z.number(), promovidos: z.number(), retidos: z.number(), outraTurma: z.number(), saem: z.number(), semDestino: z.number(), turmasCriadas: z.number() }),
});
export type Simulacao = z.infer<typeof SimulacaoSchema>;
export type Movimento = z.infer<typeof MovimentoSchema>;

export const ResultadoAplicarSchema = z.object({ virada: z.uuid(), matriculasEncerradas: z.number(), matriculasCriadas: z.number(), turmasCriadas: z.number(), lotacoesPropostas: SimulacaoSchema.shape.lotacoesPropostas, desfeita: z.boolean() });
export type ResultadoAplicar = z.infer<typeof ResultadoAplicarSchema>;
export const ViradaSchema = z.object({ virada: z.uuid(), origem: z.number(), destino: z.number(), aplicadaEm: z.string(), desfeitaEm: z.string().nullable(), matriculasCriadas: z.number().nullable(), turmasCriadas: z.number().nullable(), motivoSemDesfazer: z.string().nullable() });
export type Virada = z.infer<typeof ViradaSchema>;

export const PedidoAplicarSchema = z.object({ entrada: EntradaSchema, versao: z.string().min(1).max(64), pedido: z.uuid(), confirmado: z.literal(true) });
export const PedidoDesfazerSchema = z.object({ escola: z.uuid(), virada: z.uuid(), pedido: z.uuid() });

// Nomes vêm só da lista que a escola já lê (RLS) e ficam na memória da tela.
export const EscolaSchema = z.object({ id: z.uuid(), nome: z.string() });
export const ReferenciasSchema = z.object({
  alunos: z.array(z.object({ id: z.uuid(), nome: z.string(), matricula: z.string() })),
  turmas: z.array(z.object({ id: z.uuid(), codigo: z.string(), nome: z.string() })),
  professores: z.array(z.object({ id: z.uuid(), nome: z.string() })),
});
export type Referencias = z.infer<typeof ReferenciasSchema>;
export type Dados = { escolas: z.infer<typeof EscolaSchema>[]; escolaId: string; hoje: string; fuso: string; direcao: boolean; viradas: Virada[]; indisponivel?: boolean };

export type Resposta<T> = { ok: true; dados: T } | { ok: false; tipo: 'indisponivel' | 'permissao' | 'mudou' | 'invalido' | 'bloqueio' | 'falha'; mensagem: string };
export function erroRpc(code?: string, mensagem = ''): Extract<Resposta<never>, { ok: false }> {
  if (['PGRST202', '42883'].includes(code ?? '')) return { ok: false, tipo: 'indisponivel', mensagem: 'Virada do ano ainda não disponível neste banco. O resto continua funcionando.' };
  if (code === '42501') return { ok: false, tipo: 'permissao', mensagem: 'Sem permissão. Confirme o segundo fator.' };
  if (code === '22023') return { ok: false, tipo: 'invalido', mensagem: 'Confira as escolhas.' };
  if (code === '40001') return { ok: false, tipo: 'mudou', mensagem: 'Os dados mudaram. Simule de novo.' };
  if (code === '55000') {
    const texto = mensagem.replace(/\s+/g, ' ').trim().slice(0, 200);
    return { ok: false, tipo: 'bloqueio', mensagem: texto ? texto[0]!.toUpperCase() + texto.slice(1) : 'A virada não pôde ser feita agora.' };
  }
  return { ok: false, tipo: 'falha', mensagem: 'Não foi possível concluir. Tente de novo.' };
}

// Cada motivo diz o que fazer. A tela só mostra: quem decide o motivo é o banco.
export const motivos: Record<string, string> = {
  serie_sem_sucessor: 'A série não tem sucessora automática. Escolha outra turma, retido ou saiu.',
  serie_conclui: 'Última série da escola: os alunos concluem o ensino aqui. Marque cada aluno como Saiu.',
  codigo_repetido: 'Duas turmas de origem cairiam no mesmo código. Troque o código de uma delas.',
  destino_incompativel: 'Já existe turma com este código no ano novo, com outra série ou turno. Troque o código ou escolha outra turma.',
  destinos_divergentes: 'Duas turmas de origem descrevem o mesmo código de forma diferente. Deixe série e turno iguais.',
  aluno_inativo: 'O aluno está inativo. Marque como saiu ou reative o cadastro.',
  destino_nao_informado: 'Escolha a turma de destino.',
  destino_inexistente: 'A turma de destino não existe. Crie a turma ou escolha outra.',
  retencao_exige_mesma_serie: 'Quem fica retido continua na mesma série. Escolha uma turma da mesma série ou crie uma.',
  ja_matriculado_no_destino: 'O aluno já tem matrícula no ano novo. Marque como saiu ou escolha outra turma.',
};
export const motivoTexto = (m: string) => motivos[m] ?? 'Decida o destino deste aluno.';

export const dataBR = (iso: string) => { const [a, m, d] = iso.slice(0, 10).split('-'); return `${d}/${m}/${a}`; };
export function dataNoFuso(instante: string, fuso: string) {
  const d = new Date(instante);
  if (!Number.isFinite(d.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
}

// Ajustes feitos na tela. Ficam só na memória da página: nunca na URL nem no armazenamento do navegador.
export type Ajustes = { turmas: Record<string, { codigo?: string; serie?: string; turno?: Entrada['turmas'][number]['turno'] }>; novas: Entrada['turmasNovas']; alunos: Record<string, { acao: Acao; destino?: string }> };
export const ajustesVazios = (): Ajustes => ({ turmas: {}, novas: [], alunos: {} });
export function montarEntrada(escola: string, origem: number, a: Ajustes): Entrada {
  return {
    escola, origem, destino: origem + 1,
    turmas: Object.entries(a.turmas).map(([id, t]) => ({ origem: id, ...t })),
    turmasNovas: a.novas,
    // retido e outra turma só seguem quando o destino foi escolhido. "Passou" é a proposta: não vai no pedido.
    alunos: Object.entries(a.alunos).flatMap(([aluno, d]): Entrada['alunos'] => d.acao === 'promovido' ? [] : d.acao === 'saiu' ? [{ aluno, acao: d.acao }] : d.destino ? [{ aluno, acao: d.acao, destino: d.destino }] : []),
  };
}
export function numerosDoAviso(s: Simulacao) {
  return { turmasCriadas: s.resumo.turmasCriadas, movidos: s.resumo.promovidos + s.resumo.retidos + s.resumo.outraTurma, saem: s.resumo.saem };
}
export const podeAplicar = (s: Simulacao) => s.resumo.semDestino === 0 && s.movimentos.every(m => !m.motivo) && s.resumo.alunos > 0;
