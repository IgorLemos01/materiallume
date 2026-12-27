import { z } from 'zod';
import { LotacaoSchema } from '@lume/contracts';
export const ProfessorSchema = z.object({ id: z.uuid(), nome: z.string() });
export const EscolaSchema = z.object({ id: z.uuid(), nome: z.string() });
export const TurmaSchema = z.object({ id: z.uuid(), nome: z.string() });
export const RegistroSchema = LotacaoSchema.extend({ ate: z.iso.date().nullable() });
export type Registro = z.infer<typeof RegistroSchema>;
export type Dados = { hoje: string; escolas: z.infer<typeof EscolaSchema>[]; escolaId: string; professores: z.infer<typeof ProfessorSchema>[]; turmas: z.infer<typeof TurmaSchema>[]; lotacoes: Registro[]; indisponivel?: boolean };
export function dataCivil(valor: string) {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor);
  if (!partes) return '';
  const iso = `${partes[3]}-${partes[2]}-${partes[1]}`;
  const dia = new Date(`${iso}T12:00:00Z`);
  return Number.isFinite(dia.getTime()) && dia.toISOString().slice(0, 10) === iso ? iso : '';
}
export const mostrarData = (iso: string) => iso.split('-').reverse().join('/');
const Dia = z.string().transform(dataCivil).pipe(LotacaoSchema.shape.desde);
export const PedidoSchema = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('lotar'), pedido: z.uuid(), escola: z.uuid(), pessoa: z.uuid(), turma: z.uuid(), componente: z.string().trim().min(1).max(120), desde: Dia, ate: z.string().transform(v => v ? dataCivil(v) : null).pipe(z.iso.date().nullable()), substituto: z.enum(['sim', 'nao']) }).refine(p => (!p.ate || p.ate >= p.desde) && (p.substituto !== 'sim' || !!p.ate)),
  z.object({ acao: z.literal('encerrar'), pedido: z.uuid(), escola: z.uuid(), lotacao: z.uuid(), ate: Dia }),
]);
export type Pedido = z.infer<typeof PedidoSchema>;
export type Estado = { mensagem: string; sucesso?: boolean; tentativa?: number };
export function erroRpc(code?: string) {
  if (['PGRST202', '42883'].includes(code ?? '')) return 'Equipe ainda não disponível nesta escola. As outras telas continuam funcionando.';
  if (code === '42501') return 'Sem permissão. Confirme sua sessão e o segundo fator.';
  if (code === '23P01' || code === '23505') return 'Já existe uma lotação deste professor, turma e componente nesse período.';
  return 'Não foi possível salvar. Confira as datas e tente novamente.';
}
