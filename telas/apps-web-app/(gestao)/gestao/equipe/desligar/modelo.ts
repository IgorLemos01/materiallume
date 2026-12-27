import { z } from 'zod';
import { DesligamentoEquipeSchema } from '../../../../../../../packages/contracts/src/desligamento-equipe';
import { dataCivil } from '../modelo';
export const AlvoSchema = z.object({ id: z.uuid(), pessoa_id: z.uuid(), nome: z.string().min(1), perfil: z.enum(['professor', 'coordenacao', 'direcao']), desde: z.iso.date() });
export type Alvo = z.infer<typeof AlvoSchema>;
export const PreviaSchema = z.object({ vinculo: z.uuid(), pessoa: z.uuid(), nome: z.string().min(1), perfil: z.enum(['professor','coordenacao','direcao']), escola: z.uuid(), escolaNome: z.string(), hoje: z.iso.date(), turmas: z.array(z.object({ id: z.uuid(), turma: z.uuid(), nome: z.string(), componente: z.string() })), aulasAbertas: z.number().int().nonnegative(), senhasRevogadas: z.number().int().nonnegative(), chavesMestras: z.number().int().nonnegative(), convitesPendentes: z.number().int().nonnegative() });
export type Previa = z.infer<typeof PreviaSchema>;
export const FormSchema = z.object({ vinculoId: z.uuid(), data: z.string().transform(dataCivil).pipe(z.iso.date()), motivo: DesligamentoEquipeSchema.shape.motivo, pedido: z.uuid(), substitutoId: z.union([z.literal(''), z.uuid()]).transform(v => v || undefined), confirmacao: z.string().min(1).max(160) });
export type Pedido = z.infer<typeof FormSchema>;
export type Estado = { mensagem: string; sucesso?: boolean; evento?: string; semProfessor?: { turma: string; nome: string; componente: string }[]; resultadoPendente?: boolean };
export const motivos = { fim_contrato: 'Fim do contrato', transferencia: 'Transferência', pedido_titular: 'Pedido da pessoa', outro: 'Outro motivo' };
export const indisponivel = 'Desligamento ainda não disponível nesta escola. As outras telas continuam funcionando.';
export function mensagemErro(code?: string) {
  if (['PGRST202','42883'].includes(code ?? '')) return indisponivel;
  if (code === '42501') return 'Sem permissão para desligar esta pessoa. Confirme sua sessão e o segundo fator.';
  if (code === '22023') return 'Pedido inválido ou diferente da tentativa anterior. Volte à equipe e confira os dados.';
  return 'Não foi possível confirmar a resposta. Tente novamente com este mesmo pedido.';
}
export const rotuloPerfil = (p: 'professor' | 'coordenacao' | 'direcao') => p === 'direcao' ? 'Direção' : p === 'coordenacao' ? 'Coordenação' : 'Professor';
