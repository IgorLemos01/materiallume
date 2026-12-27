import Link from 'next/link';
import { Erro, Vazio } from '../../../../../components/estado';
import { HabilidadeBncc } from '../../../../../components/habilidade-bncc';
import { BaixarPlanilha } from '../../../../../lib/planilha/botao';
import { alunosDaProva, carregarResultados } from './dados';
import { linhasDaProva } from './linhas';

export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ avaliacao?: string }> }) {
  const { avaliacao } = await searchParams;
  const resultado = await carregarResultados();
  const provas = resultado.dados ?? [];
  const prova = provas.find(p => p.avaliacao.id === avaliacao) ?? (!avaliacao ? provas[0] : undefined);
  const linhas = prova ? await alunosDaProva(prova.avaliacao.turmaId).then(a => linhasDaProva(prova, a)).catch(() => null) : [];
  const habilidades = prova ? [...new Set(prova.questoes.map(q => q.habilidade).filter((h): h is string => !!h))].sort() : [];
  return <>
    <Link href="/professor/provas">← Revisão das provas</Link>
    <h1>Resultados da prova</h1>
    {resultado.erro ? <Erro><p>{resultado.erro}</p></Erro> : provas.length === 0 ? <Vazio><h2>Nenhuma avaliação disponível</h2></Vazio> : <>
      <form method="get" className="em-linha"><label htmlFor="avaliacao">Avaliação</label><select id="avaliacao" name="avaliacao" defaultValue={prova?.avaliacao.id ?? ''} required>
        <option value="" disabled>Escolha uma avaliação</option>
        {provas.map(p => <option key={p.avaliacao.id} value={p.avaliacao.id}>{p.avaliacao.titulo}</option>)}
      </select><button type="submit">Ver resultados</button></form>
      {!prova ? <Erro><p>Avaliação indisponível. Você precisa de lotação vigente na turma e na disciplina da prova.</p></Erro> : <section>
        <h2>{prova.avaliacao.titulo}</h2><p>{prova.avaliacao.data.split('-').reverse().join('/')}</p>
        {habilidades.length > 0 && <section aria-labelledby="habilidades-prova"><h3 id="habilidades-prova">Habilidades da prova</h3><ul>{habilidades.map(h => <li key={h}><HabilidadeBncc codigo={h} /></li>)}</ul></section>}
        {linhas === null ? <Erro><p>Não foi possível carregar os alunos da turma. Tente novamente.</p></Erro> : linhas.length === 0 ? <Vazio><p>Nenhuma resposta recebida nesta avaliação.</p></Vazio> : <>
          <BaixarPlanilha url={`/professor/provas/resultados/planilha?${new URLSearchParams({ avaliacao: prova.avaliacao.id })}`} nome="resultados-prova.csv" />
          <div className="tabela-rolavel" role="region" aria-label="Tabela de notas" tabIndex={0}><table><caption>Notas da avaliação</caption><thead><tr><th scope="col">Estudante</th><th scope="col">Nota</th></tr></thead><tbody>
            {linhas.map(l => <tr key={l.id}><th scope="row">{l.aluno}</th><td>{typeof l.nota === 'number' ? l.nota.toLocaleString('pt-BR') : l.nota}</td></tr>)}
          </tbody></table></div>
        </>}
      </section>}
    </>}
  </>;
}
