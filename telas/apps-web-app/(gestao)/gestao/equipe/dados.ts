import { z } from 'zod';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { lerTodas } from '../../../../lib/leitura/paginas';
import { alvoInicial } from '../../../../lib/formularios/alvo';
import { EscolaSchema, ProfessorSchema, RegistroSchema, TurmaSchema, type Dados } from './modelo';
class FuncaoIndisponivel extends Error {}
function conferir<T extends { error: { code?: string } | null }>(resposta: T): T {
  if (['PGRST202', '42883'].includes(resposta.error?.code ?? '')) throw new FuncaoIndisponivel();
  return resposta;
}
export async function carregar(escola?: string): Promise<Dados | null> {
  if (modoTesteAtivo()) return (await import('./teste')).carregarTeste(escola);
  const contexto = await contextoClassroom();
  if (!contexto) return null;
  const c = contexto.cliente;
  const escolas = z.array(EscolaSchema).parse(await lerTodas((i, f) => c.rpc('escolas_geridas_lista', {}, { count: 'exact' }).order('id').range(i, f), (e: { id: string }) => e.id));
  const escolaId = alvoInicial(escolas, escola);
  const dados: Dados = { hoje: '', escolas, escolaId, professores: [], turmas: [], lotacoes: [] };
  if (escola && !escolaId) return null;
  if (!escolaId) return dados;
  const fuso = await c.from('escolas').select('fuso').eq('id', escolaId).single();
  if (fuso.error) throw new Error('Falha ao carregar o fuso da escola');
  dados.hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: z.object({ fuso: z.string() }).parse(fuso.data).fuso }).format(new Date());
  try {
    dados.professores = z.array(ProfessorSchema).parse(await lerTodas(async (i, f) => conferir(await c.rpc('gestao_equipe_professores', { p_escola: escolaId }, { count: 'exact' }).order('id').range(i, f)), (p: { id: string }) => p.id));
    dados.turmas = z.array(TurmaSchema).parse(await lerTodas((i, f) => c.from('turmas').select('id,nome', { count: 'exact' }).eq('escola_id', escolaId).order('id').range(i, f), (t: { id: string }) => t.id));
    // RPC própria não depende de acesso do professor nem de um IN com milhares de turmas.
    dados.lotacoes = z.array(RegistroSchema).parse(await lerTodas(async (i, f) => conferir(await c.rpc('gestao_equipe_lotacoes', { p_escola: escolaId }, { count: 'exact' }).order('id').range(i, f)), (l: { id: string }) => l.id));
  } catch (erro) {
    // lerTodas mantém a guarda de leitura incompleta. Só função ausente permite fallback.
    if (erro instanceof FuncaoIndisponivel) return { ...dados, professores: [], lotacoes: [], indisponivel: true };
    throw erro;
  }
  return dados;
}
