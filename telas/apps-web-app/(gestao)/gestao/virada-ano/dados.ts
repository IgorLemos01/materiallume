import { z } from 'zod';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { lerTodas } from '../../../../lib/leitura/paginas';
import { alvoInicial } from '../../../../lib/formularios/alvo';
import { EscolaSchema, ViradaSchema, type Dados } from './modelo';

export async function carregar(escola?: string): Promise<Dados | null> {
  if (modoTesteAtivo()) return (await import('./teste')).carregarTeste(escola);
  const contexto = await contextoClassroom();
  if (!contexto) return null;
  const c = contexto.cliente;
  const escolas = z.array(EscolaSchema).parse(await lerTodas((i, f) => c.rpc('escolas_geridas_lista', {}, { count: 'exact' }).order('id').range(i, f), (e: { id: string }) => e.id));
  const escolaId = alvoInicial(escolas, escola);
  const dados: Dados = { escolas, escolaId, hoje: '', fuso: '', direcao: contexto.sessao.perfil === 'direcao', viradas: [] };
  if (escola && !escolaId) return null;
  if (!escolaId) return dados;
  const fuso = await c.from('escolas').select('fuso').eq('id', escolaId).single();
  if (fuso.error) throw new Error('Falha ao carregar o fuso da escola');
  dados.fuso = z.object({ fuso: z.string() }).parse(fuso.data).fuso;
  dados.hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: dados.fuso }).format(new Date());
  // Uma linha por virada já aplicada nesta escola: poucas por ano, nunca perto do teto de 1.000.
  const lista = await c.rpc('virada_ano_lista', { p_escola: escolaId });
  if (['PGRST202', '42883'].includes(lista.error?.code ?? '')) return { ...dados, indisponivel: true };
  if (lista.error) throw new Error('Falha ao carregar as viradas');
  dados.viradas = z.array(ViradaSchema).parse(lista.data);
  return dados;
}
