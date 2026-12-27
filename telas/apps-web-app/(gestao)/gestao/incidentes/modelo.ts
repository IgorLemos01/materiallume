import { z } from 'zod';

export const TecnicoSchema = z.object({
  id: z.uuid(), tipo: z.enum(['pessoa', 'agente_ia']),
  rotulo: z.string().trim().min(1).max(80),
  pessoa: z.union([z.uuid(), z.literal('')]),
  agente: z.string().trim().max(120),
  canal: z.enum(['email', 'telefone', 'whatsapp', 'paperclip']),
  contato: z.string().trim().min(3).max(200), ordem: z.coerce.number().int().min(1).max(99),
}).superRefine((v, ctx) => {
  if (v.tipo === 'pessoa' ? !v.pessoa || !!v.agente || v.canal === 'paperclip' : !!v.pessoa || !v.agente || v.canal !== 'paperclip')
    ctx.addIssue({ code: 'custom', message: 'Confira o tipo, a conta e o canal.' });
});
export type Tecnico = z.infer<typeof TecnicoSchema>;
export type Responsavel = { id: string; tipo: 'pessoa' | 'agente_ia'; papel: 'comandante' | 'decisor' | 'tecnico'; rotulo: string; canal: string; contatoMascarado: string; ordem: number; ativo: boolean };
export type Resultado = { estado: 'pronto'; comandante: boolean; lista: Responsavel[] } | { estado: 'erro' } | { estado: 'sem-permissao' };
export function mascarar(contato: string) { return contato.length > 4 ? `••••${contato.slice(-2)}` : '••••'; }
