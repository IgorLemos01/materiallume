'use client';
import { TextoAluno } from '../../../../components/campo-aluno';
import { useRef, useState, useTransition } from 'react';
import type { RoteiroAula } from '../../../../../../packages/ia/src/index';
import { perguntar, reportar } from './acoes';

type Item = { id: string; pergunta: string; etapa: string; texto?: string; erro?: string; avisoEscola?: boolean; modoProva?: boolean; reportado?: string; erroReporte?: string };
const caixa = { background: 'var(--superficie)', border: '1px solid var(--linha)', borderRadius: 'var(--raio-cartao)', boxShadow: 'var(--sombra-1)', padding: 16, margin: '12px 0', maxWidth: '40rem' } as const;

// O histórico fica só nesta tela: some ao recarregar. O roteiro é só para mostrar; o servidor usa o dele.
export function ProfessorIa({ roteiro }: { roteiro: RoteiroAula }) {
  const [etapa, setEtapa] = useState(0);
  const [itens, setItens] = useState<Item[]>([]);
  const [texto, setTexto] = useState('');
  const [pendente, comecar] = useTransition();
  const campo = useRef<HTMLTextAreaElement>(null);
  const atual = roteiro.etapas[etapa]!;

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const pergunta = texto.trim();
    if (!pergunta || pendente) return;
    const nomeEtapa = atual.titulo;
    comecar(async () => {
      const r = await perguntar(pergunta, etapa).catch(() => ({ erro: 'Não foi possível conectar. Sua pergunta continua no campo.' }));
      if (!('erro' in r)) setTexto('');
      setItens((v) => [...v, 'erro' in r ? { id: crypto.randomUUID(), pergunta, etapa: nomeEtapa, erro: r.erro } : { id: r.id, pergunta, etapa: nomeEtapa, texto: r.texto, modoProva: r.modoProva, avisoEscola: r.avisoEscola }]);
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
      <section aria-labelledby="roteiro-titulo" style={caixa}>
        <p role="note"><strong>Aula de demonstração.</strong> Este roteiro é um exemplo, não uma aula real.</p>
        <h2 id="roteiro-titulo">{roteiro.titulo}</h2>
        <ol aria-label="Etapas da aula">
          {roteiro.etapas.map((t, i) => (
            <li key={t.titulo} aria-current={i === etapa ? 'step' : undefined}>
              {i === etapa ? <strong>{t.titulo} (etapa atual)</strong> : t.titulo} · {t.minutos} min
            </li>
          ))}
        </ol>
        <p>{atual.descricao}</p>
        <button type="button" onClick={() => setEtapa(etapa - 1)} disabled={etapa === 0 || pendente}>Etapa anterior</button>{' '}
        <button type="button" onClick={() => setEtapa(etapa + 1)} disabled={etapa === roteiro.etapas.length - 1 || pendente}>Próxima etapa</button>
      </section>
      <section aria-label="Conversa" aria-live="polite">
        {itens.length === 0 && <p>Escreva sua dúvida sobre a etapa atual.</p>}
        {itens.map((i) => (
          <article key={i.id} style={caixa}>
            <p><strong>Você</strong> ({i.etapa}): {i.pergunta}</p>
            {i.erro ? <p role="alert">{i.erro}</p> : (
              <>
                {i.modoProva && <p role="status">Modo de prova: vou ajudar só com dicas.</p>}
                <p><strong>Professor-IA:</strong> {i.texto}</p>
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
