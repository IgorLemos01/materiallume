import { z } from 'zod';

const NotaSchema = z.object({
  titulo: z.string(), disciplina: z.string().min(1), data: z.iso.date(),
  valor: z.number().finite().nonnegative(), peso_maximo: z.number().finite().nonnegative(),
}).strict();
export type Nota = z.infer<typeof NotaSchema>;
export type Fonte = { rpc(nome: 'aluno_notas_publicadas'): PromiseLike<{ data: unknown; error: unknown }> };
export async function listarNotas(fonte: Fonte): Promise<Nota[]> {
  const { data, error } = await fonte.rpc('aluno_notas_publicadas');
  if (error) throw new Error('Não foi possível carregar suas notas. Tente novamente.');
  return z.array(NotaSchema).parse(data);
}
export function dataVisivel(data: string) { return data.split('-').reverse().join('/'); }
export function numeroVisivel(valor: number) { return valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 }); }

const QuestaoSchema = z.object({
  numero: z.number().int().positive(), tipo: z.enum(['objetiva', 'escrita']),
  peso: z.number().positive(), habilidade: z.string().nullable(), resposta: z.string(),
  situacao: z.enum(['acertou', 'errou', 'em_branco', 'em_conferencia', 'corrigida']),
}).strict();
const NotaIdentificadaSchema = NotaSchema.extend({ avaliacao_id: z.uuid() });
const AusenciaSchema = z.object({
  avaliacao_id: z.uuid(), titulo: z.string(), disciplina: z.string().min(1), data: z.iso.date(),
  peso_maximo: z.number().finite().nonnegative(),
}).strict();
export type AusenciaProva = z.infer<typeof AusenciaSchema>;
export type Questao = z.infer<typeof QuestaoSchema>;
export type NotaDetalhada = Nota & { avaliacaoId?: string; corrigidaEm?: string; questoes?: Questao[]; detalhesIndisponiveis?: boolean };
export type FonteDetalhes = { rpc(nome: string, parametros?: { p_avaliacao: string }): PromiseLike<{ data: unknown; error: unknown }> };
function funcaoAusente(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error
    && ['PGRST202', '42883'].includes(String(error.code));
}
/**
 * Provas em que o professor marcou o aluno como ausente (0062). Sem nota, sem questões e sem id de questão.
 * Banco sem a 0062: lista vazia; a tela de notas continua funcionando.
 */
export async function listarAusencias(fonte: FonteDetalhes): Promise<AusenciaProva[]> {
  const { data, error } = await fonte.rpc('aluno_provas_ausentes');
  if (funcaoAusente(error)) return [];
  if (error) throw new Error('Não foi possível carregar suas notas.');
  return z.array(AusenciaSchema).parse(data);
}

export async function listarNotasComQuestoes(fonte: FonteDetalhes): Promise<NotaDetalhada[]> {
  const lista = await fonte.rpc('aluno_notas_publicadas_lista');
  if (funcaoAusente(lista.error)) return listarNotas(fonte);
  if (lista.error) throw new Error('Não foi possível carregar suas notas.');
  const notas = z.array(NotaIdentificadaSchema).parse(lista.data);
  return Promise.all(notas.map(async ({ avaliacao_id, ...nota }) => {
    const detalhes = await fonte.rpc('aluno_nota_questoes', { p_avaliacao: avaliacao_id });
    if (detalhes.error) return { ...nota, avaliacaoId: avaliacao_id, detalhesIndisponiveis: true };
    const validacao = z.array(QuestaoSchema).safeParse(detalhes.data);
    if (!validacao.success) return { ...nota, avaliacaoId: avaliacao_id, detalhesIndisponiveis: true };
    return { ...nota, avaliacaoId: avaliacao_id, questoes: validacao.data };
  }));
}
