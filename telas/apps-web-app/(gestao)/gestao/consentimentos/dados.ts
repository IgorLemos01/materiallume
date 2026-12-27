import { alvoInicial } from '../../../../lib/formularios/alvo';
import { z } from 'zod';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { AlunosSchema } from './modelo';
import { lerTodas } from '../../../../lib/leitura/paginas';
export async function carregar(turmaId?: string) {
  if (modoTesteAtivo()) {
    const { dadosTeste } = await import('./teste');
    const dados = await dadosTeste();
    if (turmaId && dados && turmaId !== dados.turmaId) throw new Error('Turma indisponível');
    return dados;
  }
  const contexto = await contextoClassroom();
  if (!contexto) return null;
  const escolas = await contexto.cliente.rpc('escolas_geridas_lista');
  if (escolas.error) throw new Error('Falha ao carregar escolas');
  const geridas = z.array(z.object({ id: z.uuid(), nome: z.string() })).parse(escolas.data);
  // Página a página: uma rede com histórico de anos pode passar de 1.000 turmas, e o PostgREST cortaria sem erro.
  let turmas: unknown[];
  try {
    turmas = await lerTodas<unknown>((inicio, fim) => contexto.cliente.from('turmas').select('id,nome,ano_letivo,escola_id', { count: 'exact' }).in('escola_id', geridas.map(e => e.id)).order('nome').order('id').range(inicio, fim), (t) => (t as { id: string }).id);
  } catch { throw new Error('Falha ao carregar turmas'); }
  const opcoes = z.array(z.object({ id: z.uuid(), nome: z.string(), ano_letivo: z.number(), escola_id: z.uuid() })).parse(turmas).map(t => ({ ...t, nome: `${geridas.find(e => e.id === t.escola_id)?.nome} · ${t.nome}` }));
  const selecionada = alvoInicial(opcoes, turmaId);
  if (turmaId && !opcoes.some(t => t.id === turmaId)) throw new Error('Turma indisponível');
  if (!selecionada) return { turmas: opcoes, turmaId: '', alunos: [] };
  const lista = await contexto.cliente.rpc('gestao_consentimentos_lista', { p_turma: selecionada });
  if (lista.error) throw new Error('Falha ao consultar consentimentos');
  return { turmas: opcoes, turmaId: selecionada, alunos: AlunosSchema.parse(lista.data) };
}

// Permissão de exibição; a rota e a RPC revalidam a autorização em cada consulta.
export async function podeConsultarFamilia() {
  if (modoTesteAtivo()) {
    const { cookies } = await import('next/headers');
    const { cookieSessaoTeste, lerSessaoTeste } = await import('../../../../lib/sessao-teste');
    return lerSessaoTeste((await cookies()).get(cookieSessaoTeste)?.value) === 'direcao';
  }
  return (await contextoClassroom())?.sessao.perfil === 'direcao';
}
