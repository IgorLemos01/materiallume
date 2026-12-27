import { contexto, lerTurma, mensagemDe } from './dados';
import { Painel } from './painel';
import { HabilidadeBncc } from '../../../../components/habilidade-bncc';
export const metadata = { title: 'Copiloto · Professor' };
export default async function Page({ searchParams }: { searchParams: Promise<{ turma?: string }> }) {
  try {
    const c = await contexto();
    const { turma } = await searchParams;
    const dados = turma ? await lerTurma(turma) : null;
    return <><h1>Copiloto</h1><p>Prepare a aula a partir das habilidades da turma. Revise cada sugestão.</p>
      <form className="em-linha"><label htmlFor="turma">Turma</label> <select id="turma" name="turma" defaultValue={turma ?? ''} required><option value="">Escolha uma turma</option>{c.turmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</select> <button>Consultar turma</button></form>
      {!c.turmas.length ? <p>Nenhuma turma vinculada.</p> : dados ? <><h2>Habilidades da turma</h2>{dados.habilidades.length ? <ul>{dados.habilidades.map(h => <li key={h.codigo}><HabilidadeBncc codigo={h.codigo} sufixo={`: ${Math.round(h.acerto * 100)}% de acerto · ${h.alunos} alunos`} /></li>)}</ul> : <p>A turma ainda não tem indicadores por habilidade.</p>}<Painel key={dados.turma.id} turmaId={dados.turma.id} habilitado={!!dados.habilidades.length} /><h2>Recursos da biblioteca</h2>{dados.catalogo.length ? <ul>{dados.catalogo.map(r => <li key={r.id}><a href={r.url}>{r.titulo}</a></li>)}</ul> : <p>Nenhum recurso encontrado para estas habilidades.</p>}</> : <p>Escolha uma turma para começar.</p>}</>;
  } catch (e) { return <><h1>Copiloto</h1><p role="alert">{mensagemDe(e, 'Não foi possível carregar o copiloto.')}</p><a href="/professor/copiloto">Tentar novamente</a></>; }
}
