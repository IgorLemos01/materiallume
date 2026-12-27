import { z } from 'zod';
import { dataCivil } from '../consentimentos/modelo';
export const motivos = { transferencia: 'Transferência', mudanca: 'Mudança', outro: 'Outro' } as const;
export const Alunos = z.array(z.object({
  id: z.uuid(), alunoId: z.uuid(), nome: z.string(), matricula: z.string(), desde: z.iso.date(),
  ate: z.iso.date().nullable(), motivo: z.enum(['transferencia', 'mudanca', 'outro']).nullable(),
  situacao: z.enum(['ativa', 'transferida', 'encerrada']), hoje: z.iso.date(),
}));
export type Matricula = z.infer<typeof Alunos>[number];
const base = { id: z.uuid(), turma: z.uuid(), pedido: z.uuid(), confirmado: z.literal('sim') };
export const Pedido = z.discriminatedUnion('acao', [
  z.object({ ...base, acao: z.literal('encerrar'), data: z.string().transform(dataCivil).pipe(z.iso.date()), motivo: z.enum(['transferencia', 'mudanca', 'outro']) }),
  z.object({ ...base, acao: z.literal('reabrir'), fim: z.iso.date() }),
]);
export type Estado = { mensagem: string; sucesso?: boolean };
export const formatarData = (iso: string) => iso.split('-').reverse().join('/');
export function situacao(m: Matricula) {
  if (m.situacao !== 'ativa') return m.situacao === 'transferida' ? 'Transferida' : 'Encerrada';
  return !m.ate ? 'Ativa' : m.ate > m.hoje ? 'Encerramento agendado' : 'Encerrada';
}
export function mensagemErro(codigo?: string) {
  if (['PGRST202', '42883'].includes(codigo ?? '')) return 'Encerramento de matrícula ainda não disponível neste banco. As outras telas continuam disponíveis.';
  if (codigo === '42501') return 'Sem permissão. Confirme sua sessão e a autenticação em duas etapas.';
  if (codigo === '22023' || codigo === '23514') return 'Não foi possível salvar. Confira a data e atualize a lista: a matrícula pode ter mudado.';
  return 'Não foi possível conectar. Os campos foram mantidos. Tente novamente.';
}
