import { z } from 'zod';
import { EscolaSchema } from '../equipe/modelo';
export const MOTIVOS = ['fora_do_escopo', 'registro_no_futuro', 'dados_invalidos', 'aguardando_revisao'] as const;
export const RecusaSchema = z.object({
  id: z.uuid(), tipo: z.enum(['presenca', 'quiz_resposta', 'nota']).nullable(), registro_em: z.iso.date().nullable(),
  turma_nome: z.string().nullable(), aluno_nome: z.string().nullable(), motivo: z.enum(MOTIVOS),
  tentativas: z.number().int().positive(), ultima_em: z.iso.datetime({ offset: true }), resolvida_em: z.iso.datetime({ offset: true }).nullable(),
  primeira_em: z.iso.datetime({ offset: true }).optional(),
});
/** Uma página da lista (0084, A-45): até 50 por vez, mais recentes primeiro. */
export const PAGINA = 50;
export const PaginaSchema = z.object({
  itens: z.array(RecusaSchema).max(100), temMais: z.boolean(),
  total: z.number().int().nonnegative(), naoGuardadas: z.number().int().nonnegative(),
});
/** Cursor da próxima página: instante da primeira recusa e id do último item mostrado. */
export const CursorSchema = z.object({ antesEm: z.iso.datetime({ offset: true }), antesId: z.uuid() });
export type Cursor = z.infer<typeof CursorSchema>;
export function proximoCursor(itens: Recusa[], temMais: boolean): Cursor | undefined {
  const u = itens.at(-1);
  return temMais && u?.primeira_em ? { antesEm: u.primeira_em, antesId: u.id } : undefined;
}
export function lerCursor(antesEm?: string, antesId?: string): Cursor | undefined {
  const c = CursorSchema.safeParse({ antesEm, antesId });
  return c.success ? c.data : undefined;
}
export type Recusa = z.infer<typeof RecusaSchema>;
export type Dados = {
  escolas: z.infer<typeof EscolaSchema>[]; escolaId: string; recusas: Recusa[]; indisponivel?: boolean;
  total?: number; naoGuardadas?: number; proxima?: Cursor; paginada?: boolean;
};
export const tipos = { presenca: 'Presença', nota: 'Nota', quiz_resposta: 'Quiz' } as const;
/** Motivo em português simples e o que fazer. Sem jargão do servidor. */
export const explicacoes: Record<(typeof MOTIVOS)[number], { motivo: string; fazer: string }> = {
  fora_do_escopo: { motivo: 'O aluno ou o professor não tinha vínculo com a turma na data do registro.', fazer: 'Confira a matrícula do aluno e a lotação do professor nessa data. Se estiver errado, corrija no cadastro e refaça o registro na sala.' },
  registro_no_futuro: { motivo: 'A data do registro estava no futuro.', fazer: 'Confira o relógio do servidor da escola e refaça o registro na sala.' },
  dados_invalidos: { motivo: 'O registro chegou incompleto ou com valor inválido.', fazer: 'Refaça o registro na sala. Se acontecer de novo, chame o suporte da Crânios.' },
  aguardando_revisao: { motivo: 'O registro conflita com outro já guardado para o mesmo aluno.', fazer: 'Peça ao professor para conferir o registro na turma e refazer, se preciso.' },
};
export const indisponivel = 'Registros que não entraram ainda não estão disponíveis nesta escola. As outras telas continuam funcionando.';
export function mensagemErro(code?: string) {
  if (['PGRST202', '42883', '42P01'].includes(code ?? '')) return indisponivel;
  if (code === '42501') return 'Sem permissão. Entre como direção da escola e confirme o segundo fator.';
  return 'Não foi possível carregar a lista. Tente novamente.';
}
export class FalhaSincronizacao extends Error {}
