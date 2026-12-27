import Link from 'next/link';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { criarServicoAnulacao } from '../../../../../../packages/server/src/anulacao/servico';
import { Decisao } from './decisao';
import { contarPendentes } from './contagem';
import { dataVisivel } from '../correcoes-de-nota/modelo';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Anulações de prova', referrer: 'no-referrer' as const };
export default async function Anulacoes() {
  const ctx = await contextoClassroom();
  if (!ctx || ctx.sessao.perfil !== 'direcao' || !ctx.sessao.escolaId) return <><h1>Anulações de prova</h1><p role="alert">Somente a direção pode ver e decidir os pedidos.</p></>;
  let itens;
  try { itens = await criarServicoAnulacao(ctx.cliente).listaDirecao(ctx.sessao.escolaId); }
  catch { return <><h1>Anulações de prova</h1><p role="alert">Não foi possível carregar os pedidos.</p><Link href="/gestao/anulacoes">Tentar novamente</Link></>; }
  const fuso = 'America/Sao_Paulo';
  const rotulo = { pendente: 'Aguardando decisão', aprovada: 'Aprovada', recusada: 'Recusada' } as const;
  return <><Link href="/gestao" style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }}>← Visão da escola</Link><h1>Anulações de prova</h1>
    <p>Professores pedem a anulação de uma questão ou da prova. Nada muda antes da sua aprovação.</p>
    <p>{contarPendentes(itens)} aguardando decisão.</p>
    {!itens.length ? <p>Nenhum pedido até agora.</p> : <ul style={{ padding: 0, listStyle: 'none' }}>{itens.map(i => <li key={i.id} style={{ borderBlockEnd: '1px solid var(--linha)', paddingBlock: '1rem', overflowWrap: 'anywhere' }}>
      <h2>{i.alvo === 'questao' ? `Questão ${i.questaoNumero}` : 'Prova inteira'} · {i.titulo}</h2>
      <p>{i.turma} · {i.disciplina} · pedido por {i.professor} em {dataVisivel(i.pedidaEm, fuso)} · {rotulo[i.estado]}</p>
      <p>Justificativa: {i.justificativa}</p>
      {i.motivoRecusa && <p>Motivo da recusa: {i.motivoRecusa}</p>}
      {i.estado === 'pendente' && (i.minha ? <p>Você fez este pedido. Outra pessoa da direção decide.</p> : <Decisao id={i.id} />)}
    </li>)}</ul>}</>;
}
