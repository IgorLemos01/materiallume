'use client';
import { useEffect, useRef, useState } from 'react';
import { consultarFechamento, fecharNotas } from './acoes';
import styles from './fechamento.module.css';
import { type LinhaFechamento, type PedidoFechamento, type ResultadoFechamento } from '../../../../lib/professor/fechamento';

type Servico = {
  carregar: (id: string) => Promise<{ linhas?: LinhaFechamento[]; erro?: string }>;
  executar: (p: PedidoFechamento) => Promise<{ resultados?: ResultadoFechamento[]; erro?: string }>;
};
const servicoBanco: Servico = { carregar: consultarFechamento, executar: fecharNotas };
const categorias = ['pronta', 'rever', 'sem_folha', 'ausente', 'sem_consentimento', 'sem_nota', 'confirmada', 'publicada'] as const;
const titulos = ['Notas prontas', 'Respostas para rever', 'Sem folha ou respostas', 'Ausentes', 'Sem consentimento', 'Notas ainda não salvas', 'Notas confirmadas', 'Notas publicadas'];
export function Fechamento({ avaliacaoId, atualizar, ocupado = false, aoOcupar, revisao, semNomes = false, servico = servicoBanco }: {
  avaliacaoId: string; revisao?: string; semNomes?: boolean; atualizar: () => Promise<unknown>; ocupado?: boolean; aoOcupar?: (valor: boolean) => void; servico?: Servico;
}) {
  const [linhas, setLinhas] = useState<LinhaFechamento[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [executando, setExecutando] = useState(false);
  const [acao, setAcao] = useState<'confirmar' | 'publicar' | null>(null);
  const [valoresEsperados, setValoresEsperados] = useState<Record<string, number>>({});
  const [alvos, setAlvos] = useState<string[]>([]);
  const [resultados, setResultados] = useState<ResultadoFechamento[] | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const cancelar = useRef<HTMLButtonElement>(null);
  const origem = useRef<HTMLButtonElement | null>(null);
  const resultado = useRef<HTMLDivElement>(null);
  const trava = useRef(false);
  async function carregar() {
    setCarregando(true); setErro('');
    try { const r = await servico.carregar(avaliacaoId); if (r.erro || !r.linhas) { setLinhas([]); setErro(r.erro ?? 'Não foi possível carregar o resumo.'); } else setLinhas(r.linhas); }
    catch { setLinhas([]); setErro('Não foi possível carregar o resumo. Tente novamente.'); }
    finally { setCarregando(false); }
  }
  useEffect(() => { void carregar(); }, [avaliacaoId, revisao]);
  useEffect(() => {
    if (acao) { dialogo.current?.showModal(); cancelar.current?.focus(); }
    else if (dialogo.current?.open) { dialogo.current.close(); origem.current?.focus(); }
  }, [acao]);
  useEffect(() => { if (resultados) resultado.current?.focus(); }, [resultados]);
  const bloqueado = ocupado || executando || carregando || !!erro;
  function preparar(a: 'confirmar' | 'publicar', botao: HTMLButtonElement) {
    origem.current = botao;
    setValoresEsperados(Object.fromEntries(linhas.filter(l => typeof l.valor === 'number').map(l => [l.id, l.valor!])));
    setAlvos(linhas.filter(l => l.situacao === (a === 'confirmar' ? 'pronta' : 'confirmada')).map(l => l.id));
    setResultados(null); setAcao(a);
  }
  async function executar() {
    if (!acao || trava.current) return;
    trava.current = true; setExecutando(true); aoOcupar?.(true);
    try {
      const r = await servico.executar({ avaliacaoId, acao, alunos: alvos, valoresEsperados });
      // Fechar antes de focar o resultado, que fica fora do diálogo.
      setAcao(null);
      setResultados(r.resultados ?? alvos.map(alunoId => ({ alunoId, ok: false, motivo: r.erro ?? 'Resultado indisponível. Atualize os dados.' })));
      await carregar(); await atualizar();
    } catch { setAcao(null); setResultados(alvos.map(alunoId => ({ alunoId, ok: false, motivo: 'Conexão interrompida. Atualize os dados antes de tentar novamente.' }))); }
    finally { trava.current = false; setExecutando(false); aoOcupar?.(false); }
  }
  return <section className={styles.painel} aria-labelledby="fechamento-titulo" aria-busy={carregando || executando}>
    <h3 id="fechamento-titulo">Fechar a prova da turma</h3>
    <p>Confira o resumo. Só as notas prontas entram na confirmação. Depois, publique as confirmadas.</p>
    {carregando && <p role="status">Carregando resumo da turma…</p>}
    {erro && <div role="alert"><p>{erro}</p><button disabled={executando || ocupado} onClick={() => void carregar()}>Atualizar resumo</button></div>}
    {!carregando && !erro && <>
      {!linhas.length && <p>Nenhum aluno ativo nesta turma.</p>}
      {categorias.map((categoria, i) => {
        const lista = linhas.filter(l => l.situacao === categoria);
        return <details key={categoria}><summary>{titulos[i]}: {lista.length}</summary>
          {lista.length ? <ul>{lista.map(l => <li key={l.id}>{semNomes ? `Estudante ${linhas.findIndex(x => x.id === l.id) + 1}` : l.nome}</li>)}</ul> : <p>Nenhum aluno nesta situação.</p>}
        </details>;
      })}
    </>}
    <p>Alunos ausentes, sem folha, sem consentimento ou com respostas pendentes ficam de fora. Nenhuma nota zero é criada.</p>
    <button disabled={bloqueado || !linhas.some(l => l.situacao === 'pronta')} onClick={e => preparar('confirmar', e.currentTarget)}>Confirmar as notas prontas</button>{' '}
    <button disabled={bloqueado || !linhas.some(l => l.situacao === 'confirmada')} onClick={e => preparar('publicar', e.currentTarget)}>Publicar para os alunos</button>
    <dialog className={styles.dialogo} ref={dialogo} aria-labelledby="confirmar-fechamento" onCancel={e => { if (executando) e.preventDefault(); else setAcao(null); }}>
      <h3 id="confirmar-fechamento">{acao === 'confirmar' ? 'Confirmar' : 'Publicar'} notas de {alvos.length} alunos?</h3>
      <p>{acao === 'confirmar' ? 'As notas serão confirmadas. Os alunos só poderão vê-las depois da publicação.' : 'Os alunos poderão ver suas notas. Uma nota publicada não poderá ser alterada.'}</p>
      <ul>{alvos.map(id => <li key={id}>{semNomes ? `Estudante ${linhas.findIndex(l => l.id === id) + 1}` : linhas.find(l => l.id === id)?.nome}: {valoresEsperados[id]?.toLocaleString('pt-BR') ?? 'Valor indisponível'} pontos</li>)}</ul>
      <p>A situação de cada aluno será conferida novamente. Quem tiver impedimento ficará de fora.</p>
      <button ref={cancelar} disabled={executando} onClick={() => setAcao(null)}>Cancelar</button>{' '}
      <button disabled={executando} onClick={() => void executar()}>{executando ? 'Processando…' : acao === 'confirmar' ? `Confirmar ${alvos.length} notas` : `Publicar ${alvos.length} notas`}</button>
    </dialog>
    {resultados && <div ref={resultado} tabIndex={-1} aria-labelledby="resultado-fechamento">
      <h4 id="resultado-fechamento">Resultado do fechamento</h4>
      <p role="status">{resultados.filter(r => r.ok).length} concluídos. {resultados.filter(r => !r.ok).length} ficaram de fora.</p>
      <ul>{resultados.map(r => <li key={r.alunoId}>{semNomes ? `Estudante ${linhas.findIndex(l => l.id === r.alunoId) + 1}` : linhas.find(l => l.id === r.alunoId)?.nome ?? 'Estudante'}: {r.ok ? 'Concluído' : r.motivo}</li>)}</ul>
    </div>}
  </section>;
}
