import { z } from 'zod';
import { acessoClassroom, contextoClassroom } from '../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { lerTodas, emLotes } from '../../../../lib/leitura/paginas';
import { Alunos } from './modelo';
export async function carregar(turma?: string) {
  if (!await acessoClassroom()) return null;
  if (modoTesteAtivo()) return (await import('./teste')).carregarTeste(turma);
  const contexto = await contextoClassroom();
  if (!contexto) return null;
  const escolas = await contexto.cliente.rpc('escolas_geridas_lista');
  if (escolas.error) throw new Error('Falha ao consultar escolas');
  const geridas = z.array(z.object({ id: z.uuid(), nome: z.string() })).parse(escolas.data);
  const resposta = await emLotes(geridas.map(e => e.id), lote => lerTodas<{ id: string; nome: string; ano_letivo: number; escola_id: string }>((inicio, fim) => contexto.cliente.from('turmas').select('id,nome,ano_letivo,escola_id', { count: 'exact' })
    .in('escola_id', lote).order('nome').order('id').range(inicio, fim), t => t.id));
  const turmas = z.array(z.object({ id: z.uuid(), nome: z.string(), ano_letivo: z.number(), escola_id: z.uuid() })).parse(resposta)
    .map(t => ({ id: t.id, nome: `${geridas.find(e => e.id === t.escola_id)?.nome} · ${t.nome} · ${t.ano_letivo}` }));
  if (turma && !turmas.some(t => t.id === turma)) throw new Error('Turma indisponível');
  if (!turma) return { turmas, turma: '', alunos: [], indisponivel: false };
  const lista = await contexto.cliente.rpc('gestao_matriculas_lista', { p_turma: turma });
  if (lista.error && ['PGRST202', '42883'].includes(lista.error.code)) return { turmas, turma, alunos: [], indisponivel: true };
  if (lista.error) throw new Error('Falha ao consultar matrículas');
  return { turmas, turma, alunos: Alunos.parse(lista.data), indisponivel: false };
}
