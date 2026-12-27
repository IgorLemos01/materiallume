import type { Metadata } from 'next';
import Link from 'next/link';
import { Erro, Vazio } from '../../../../../../components/estado';
import { carregarResultados } from '../../resultados/dados';
import { alunosSemFolha, contextoProfessor, lerRespostasDigitadas } from './dados';
import { Formulario } from './formulario';
import { Ausencia } from './ausencia';
import { SugestaoSegundaChamada } from '../../sugestao-segunda-chamada';

export const metadata: Metadata = { title: 'Alunos sem folha lida · Professor' };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ avaliacao?: string; aluno?: string }> }) {
  const { avaliacao, aluno } = await searchParams;
  const resultado = await carregarResultados();
  const provas = resultado.dados ?? [];
  const prova = provas.find(p => p.avaliacao.id === avaliacao) ?? (!avaliacao && provas.length === 1 ? provas[0] : undefined);
  const c = prova ? await contextoProfessor() : null;
  const lista = prova && c ? await alunosSemFolha(c, prova.avaliacao.id, prova.questoes.length).catch(() => null) : null;
  const escolhido = lista?.alunos.find(a => a.alunoId === aluno);
  const salvas = c && escolhido && !escolhido.ausente
    ? await lerRespostasDigitadas(c, prova!.avaliacao.id, escolhido.alunoId, prova!.questoes).catch(() => ({ ok: false as const, motivo: 'indisponivel' as const }))
    : null;
  const respostasIniciais = salvas?.ok ? Object.fromEntries(salvas.dados.respostas.map(r => [r.questaoId, r.lida])) : {};
  const versao = salvas?.ok ? salvas.dados.versao : null;
  const aviso = salvas && !salvas.ok
    ? salvas.motivo === 'sem_funcao'
      ? 'O banco ainda não tem a conferência de respostas. A lista e a ausência continuam funcionando; a digitação volta quando a coordenação atualizar o banco.'
      : 'Não foi possível carregar as respostas já salvas. Recarregue a página. Nada será gravado sem isso.'
    : undefined;
  const link = (id?: string) => `/professor/provas/lote/sem-folha?${new URLSearchParams({ avaliacao: prova!.avaliacao.id, ...(id ? { aluno: id } : {}) })}`;
  return <>
    <Link href="/professor/provas/lote">← Envio em lote</Link>
    <h1>Alunos sem folha lida</h1>
    <p>Quem não teve a folha lida pode ter faltado ou ter uma folha sem QR. Escolha o aluno e digite as respostas dele.</p>
    {resultado.erro ? <Erro><p>{resultado.erro}</p></Erro> : provas.length === 0 ? <Vazio><h2>Nenhuma avaliação disponível</h2></Vazio> : <>
      <form method="get" className="em-linha"><label htmlFor="avaliacao">Avaliação</label>
        <select id="avaliacao" name="avaliacao" defaultValue={prova?.avaliacao.id ?? ''} required>
          <option value="" disabled>Escolha uma avaliação</option>
          {provas.map(p => <option key={p.avaliacao.id} value={p.avaliacao.id}>{p.avaliacao.titulo}</option>)}
        </select><button type="submit">Ver alunos</button></form>
      {!prova ? avaliacao ? <Erro><p>Avaliação indisponível. Você precisa de lotação vigente na turma e na disciplina da prova.</p></Erro> : <p>Escolha a avaliação para ver os alunos.</p>
        : !lista ? <Erro><p>Não foi possível carregar os alunos. Tente novamente.</p></Erro>
        : <section aria-label="Alunos sem folha lida">
          <h2>{prova.avaliacao.titulo} · {prova.avaliacao.data.split('-').reverse().join('/')}</h2>
          {lista.questoes === 0 && <p role="status">Esta prova não tem questões. Não há o que digitar.</p>}
          {lista.alunos.length === 0 ? <p role="status">Todos os alunos autorizados já têm folha lida.</p> : <ul>
            {lista.alunos.map(a => <li key={a.alunoId}>
              {a.nome}{a.digitado ? ' · respostas digitadas' : ''}{a.temNota ? ' · nota salva' : ''}{a.notaFechada ? ' · nota confirmada' : ''}{' '}
              {!a.ausente && lista.questoes > 0 && <Link href={link(a.alunoId)} aria-label={`Digitar as respostas de ${a.nome}`}>Digitar as respostas</Link>}{' '}
              <Ausencia avaliacaoId={prova.avaliacao.id} alunoId={a.alunoId} nome={a.nome} titulo={prova.avaliacao.titulo}
                data={prova.avaliacao.data.split('-').reverse().join('/')} ausente={a.ausente} digitado={a.digitado}
                temNota={a.temNota} notaFechada={a.notaFechada} />
            </li>)}
          </ul>}
          <SugestaoSegundaChamada avaliacaoId={prova.avaliacao.id} revisao={lista.alunos.filter(a => a.ausente).map(a => a.alunoId).join(',')} />
          {lista.semConsentimento > 0 && <p>{lista.semConsentimento} aluno(s) sem autorização de uso pedagógico não aparecem na lista.</p>}
          {escolhido?.ausente && <p role="status">Desfaça a ausência de {escolhido.nome} antes de digitar as respostas.</p>}
          {escolhido && !escolhido.ausente && <Formulario key={escolhido.alunoId} avaliacaoId={prova.avaliacao.id} alunoId={escolhido.alunoId} nome={escolhido.nome}
            questoes={[...prova.questoes].sort((a, b) => a.numero - b.numero).map(q => ({ id: q.id, numero: q.numero, tipo: q.tipo, peso: q.peso }))} fechada={escolhido.notaFechada}
            versao={versao} respostasIniciais={respostasIniciais} aviso={aviso} />}
          {aluno && !escolhido && <Erro><p>Este aluno não está na lista. Escolha outro.</p></Erro>}
        </section>}
    </>}
  </>;
}
