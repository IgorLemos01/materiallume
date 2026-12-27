import { z } from 'zod';
import { contextoClassroom } from '../../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../../lib/sessao-teste';
import { lerTodas, emLotes } from '../../../../../lib/leitura/paginas';
import { ProfessorSchema } from '../modelo';
import { AlvoSchema, PreviaSchema, mensagemErro, type Previa } from './modelo';
export class FalhaDesligamento extends Error {}
export async function listar(escola: string) {
  if (modoTesteAtivo()) return (await import('./teste')).listar(escola);
  const ctx = await contextoClassroom();
  if (!ctx || !z.uuid().safeParse(escola).success) throw new FalhaDesligamento(mensagemErro('42501'));
  return z.array(AlvoSchema).parse(await lerTodas(async (i,f) => {
    const r = await ctx.cliente.rpc('equipe_direcao_lista', { p_escola: escola }, { count: 'exact' }).order('id').range(i,f);
    if (r.error) throw new FalhaDesligamento(mensagemErro(r.error.code));
    return r;
  }, (a: {id:string}) => a.id));
}
export async function carregar(vinculo: string) {
  if (!z.uuid().safeParse(vinculo).success) throw new FalhaDesligamento(mensagemErro('42501'));
  if (modoTesteAtivo()) return (await import('./teste')).carregar(vinculo);
  const ctx = await contextoClassroom();
  if (!ctx) throw new FalhaDesligamento(mensagemErro('42501'));
  const r = await ctx.cliente.rpc('equipe_desligamento_previa', { p_vinculo: vinculo });
  if (r.error) throw new FalhaDesligamento(mensagemErro(r.error.code));
  const previa = PreviaSchema.parse(r.data);
  // JSON escalar não sofre o teto PostgREST; a lista embutida também percorre lerTodas.
  previa.turmas = await lerTodas(async (i,f) => ({ data: previa.turmas.slice(i,f+1), count: previa.turmas.length, error: null }), t => t.id);
  const substitutos = previa.perfil === 'professor' ? z.array(ProfessorSchema).parse(await lerTodas((i,f) => ctx.cliente.rpc('gestao_equipe_professores', { p_escola: previa.escola }, { count: 'exact' }).order('id').range(i,f), (p: {id:string}) => p.id)).filter(p => p.id !== previa.pessoa) : [];
  return { previa, substitutos };
}
export async function semProfessor(previa: Previa) {
  const ctx = await contextoClassroom();
  if (!ctx) throw new Error('Sem sessão');
  const ids = [...new Set(previa.turmas.map(t => t.turma))];
  const linhas = z.array(z.object({ id: z.uuid(), turma_id: z.uuid(), componente: z.string(), desde: z.iso.date(), ate: z.iso.date().nullable(), desligada_em: z.iso.datetime({ offset: true }).nullable() })).parse(await emLotes(ids, lote => lerTodas((i,f) => ctx.cliente.from('lotacoes').select('id,turma_id,componente,desde,ate,desligada_em', { count:'exact' }).in('turma_id',lote).order('id').range(i,f), (l: {id:string}) => l.id)));
  return previa.turmas.filter(t => !linhas.some(l => l.turma_id === t.turma && l.componente.trim().toLowerCase() === t.componente.trim().toLowerCase() && !l.desligada_em && l.desde <= previa.hoje && (!l.ate || l.ate >= previa.hoje)));
}
