import { z } from 'zod';
import { contexto } from '../../../(professor)/professor/copiloto/dados';
import { nomesDosAlunos, planoDeTeste } from '../../../(professor)/professor/copiloto/planos';
import { obterSessao } from '../../../../lib/sessao/servidor';
import { Pedido, Recurso, conferirPlano, arquivoPlano, type RegistroPlano, type RecursoOffline } from '../../../../lib/plano-offline/modelo';

export async function GET(req: Request) {
  const erro = (status: number) => new Response('Não foi possível baixar o plano. Volte e tente novamente.', { status, headers: { 'Cache-Control': 'private, no-store', 'Content-Type': 'text/plain; charset=utf-8' } });
  const pedido = Pedido.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!pedido.success) return erro(400);
  try {
    const c = await contexto(); // exige professor; cliente da sessão, sob RLS
    let plano: RegistroPlano;
    let recursos: RecursoOffline[] = [];
    if (c.cliente) {
      const sessao = await obterSessao();
      if (!sessao || sessao.perfil !== 'professor') return erro(403);
      const { data, error } = await c.cliente.from('planos_aula')
        .select('plano_id, versao, professor_id, turma_id, conteudo, aprovado_em')
        .eq('plano_id', pedido.data.planoId).eq('versao', pedido.data.versao).eq('professor_id', sessao.usuarioId).maybeSingle();
      if (error || !data) return erro(404);
      plano = conferirPlano(data, sessao.usuarioId);
      const ids = [...new Set(plano.conteudo.etapas.flatMap(e => e.recursoId ? [e.recursoId] : []))];
      if (ids.length) {
        const r = await c.cliente.rpc('biblioteca_itens', { p_ids: ids });
        if (r.error) return erro(503);
        recursos = z.array(Recurso).parse(r.data);
      }
    } else {
      if (!c.teste || c.teste.escopo !== 'turma-principal') return erro(403);
      const p = await planoDeTeste(pedido.data.planoId, pedido.data.versao);
      if (!p) return erro(404);
      const id = '00000000-0000-4000-8000-000000000002';
      plano = conferirPlano({ ...p, professor_id: id }, id);
      recursos = plano.conteudo.etapas.flatMap(e => e.recursoId ? [{ id: e.recursoId, titulo: 'Recurso de demonstração', fonte: 'Biblioteca de demonstração', licenca: 'CC BY', url_origem: 'https://exemplo.org/' }] : []);
    }
    const turma = c.turmas.find(t => t.id === plano.turma_id);
    if (!turma) return erro(404);
    const html = arquivoPlano(plano, turma.nome, recursos, await nomesDosAlunos(true));
    return new Response(html, { headers: {
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store',
      'Content-Disposition': `attachment; filename="plano-aula-v${plano.versao}.html"`,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
    } });
  } catch { return erro(403); }
}
