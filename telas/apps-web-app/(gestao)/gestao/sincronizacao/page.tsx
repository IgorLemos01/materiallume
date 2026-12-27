import Link from 'next/link';
import { carregar } from './dados';
import { FalhaSincronizacao, indisponivel, lerCursor } from './modelo';
import { Lista } from './lista';
import styles from '../equipe/equipe.module.css';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Registros que não entraram' };
export default async function Pagina({ searchParams }: { searchParams: Promise<{ escola?: string; antesEm?: string; antesId?: string }> }) {
  let dados;
  try { const p = await searchParams; dados = await carregar(p.escola, lerCursor(p.antesEm, p.antesId)); }
  catch (e) { return <div className={styles.tela}><Link href="/gestao">← Visão da escola</Link><h1>Registros que não entraram</h1><p role="alert">{e instanceof FalhaSincronizacao ? e.message : 'Não foi possível carregar a lista. Tente novamente.'}</p></div>; }
  return <div className={styles.tela}><Link href="/gestao">← Visão da escola</Link><h1>Registros que não entraram</h1>
    <p>Presenças, notas e quizzes feitos na escola que a nuvem recusou ao sincronizar. Nada se perde: o registro continua guardado na escola.</p>
    {!dados ? <section role="alert"><h2>Sem permissão</h2><p>Entre como direção e confirme o segundo fator.</p></section> : <>
      {!dados.escolas.length ? <p>Nenhuma escola disponível.</p> : <form><label htmlFor="escola-sync">Escola</label><select id="escola-sync" name="escola" defaultValue={dados.escolaId} required><option value="" disabled>Selecione a escola</option>{dados.escolas.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}</select><button>Consultar escola</button></form>}
      {dados.indisponivel ? <p role="status">{indisponivel}</p> : dados.escolaId ? <>
        <Lista recusas={dados.recusas} total={dados.total} />
        {!!dados.naoGuardadas && <p role="status">Mais {dados.naoGuardadas} recusas não foram guardadas nesta lista porque o limite da escola foi atingido. Os registros continuam na escola.</p>}
        <nav aria-label="Páginas de registros">
          {dados.paginada && <Link href={`/gestao/sincronizacao?${new URLSearchParams({ escola: dados.escolaId })}`}>Voltar ao início</Link>}
          {dados.proxima && <Link href={`/gestao/sincronizacao?${new URLSearchParams({ escola: dados.escolaId, ...dados.proxima })}`}>Próxima página</Link>}
        </nav>
      </> : !!dados.escolas.length && <p>Selecione uma escola para ver os registros.</p>}
    </>}
  </div>;
}
