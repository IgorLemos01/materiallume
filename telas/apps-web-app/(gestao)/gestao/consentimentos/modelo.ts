import { z } from 'zod';
import { ConsentimentoSchema } from '@lume/contracts';

export const finalidades = ConsentimentoSchema.shape.finalidades.element.options;
export const rotulos = { uso_pedagogico: 'Uso pedagógico', ia_pseudonimizada: 'IA com pseudônimo', gravacao_aula: 'Gravação de aula' };
export const HistoricoSchema = ConsentimentoSchema.extend({ revogadoEm: z.iso.datetime({ offset: true }).nullable().optional() });
export const AlunosSchema = z.array(z.object({ id: z.uuid(), nome: z.string(), matricula: z.string(), historico: z.array(HistoricoSchema) }));
export type Aluno = z.infer<typeof AlunosSchema>[number];
export type Registro = Aluno['historico'][number];
export function ultimo(historico: Registro[], finalidade: typeof finalidades[number]) {
  return historico.filter(c => c.finalidades.includes(finalidade)).sort((a, b) => Date.parse(b.concedidoEm) - Date.parse(a.concedidoEm) || Number(!!b.revogadoEm) - Number(!!a.revogadoEm))[0];
}
export function situacao(historico: Registro[], finalidade: typeof finalidades[number], agora = Date.now()) {
  const c = ultimo(historico, finalidade);
  return !c ? 'Sem registro' : c.revogadoEm ? 'Revogado' : Date.parse(c.concedidoEm) > agora ? 'Concessão futura' : 'Vigente';
}
// Mesma regra de public.gestao_sem_consentimento_contagem (0057): tudo que não é 'Vigente' em uso pedagógico.
export function contarSemConsentimento(alunos: Aluno[], agora = Date.now()) {
  return alunos.filter(a => situacao(a.historico, 'uso_pedagogico', agora) !== 'Vigente').length;
}
export function dataCivil(valor: string) {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor);
  if (!partes) return '';
  const [, d, m, a] = partes;
  const iso = `${a}-${m}-${d}`;
  const data = new Date(`${iso}T12:00:00Z`);
  return Number.isFinite(data.getTime()) && data.toISOString().slice(0, 10) === iso ? iso : '';
}
export const PedidoSchema = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('registrar'), id: z.uuid(), alunoId: z.uuid(), responsavel: z.string().trim().min(1).max(200), versaoTermo: z.string().trim().min(1).max(40), data: z.string().transform(dataCivil).pipe(z.iso.date()), finalidades: z.array(ConsentimentoSchema.shape.finalidades.element).min(1).max(3) }),
  z.object({ acao: z.literal('revogar'), id: z.uuid(), alunoId: z.uuid(), confirmado: z.literal('sim') }),
]);
export type Estado = { mensagem: string; sucesso?: boolean };
