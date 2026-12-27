'use client';
import { TextoAluno } from '../../../../components/campo-aluno';
import { useRef, useState, useTransition } from 'react';
import { perguntar, reportar } from './acoes';

type Item = { id: string; pergunta: string; texto?: string; erro?: string; avisoEscola?: boolean; modoProva?: boolean; paraPraticar?: { id: string; titulo: string; url: string }[]; reportado?: string; erroReporte?: string };
const caixa = { background: 'var(--superficie)', border: '1px solid var(--linha)', borderRadius: 'var(--raio-cartao)', boxShadow: 'var(--sombra-1)', padding: 16, margin: '12px 0', maxWidth: '40rem' } as const;
const praticar = { marginTop: 12, paddingTop: 8, borderTop: '1px solid var(--linha)' } as const;

// O histórico fica só nesta tela: some ao recarregar.
export function Coach() {
  const [itens, setItens] = useState<Item[]>([]);
  const [texto, setTexto] = useState('');
  const [pendente, comecar] = useTransition();
  const campo = useRef<HTMLTextAreaElement>(null);

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const pergunta = texto.trim();
    if (!pergunta || pendente) return;
    comecar(async () => {
      const r = await perguntar(pergunta).catch(() => ({ erro: 'Não foi possível conectar. Sua pergunta continua no campo.' }));
      if (!('erro' in r)) setTexto('');
      setItens((v) => [...v, 'erro' in r ? { id: crypto.randomUUID(), pergunta, erro: r.erro } : { id: r.id, pergunta, texto: r.texto, modoProva: r.modoProva, avisoEscola: r.avisoEscola, paraPraticar: r.paraPraticar }]);
      campo.current?.focus();
    });
  }
  function denunciar(id: string) {
    comecar(async () => {
      const r = await reportar(id).catch(() => ({ ok: false, mensagem: 'Não foi possível reportar. Tente de novo.' }));
      setItens((v) => v.map((i) => (i.id === id ? { ...i, reportado: r.ok ? r.mensagem : undefined, erroReporte: r.ok ? undefined : r.mensagem } : i)));
    });
  }

  return (
    <>
      <section aria-label="Conversa" aria-live="polite">
        {itens.length === 0 && <p>Escreva sua dúvida abaixo.</p>}
        {itens.map((i) => (
          <article key={i.id} style={caixa}>
            <p><strong>Você:</strong> {i.pergunta}</p>
            {i.erro ? <p role="alert">{i.erro}</p> : (
              <>
                {i.modoProva && <p role="status">Modo de prova: vou ajudar só com dicas.</p>}
                <p><strong>Coach:</strong> {i.texto}</p>
                {i.paraPraticar?.length ? (
                  <section aria-labelledby={`praticar-${i.id}`} style={praticar}>
                    <h2 id={`praticar-${i.id}`} style={{ fontSize: '1rem', margin: '0 0 4px' }}>Para praticar</h2>
                    <p style={{ margin: '0 0 4px' }}>Escolha uma atividade para treinar.</p>
                    <ul style={{ margin: 0 }}>
                      {i.paraPraticar.map((a) => <li key={a.id}><a href={a.url} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 'var(--campo-alvo)' }} target="_blank" rel="noopener noreferrer">{a.titulo}</a></li>)}
                    </ul>
                  </section>
                ) : null}
                {i.reportado ? <p>{i.reportado}</p> : <><p>Ao reportar, a direção recebe esta resposta e a turma para corrigir a IA. Até cinco reportes por dia.</p><button type="button" onClick={() => denunciar(i.id)} disabled={pendente}>Reportar resposta</button>{i.erroReporte && <p role="alert">{i.erroReporte}</p>}</>}
              </>
            )}
          </article>
        ))}
        {pendente && <p role="status">Pensando…</p>}
      </section>
      <form method="post" onSubmit={enviar} style={caixa}>
        <label htmlFor="pergunta">Sua pergunta</label>
        <TextoAluno id="pergunta" ref={campo} readOnly={pendente} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={2000} rows={3} required style={{ display: 'block', width: '100%', margin: '8px 0' }} />
        <button type="submit" disabled={pendente}>Enviar</button>
      </form>
    </>
  );
}
