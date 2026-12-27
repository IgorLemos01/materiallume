import { dataVisivel, diaVisivel } from './modelo';
import Link from 'next/link';
import { Filtro, listar, direcao } from './dados';
import { marcar } from './acoes';
import { ResumoCorrecoes } from './resumo';
import { CorrecaoIndisponivel } from '../../../../lib/correcao/correcao';
import { lerTodas } from '../../../../lib/leitura/paginas';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Correções de nota', referrer: 'no-referrer' as const };
export default async function Correcoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const entrada = await searchParams;
  const filtro = Filtro.safeParse(entrada);
  let ctx;
  try { ctx = await direcao(); } catch {
    return <><h1>Correções de nota</h1><ResumoCorrecoes /><p>Somente a direção pode consultar os detalhes das correções.</p></>;
  }
  if (!filtro.success) return <><h1>Correções de nota</h1><p role="alert">Confira as datas e os filtros. O início deve vir antes do fim.</p><Link href="/gestao/correcoes-de-nota">Limpar filtros</Link></>;
  try {
    const itens = await listar(filtro.data);
    const base = filtro.data.professorId || filtro.data.turmaId ? await listar({ de: filtro.data.de, ate: filtro.data.ate }) : itens;
    const professores = [...new Map(base.filter(i => i.professorId).map(i => [i.professorId!, i.professor ?? 'Professor indisponível'])).entries()];
    const turmas = await lerTodas<{ id: string; nome: string }>((de, ate) => ctx.cliente.from('turmas').select('id,nome', { count: 'exact' }).eq('escola_id', ctx.escolaId).order('id').range(de, ate), i => i.id);
    const parametros = new URLSearchParams(Object.entries(filtro.data).filter((e): e is [string, string] => typeof e[1] === 'string'));
    const campos = Object.entries(filtro.data).map(([nome, valor]) => <input key={nome} type="hidden" name={nome} value={valor ?? ''} />);
    return <><Link href="/gestao">← Visão da escola</Link><h1>Correções de nota</h1><p>Acompanhe alterações de notas publicadas. O aviso aparece dentro do sistema.</p>
      <form style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'end' }}>
        <label style={{ minWidth: 0, maxWidth: '100%' }}>De<input type="text" name="de" placeholder="DD/MM/AAAA" defaultValue={diaVisivel(filtro.data.de)} /></label>
        <label style={{ minWidth: 0, maxWidth: '100%' }}>Até<input type="text" name="ate" placeholder="DD/MM/AAAA" defaultValue={diaVisivel(filtro.data.ate)} /></label>
        <label style={{ minWidth: 0, maxWidth: '100%' }}>Turma<select style={{ maxWidth: '100%' }} name="turmaId" defaultValue={filtro.data.turmaId ?? ''}><option value="">Todas as turmas</option>{turmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
        <label style={{ minWidth: 0, maxWidth: '100%' }}>Professor<select style={{ maxWidth: '100%' }} name="professorId" defaultValue={filtro.data.professorId ?? ''}><option value="">Todos os professores</option>{professores.map(([id,nome]) => <option key={id} value={id}>{nome}</option>)}</select></label>
        <button>Filtrar</button><Link href="/gestao/correcoes-de-nota">Limpar filtros</Link>
      </form>
      <p>{itens.length} correções na lista. {itens.filter(i => !i.vista).length} não vistas.</p>
      {!itens.length ? <p>Nenhuma correção encontrada neste período e com estes filtros.</p> : <>
        <p>O CSV contém dados de alunos. Guarde em local seguro e compartilhe somente com pessoas autorizadas.</p>
        <a href={`/gestao/correcoes-de-nota/exportar?${parametros}`}>Baixar CSV da lista</a>
        <form action={marcar}>{campos}<button disabled={itens.every(i => i.vista)}>Marcar todas da lista como vistas</button></form>
        <ul style={{ padding: 0, listStyle: 'none' }}>{itens.map(i => <li key={i.id} style={{ borderBlockEnd: '1px solid var(--linha)', paddingBlock: '1rem', overflowWrap: 'anywhere' }}>
          <h2>{i.aluno} · {i.titulo}</h2><p>{i.turma} · {dataVisivel(i.corrigidaEm, ctx.fuso)} · {i.vista ? 'Vista' : 'Não vista'}</p>
          <p>Antes: {i.ausenteAntes ? 'Ausente' : i.valorAntes ?? 'Sem nota'} · Depois: {i.valorDepois}</p>
          <details><summary>Detalhes da correção</summary><p>Professor: {i.professor ?? 'Não disponível'}</p><p>Justificativa: {i.justificativa}</p></details>
          {!i.vista && <form action={marcar}>{campos}<input type="hidden" name="id" value={i.id} /><button>Marcar como vista<span className="sr-only">: {i.aluno} · {i.titulo}</span></button></form>}
        </li>)}</ul>
      </>}
    </>;
  } catch (erro) {
    return <><h1>Correções de nota</h1><p role="alert">{erro instanceof CorrecaoIndisponivel ? 'Correções de nota ainda não disponíveis. As outras telas continuam funcionando.' : 'Não foi possível consultar a lista completa. Tente novamente.'}</p><Link href="/gestao/correcoes-de-nota">Tentar novamente</Link></>;
  }
}
