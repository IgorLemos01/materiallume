import type { Metadata } from 'next';
import { criarClienteServidor, obterSessao } from '../../../../lib/sessao/servidor';
import { dataBr, fraseDaMateria, fraseRetido, nota, ordenarProvas, porAno, TIPO_PROVA } from './dominio';

export const metadata: Metadata = { title: 'Meu resultado · Aluno' };
export const dynamic = 'force-dynamic';

async function carregar() {
  const cliente = await criarClienteServidor();
  if (!cliente) throw new Error('Banco indisponível');
  const sessao = await obterSessao();
  if (sessao?.perfil !== 'aluno') return null;
  const { lerResultadoDoAluno, lerProvasMarcadas } = await import('../../../../../../packages/server/src/resultado-ano/servico');
  const [r, p] = await Promise.all([lerResultadoDoAluno(cliente), lerProvasMarcadas(cliente)]);
  return { r, provas: ordenarProvas(p) };
}

export default async function Page() {
  let corpo;
  try {
    const d = await carregar();
    if (!d) corpo = <div className="estado" role="alert"><h2>Sem permissão</h2><p>Entre com seu perfil de aluno para ver seu resultado.</p></div>;
    else if (!d.r.itens.length && !d.provas.length && !d.r.decisoes.length) corpo = <div className="estado"><h2>Ainda não há resultado</h2><p>Quando suas matérias tiverem média, ela aparece aqui.</p></div>;
    else corpo = <>
      {d.r.decisoes.map(x => <p key={x.anoLetivo} role="note">{fraseRetido(x.anoLetivo)} Decisão de <time dateTime={x.em}>{dataBr(x.em)}</time>.</p>)}
      {d.provas.length > 0 && <section aria-labelledby="prox"><h2 id="prox">Provas marcadas</h2>
        <ul>{d.provas.map(x => <li key={x.avaliacao_id}>{TIPO_PROVA[x.tipo]} · {x.disciplina} · <time dateTime={x.data}>{dataBr(x.data)}</time></li>)}</ul></section>}
      {porAno(d.r.itens).map(g => <section key={g.ano} aria-labelledby={`ano-${g.ano}`}><h2 id={`ano-${g.ano}`}>Ano {g.ano}</h2>
        <ul>{g.itens.map(i => <li key={i.disciplina}><strong>{i.disciplina}</strong>: média do ano {nota(i.media)}. {i.mediaEscola !== null && `Média exigida pela escola: ${nota(i.mediaEscola)}. `}{i.recuperacaoNota !== null && `Nota da recuperação: ${nota(i.recuperacaoNota)}. `}{fraseDaMateria(i, d.r.decisoes.some(x => x.anoLetivo === g.ano))}.</li>)}</ul></section>)}
    </>;
  } catch {
    corpo = <div className="estado" role="alert"><h2>Resultado indisponível</h2><p>Não foi possível carregar. Tente de novo.</p><a className="acao" href="/aluno/resultado">Tentar novamente</a></div>;
  }
  return <><h1>Meu resultado</h1><p>Este resultado é só seu.</p>{corpo}</>;
}
