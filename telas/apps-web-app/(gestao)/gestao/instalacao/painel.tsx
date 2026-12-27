'use client';
import { useState, useTransition } from 'react';
import { definir, simular } from './acoes';
import { PASSOS, formatarData, formatarMedia, lerMedia, type Dados } from './modelo';

type Ok = Extract<Dados, { estado: 'ok' }>;
type Simul = { media: number; alunosMudam: number };

export function Painel({ dados }: { dados: Ok }) {
  return <>
    <ol aria-label="Passos da instalação">{PASSOS.map(p => <li key={p.id}><PassoMedia dados={dados} titulo={p.titulo} /></li>)}</ol>
  </>;
}

function PassoMedia({ dados, titulo }: { dados: Ok; titulo: string }) {
  const { media, podeDefinir, escolaId, ano } = dados;
  const [texto, setTexto] = useState('');
  const [motivo, setMotivo] = useState('');
  const [simul, setSimul] = useState<Simul | null>(null);
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const [pedido, setPedido] = useState(() => crypto.randomUUID());
  const [ocupado, iniciar] = useTransition();
  const valor = lerMedia(texto);
  const mudando = media.definida;
  const campo = (e: string) => { setTexto(e); setSimul(null); setMsg(null); };

  const erro = (t: string) => setMsg({ tipo: 'erro', texto: t });
  const aoSimular = () => iniciar(async () => {
    if (valor === null) return erro('Digite uma média de 0 a 10, com uma casa.');
    if (valor === media.media) return erro('Essa já é a média atual.');
    if (motivo.trim().length < 10) return erro('Escreva o motivo, com pelo menos 10 letras.');
    const r = await simular({ escola: escolaId, ano, media: valor });
    if (!r.ok) return erro(r.mensagem);
    setSimul({ media: valor, alunosMudam: r.dados.alunosMudam });
  });
  const aoSalvar = () => iniciar(async () => {
    if (valor === null) return erro('Digite uma média de 0 a 10, com uma casa.');
    const r = await definir({ escola: escolaId, ano, media: valor, pedido, ...(mudando ? { motivo: motivo.trim(), alunosMudam: simul?.alunosMudam } : {}) });
    if (!r.ok) { if (r.tipo === 'mudou') setSimul(null); return erro(r.mensagem); }
    setMsg({ tipo: 'ok', texto: `Média salva: ${formatarMedia(r.dados.media)}.` });
    setTexto(''); setMotivo(''); setSimul(null); setPedido(crypto.randomUUID());
  });

  return <section aria-labelledby="passo-media">
    <h2 id="passo-media">{titulo}</h2>
    <p>Nota mínima para passar de ano em {ano}. Cada escola define a sua.</p>
    {dados.indisponivel ? <p role="status">A instalação da escola ainda não está disponível neste banco. O resto continua funcionando.</p> : <>
      <p>{media.definida && media.media !== null
        ? <>Média atual: <strong>{formatarMedia(media.media)}</strong>{media.definidaEm && <> · definida em {formatarData(media.definidaEm)}</>}</>
        : <strong>Média não definida.</strong>}</p>
      {!media.definida && !media.anoEncerrado && <p>Enquanto a média não for definida, nada é calculado com ela.</p>}
      {media.anoEncerrado ? <p role="status">Este ano já foi encerrado pela virada. A média não muda.</p>
        : !podeDefinir ? <p>Só a direção da escola define a média.</p>
        : <form method="post" onSubmit={e => { e.preventDefault(); if (mudando) { if (simul) aoSalvar(); else aoSimular(); } else aoSalvar(); }} noValidate>
          <label htmlFor="media-valor">{mudando ? 'Nova média (0 a 10)' : 'Média de aprovação (0 a 10)'}</label>
          <input id="media-valor" name="media" inputMode="decimal" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} value={texto} onChange={e => campo(e.target.value)} aria-describedby="media-dica" required />
          <p id="media-dica">Exemplos: 5, 6 ou 7,5.</p>
          {mudando && <>
            <label htmlFor="media-motivo">Motivo da mudança</label>
            <textarea id="media-motivo" name="motivo" rows={3} maxLength={500} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} value={motivo} onChange={e => { setMotivo(e.target.value); setSimul(null); }} required />
          </>}
          {simul && <p role="status">Com a média {formatarMedia(simul.media)}, <strong>{simul.alunosMudam} {simul.alunosMudam === 1 ? 'aluno muda' : 'alunos mudam'} de situação</strong>. Confirme para salvar.</p>}
          <button type="submit" disabled={ocupado}>{!mudando ? 'Definir média' : simul ? `Confirmar: ${simul.alunosMudam} ${simul.alunosMudam === 1 ? 'aluno muda' : 'alunos mudam'}` : 'Ver quantos alunos mudam'}</button>
        </form>}
      {msg && <p role={msg.tipo === 'erro' ? 'alert' : 'status'}>{msg.texto}</p>}
      {dados.podeDefinir && <Historico dados={dados} />}
    </>}
  </section>;
}

function Historico({ dados }: { dados: Ok }) {
  return <section aria-labelledby="historico-media">
    <h3 id="historico-media">Histórico</h3>
    {!dados.registros.length ? <p>Nenhuma definição ainda.</p> : <>
      <ul>{dados.registros.map(r => <li key={r.id}>
        <strong>{formatarData(r.criadoEm)}</strong> · {r.mediaAntes === null ? 'definida' : `de ${formatarMedia(r.mediaAntes)}`} {r.mediaAntes === null ? '' : 'para'} {formatarMedia(r.mediaDepois)}
        {r.motivo && <> · {r.motivo}</>}{r.mediaAntes !== null && <> · {r.alunosMudam} {r.alunosMudam === 1 ? 'aluno mudou' : 'alunos mudaram'} de situação</>}
      </li>)}</ul>
      {dados.temMaisRegistros && <p role="status">Há registros mais antigos. Mostrando os 50 mais recentes.</p>}
    </>}
  </section>;
}
