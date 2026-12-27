import { contexto, mensagemDe } from '../copiloto/dados';
import { Painel } from './painel';
export const metadata = { title: 'Conteúdo programático · Professor' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  try {
    const c = await contexto();
    return <><h1>Conteúdo programático</h1><p className="introducao">Organize o que a turma vai estudar e registre o que já foi dado.</p>{c.turmas.length ? <Painel turmas={c.turmas} /> : <p>Nenhuma turma vinculada. Peça à escola para conferir sua lotação.</p>}</>;
  } catch (e) { return <><h1>Conteúdo programático</h1><p role="alert">{mensagemDe(e, 'Não foi possível carregar as turmas.')}</p><a href="/professor/conteudo">Tentar novamente</a></>; }
}
