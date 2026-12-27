import { dataVisivel, numeroVisivel, type AusenciaProva, type NotaDetalhada } from './dados';
import { HabilidadeBncc } from '../../../../components/habilidade-bncc';
const situacoes = { acertou: 'Acertou', errou: 'Errou', em_branco: 'Em branco', em_conferencia: 'Em conferência', corrigida: 'Corrigida pelo professor' };
export type AnulacaoVista = { avaliacao_id: string; alvo: 'questao' | 'prova'; questao_numero: number | null; anulada_em: string };
const diaAnulacao = (d: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(d));
export function ListaNotas({ notas, ausencias = [], anulacoes = [] }: { notas: NotaDetalhada[]; ausencias?: AusenciaProva[]; anulacoes?: AnulacaoVista[] }) {
  if (!notas.length && !ausencias.length && !anulacoes.length) return <div className="estado"><h2>Ainda não há notas publicadas</h2><p>Quando o professor publicar uma nota sua, ela aparecerá aqui.</p></div>;
  const soProva = anulacoes.filter(a => a.alvo === 'prova' && !notas.some(n => n.avaliacaoId === a.avaliacao_id));
  return <>
    {soProva.length > 0 && <ul aria-label="Provas anuladas">{soProva.map((a, k) => <li key={k}><p>Prova anulada em <time dateTime={a.anulada_em}>{diaAnulacao(a.anulada_em)}</time>. Ela não conta como zero.</p></li>)}</ul>}
    {notas.length > 0 && <ul aria-label="Notas publicadas">{notas.map((nota, i) => <li key={i}>
    <article><h2>{nota.titulo || 'Prova sem título'}</h2><p>{nota.disciplina} · <time dateTime={nota.data}>{dataVisivel(nota.data)}</time></p>
      <p>Nota: <strong>{numeroVisivel(nota.valor)}</strong> de {numeroVisivel(nota.peso_maximo)}</p>
      {nota.corrigidaEm && <p>Nota corrigida em <time dateTime={nota.corrigidaEm}>{new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(nota.corrigidaEm))}</time></p>}
      {anulacoes.filter(a => a.avaliacao_id === nota.avaliacaoId).map((a, k) => <p key={k}>{a.alvo === 'prova' ? 'Prova anulada' : `Questão ${a.questao_numero} anulada`} em <time dateTime={a.anulada_em}>{diaAnulacao(a.anulada_em)}</time></p>)}
      {nota.detalhesIndisponiveis && <p>As questões estão indisponíveis agora. Tente abrir esta página de novo.</p>}
      {nota.questoes && nota.questoes.length > 0 && <details>
        <summary>Ver questões de {nota.titulo || 'Prova sem título'}</summary>
        <p>A nota que vale é a publicada pelo professor, mesmo se for diferente da soma das questões.</p>
        <ol aria-label="Questões da prova">{nota.questoes.map(q => <li key={q.numero}>
          <h3>Questão {q.numero}</h3>
          <p>{q.tipo === 'objetiva' ? 'De marcar' : 'Resposta escrita'} · Peso: {numeroVisivel(q.peso)}</p>
          {q.habilidade && <p>Habilidade da BNCC: <HabilidadeBncc codigo={q.habilidade} /></p>}
          <p style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>Sua resposta: {q.resposta || 'Sem resposta registrada'}</p>
          <p>Situação: {situacoes[q.situacao]}</p>
        </li>)}</ol>
      </details>}
    </article>
  </li>)}</ul>}
    {ausencias.length > 0 && <section aria-labelledby="ausencias-titulo">
      <h2 id="ausencias-titulo">Provas não feitas</h2>
      <ul aria-label="Provas não feitas">{ausencias.map(a => <li key={a.avaliacao_id}>
        <article><h2>{a.titulo || 'Prova sem título'}</h2>
          <p>{a.disciplina} · <time dateTime={a.data}>{dataVisivel(a.data)}</time></p>
          <p>Você não fez esta prova. Fale com seu professor.</p>
          <p>Sem nota.</p>
        </article>
      </li>)}</ul>
    </section>}
  </>;
}
