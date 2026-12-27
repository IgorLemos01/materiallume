import 'server-only';
import { z } from 'zod';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
export const ReporteSchema = z.object({ id: z.uuid(), turma: z.string(), funcao: z.enum(['coach', 'professor_ia']), texto: z.string(), criado_em: z.string(), situacao: z.enum(['novo', 'visto', 'resolvido']), observacao: z.string(), escola_id: z.uuid() });
export type Reporte = z.infer<typeof ReporteSchema>;
export async function contexto() {
  const c = await contextoClassroom();
  return c?.sessao.perfil === 'direcao' ? c : null;
}
export async function carregar(pagina = 1): Promise<{ reportes: Reporte[]; fusos: Record<string, string>; temMais: boolean } | null> {
  const numero = z.number().int().min(1).max(10000).parse(pagina);
  if (modoTesteAtivo()) { const { carregarTeste } = await import('./teste'); return carregarTeste(numero); }
  const c = await contexto();
  if (!c) return null;
  // Seleção explícita: nenhum identificador de aluno chega à tela.
  const [r, escolas] = await Promise.all([
    c.cliente.from('ia_reportes').select('id,escola_id,turma,funcao,texto,criado_em,situacao,observacao').order('criado_em', { ascending: false }).order('id', { ascending: false }).range((numero - 1) * 50, numero * 50),
    c.cliente.from('escolas').select('id,fuso'),
  ]);
  if (r.error || escolas.error) throw new Error('reportes_indisponiveis');
  const fusos = Object.fromEntries(z.array(z.object({ id: z.uuid(), fuso: z.string() })).parse(escolas.data).map(e => [e.id, e.fuso]));
  const reportes = z.array(ReporteSchema).parse(r.data);
  return { reportes: reportes.slice(0, 50), fusos, temMais: reportes.length > 50 };
}
