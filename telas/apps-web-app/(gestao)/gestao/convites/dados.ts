import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { z } from 'zod';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { lerTodas } from '../../../../lib/leitura/paginas';
import { configuracao } from '../../../../lib/convites/servico';
export const Linha = z.object({ id: z.uuid(), email: z.email().nullable(), perfil: z.enum(['professor','coordenacao','direcao','secretaria']), estado: z.enum(['pendente','aceito','vencido','cancelado']), expira_em: z.iso.datetime({ offset: true }), criado_em: z.iso.datetime({ offset: true }), pode_cancelar: z.boolean(), lotacoes: z.array(z.object({ turmaId: z.uuid(), componente: z.string() })) });
export type Convite = z.infer<typeof Linha>;
export type Dados = { escolas: { id: string; nome: string }[]; escolaId: string; perfil: 'professor' | 'direcao'; fuso: string; turmas: { id: string; nome: string }[]; convites: Convite[]; indisponivel?: boolean };
export async function carregar(escola?: string): Promise<Dados | null> {
  if (modoTesteAtivo()) return (await import('./teste')).carregarTeste(escola);
  const ctx = await contextoClassroom();
  if (!ctx) return null;
  const c = ctx.cliente;
  const escolas = z.array(z.object({ id: z.uuid(), nome: z.string() })).parse(await lerTodas((i,f) => c.rpc('escolas_geridas_lista', {}, { count: 'exact' }).order('id').range(i,f), (e: {id:string}) => e.id));
  if (escola && !escolas.some(e => e.id === escola)) return null;
  const escolaId = escola ?? escolas[0]?.id ?? '';
  const dados: Dados = { escolas, escolaId, perfil: ctx.sessao.perfil === 'direcao' ? 'professor' : 'direcao', fuso: 'America/Sao_Paulo', turmas: [], convites: [] };
  if (!configuracao()) return { ...dados, indisponivel: true };
  if (!escolaId) return dados;
  const fuso = await c.from('escolas').select('fuso').eq('id', escolaId).single();
  if (fuso.error) throw new Error('Falha ao carregar escola');
  dados.fuso = z.object({ fuso: z.string() }).parse(fuso.data).fuso;
  let ausente = false;
  const linhas = await lerTodas(async (i,f) => {
    const r = await c.rpc('convites_lista', { p_escola: escolaId }, { count: 'exact' }).order('criado_em').order('id').range(i,f);
    if (['PGRST202','42883'].includes(r.error?.code ?? '')) { ausente = true; return { data: [], error: null, count: 0 }; }
    return r;
  }, (e: {id:string}) => e.id);
  if (ausente) return { ...dados, indisponivel: true };
  dados.convites = z.array(Linha).parse(linhas);
  if (dados.perfil === 'professor') dados.turmas = z.array(z.object({ id: z.uuid(), nome: z.string() })).parse(await lerTodas((i,f) => c.from('turmas').select('id,nome', { count:'exact' }).eq('escola_id', escolaId).order('id').range(i,f), (e: {id:string}) => e.id));
  return dados;
}
