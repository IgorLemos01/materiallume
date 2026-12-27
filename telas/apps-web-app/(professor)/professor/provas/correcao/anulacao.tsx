'use client';
import { useEffect, useRef, useState } from 'react';
import { carregarAnulacoes, pedirAnulacao } from './acoes';
type Dados = Exclude<Awaited<ReturnType<typeof carregarAnulacoes>>, { erro: string }>;
const data = (d: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(d));
const rotulo = { pendente: 'Aguardando a direção', aprovada: 'Aprovada', recusada: 'Recusada' } as const;
export function PedirAnulacao({ avaliacaoId }: { avaliacaoId: string }) {
  const [dados, setDados] = useState<Dados>();
  const [erro, setErro] = useState('');
  const [alvo, setAlvo] = useState('prova');
  const [justificativa, setJustificativa] = useState('');
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const pedido = useRef<string | null>(null);
  async function ler() {
    const r = await carregarAnulacoes(avaliacaoId);
    if ('erro' in r) setErro(r.erro ?? 'Indisponível.'); else { setErro(''); setDados(r as Dados); }
  }
  useEffect(() => { void ler(); }, [avaliacaoId]);
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); if (ocupado) return;
    setOcupado(true); setTexto('');
    pedido.current ??= crypto.randomUUID();
    try {
      const r = await pedirAnulacao({ avaliacaoId, ...(alvo === 'prova' ? {} : { questaoId: alvo }), pedido: pedido.current, justificativa });
      setTexto(r.texto);
      if (r.ok) { pedido.current = null; setJustificativa(''); await ler(); }
    } catch { setTexto('A resposta não chegou. Envie de novo para conferir.'); }
    finally { setOcupado(false); }
  }
  return <section aria-labelledby="anular-titulo"><h2 id="anular-titulo">Pedir anulação</h2>
    <p>Para questão errada ou prova com problema. A direção decide; nada muda antes.</p>
    {erro && <p role="alert">{erro}</p>}
    {dados && <>
      <form method="post" onSubmit={e => void enviar(e)}>
        <label>O que anular<select value={alvo} onChange={e => { setAlvo(e.target.value); pedido.current = null; }}>
          <option value="prova">A prova inteira</option>
          {dados.questoes.map(q => <option key={q.id} value={q.id}>Questão {q.numero}</option>)}
        </select></label>
        <label>Justificativa (10 a 500 caracteres)<textarea value={justificativa} minLength={10} maxLength={500} required onChange={e => { setJustificativa(e.target.value); pedido.current = null; }} /></label>
        <button disabled={ocupado || justificativa.trim().length < 10}>{ocupado ? 'Enviando…' : 'Pedir anulação'}</button>
      </form>
      {texto && <p role="status">{texto}</p>}
      {dados.itens.length > 0 && <ul aria-label="Pedidos de anulação">{dados.itens.map(i => <li key={i.id}>
        {i.alvo === 'questao' ? `Questão ${i.questaoNumero}` : 'Prova inteira'} · {rotulo[i.estado]} · pedido em {data(i.pedidaEm)}
        {i.motivoRecusa && <> · Motivo da recusa: {i.motivoRecusa}</>}</li>)}</ul>}
    </>}
  </section>;
}
