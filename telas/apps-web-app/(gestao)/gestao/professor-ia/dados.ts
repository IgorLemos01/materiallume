import 'server-only';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { z } from 'zod';
import { lerTodas } from '../../../../lib/leitura/paginas';
export async function contexto() {
  const c = await contextoClassroom();
  return c?.sessao.perfil === 'direcao' ? c : null;
}
const PainelSchema = z.object({
  prazo: z.boolean().default(false),
  avisos: z.array(z.object({ alerta_id: z.string(), recebido_em: z.string(), escola_id: z.uuid(), operacao: z.enum(['emitida', 'revogada']) })),
  chaves: z.array(z.object({ id: z.uuid(), escola_id: z.uuid(), criada_em: z.string() })),
  historico: z.array(z.object({ ator_id: z.uuid(), ocorrido_em: z.string(), turma: z.string(), turma_id: z.uuid().optional(), ate: z.string().nullable().optional(), encerrada_em: z.string().nullable().optional(), ativa: z.boolean().optional() })),
});
export async function carregar() {
  if (modoTesteAtivo()) { const { carregarTeste } = await import('./teste'); return carregarTeste(); }
  const c = await contexto();
  if (!c) return null;
  const escolas = await c.cliente.rpc('escolas_geridas_lista');
  if (escolas.error) throw new Error('Falha ao carregar escolas');
  const lista = z.array(z.object({ id: z.uuid(), nome: z.string() })).parse(escolas.data);
  const [turmas, painel] = await Promise.all([
    // Página a página (teto de 1.000 linhas do PostgREST, sem erro); falha de página vira null, que lança abaixo.
    lerTodas<unknown>((inicio, fim) => c.cliente.from('turmas').select('id,nome,escola_id,ano_letivo', { count: 'exact' }).in('escola_id', lista.map(e => e.id)).order('nome').order('id').range(inicio, fim), (t) => (t as { id: string }).id).then(linhas => linhas, () => null),
    c.cliente.rpc('gestao_professor_ia_painel'),
  ]);
  if (turmas === null || painel.error) throw new Error('Falha ao carregar professor-IA');
  return { eu: c.sessao.usuarioId, escolas: lista, turmas: z.array(z.object({ id: z.uuid(), nome: z.string(), escola_id: z.uuid(), ano_letivo: z.number() })).parse(turmas), ...PainelSchema.parse(painel.data) };
}
