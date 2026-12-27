'use client';
import { alvoInicial } from '../../../../lib/formularios/alvo';
import { useFocoErro } from '../../../../components/envio-formulario';
import { Carregando, Vazio } from '../../../../components/estado';

import { useEffect, useRef, useState } from 'react';
import { criarAdaptadorMemoria, pendente, type AdaptadorRevisao, type Revisao, type Item } from './adaptador';
import { Leitura } from './leitura';
import { HabilidadeBncc } from '../../../../components/habilidade-bncc';
import styles from './provas.module.css';

export default function Provas() {
  const adaptador = useRef<AdaptadorRevisao | null>(null);
  const [dados, setDados] = useState<Revisao[]>([]);
  const [selecionada, setSelecionada] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [cenario, setCenario] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const erroRef = useFocoErro<HTMLDivElement>(erro, tentativa);
  async function carregar(a: AdaptadorRevisao) {
    setCarregando(true); setErro('');
    try { const lista = await a.listar(); setDados(lista); setSelecionada(alvoInicial(lista.map(p => p.avaliacao))); }
    catch (e) { setErro((e as Error).message); }
    finally { setCarregando(false); }
  }
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get('cenario') ?? '';
    setCenario(c); const a = criarAdaptadorMemoria(c); adaptador.current = a; void carregar(a);
  }, []);
  const revisao = dados.find(d => d.avaliacao.id === selecionada);
  async function executar(acao: () => Promise<Revisao[]>, mensagem: string) {
    setTentativa(n => n + 1);
    setOcupado(true); setErro('');
    try { setDados(await acao()); setMensagem(`${mensagem} Avaliação: ${revisao?.avaliacao.titulo} · ${revisao?.turma}.`); setConfirmar(false); }
    catch (e) { setErro((e as Error).message); }
    finally { setOcupado(false); }
  }
  return <div className={styles.pagina}>
<h1>Revisão das provas</h1>
    <p className="introducao">Confira a leitura com o recorte da folha. Depois, confirme as notas da turma.</p>
    <p className="aviso">Demonstração com dados fictícios. As alterações ficam apenas nesta sessão.</p>
    {carregando ? <Carregando>Carregando avaliações…</Carregando> : <>
      {erro && <div ref={erroRef} tabIndex={-1} role="alert" className="estado"><p>{erro}</p>{!dados.length && <button onClick={() => void carregar(adaptador.current!)}>Tentar novamente</button>}</div>}
      {!erro && !dados.length && <Vazio><h2>Nenhuma avaliação para revisar</h2><p>As avaliações aparecerão aqui após a leitura das folhas.</p></Vazio>}
      {!!dados.length && <><label htmlFor="avaliacao">Avaliação</label><select id="avaliacao" value={selecionada} disabled={ocupado} onChange={e => { setSelecionada(e.target.value); setConfirmar(false); setMensagem(''); setErro(''); }}>
        <option value="" disabled>Selecione a avaliação</option>{dados.map(d => <option key={d.avaliacao.id} value={d.avaliacao.id}>{d.avaliacao.titulo} — {d.avaliacao.data.split('-').reverse().join('/')}</option>)}
      </select>
      {revisao && <>
        <section className={styles.resumo} aria-label="Resumo da avaliação"><h2>{revisao.avaliacao.titulo}</h2><p>{revisao.turma} · {revisao.avaliacao.disciplina} · {revisao.avaliacao.data.split('-').reverse().join('/')}</p><p><strong>{revisao.itens.filter(pendente).length} respostas exigem revisão</strong> · Notas: {revisao.notas[0]?.estado}</p><p>Confira também as respostas com confiança alta para atribuir a pontuação.</p></section>
        <p role="status" aria-live="polite">{mensagem}</p>
        <ol className={styles.lista}>{revisao.itens.map(item => <li key={item.resposta.id}><Resposta key={`${selecionada}-${item.resposta.id}`} item={item} bloqueada={ocupado || revisao.notas[0]?.estado !== 'rascunho'} decidir={(acao, texto, pontos) => executar(() => adaptador.current!.decidir(selecionada, item.resposta.id, acao, texto, pontos), `Questão ${item.questao.numero} revisada. Nota atualizada para Estudante fictício 01.`)} /></li>)}</ol>
        <section className={styles.resumo} aria-labelledby="notas"><h2 id="notas">Notas da turma</h2>
          {revisao.notas.map(n => <p key={n.id}>Estudante fictício 01 · <strong>{n.valor.toLocaleString('pt-BR')} pontos</strong> · {n.estado}</p>)}
          <p>As notas só ficam disponíveis após confirmar e publicar.</p>
          {revisao.notas[0]?.estado === 'rascunho' && <>
            <button disabled={ocupado || revisao.itens.some(i => i.resposta.fonte !== 'professor')} onClick={() => setConfirmar(true)}>Conferir e confirmar notas</button>
            {revisao.itens.some(i => i.resposta.fonte !== 'professor') && <p>Revise e pontue todas as respostas para continuar.</p>}
            {confirmar && <div className={styles.confirmacao}><h3>Confirmar as notas desta turma?</h3><p>Confira a pontuação acima. Esta confirmação ainda não publica as notas.</p><button disabled={ocupado} onClick={() => void executar(() => adaptador.current!.confirmar(selecionada), 'Notas confirmadas. A publicação depende do próximo clique.')}>Confirmar notas da turma</button> <button disabled={ocupado} onClick={() => setConfirmar(false)}>Continuar revisando</button></div>}
          </>}
          {revisao.notas[0]?.estado === 'confirmada' && <button disabled={ocupado} onClick={() => void executar(() => adaptador.current!.publicar(selecionada), 'Notas publicadas nesta demonstração.')}>Publicar notas confirmadas</button>}
          {revisao.notas[0]?.estado === 'publicada' && <p role="status">Notas publicadas. Revisão encerrada.</p>}
        </section>
      </>}
      </>}
    </>}
  </div>;
}
function Resposta({ item, bloqueada, decidir }: { item: Item; bloqueada: boolean; decidir: (acao: 'aceitar' | 'corrigir' | 'zerar', texto: string, pontos: number) => Promise<void> }) {
  const [texto, setTexto] = useState(item.resposta.lida);
  const [pontos, setPontos] = useState('0');
  const uid = item.resposta.id;
  return <article className={styles.cartao} aria-labelledby={`q-${uid}`}>
    <div><h2 id={`q-${uid}`}>Questão {item.questao.numero} · Estudante fictício 01</h2>
      <p className={styles.motivo}>{item.resposta.fonte === 'professor' ? item.zero ? 'Resposta zerada' : 'Revisão concluída' : item.dupla ? 'Dupla marcação' : pendente(item) ? 'Confiança abaixo de 90%' : 'Conferência da pontuação'}</p>
      <p>Leitura: <strong>{item.resposta.lida || 'Em branco'}</strong></p>
      <Leitura resposta={item.resposta} />
      <form method="post" onSubmit={e => { e.preventDefault(); void decidir('corrigir', texto, Number(pontos)); }}><fieldset disabled={bloqueada}><legend>Revisar resposta · peso {item.questao.peso} pontos</legend>
        <label htmlFor={`texto-${uid}`}>Resposta corrigida{item.questao.tipo === 'objetiva' ? ' (A a E)' : ''}</label>
        <input id={`texto-${uid}`} value={texto} onChange={e => setTexto(e.target.value)} maxLength={item.questao.tipo === 'objetiva' ? 1 : 2000} spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off" />
        {item.questao.tipo === 'escrita' && <><label htmlFor={`pontos-${uid}`}>Pontuação (0 a {item.questao.peso})</label><input id={`pontos-${uid}`} type="number" min="0" max={item.questao.peso} step="0.25" required value={pontos} onChange={e => setPontos(e.target.value)} /></>}
        <div className={styles.acoes}><button className="secundario" type="button" disabled={item.dupla} onClick={() => void decidir('aceitar', texto, Number(pontos))}>Aceitar leitura</button><button type="submit">Salvar correção</button><button className="secundario" type="button" onClick={() => void decidir('zerar', '', 0)}>Zerar resposta</button></div>
        {item.dupla && <p>Duas alternativas marcadas. Corrija para uma alternativa ou zere.</p>}
      </fieldset></form>
      {item.questao.habilidade && <p>Habilidade da BNCC: <HabilidadeBncc codigo={item.questao.habilidade} /></p>}
    </div><figure><img src={item.recorte} alt={`Recorte fictício da folha: questão ${item.questao.numero}`} width="480" height="160" /><figcaption>Recorte da folha · imagem fictícia</figcaption></figure>
  </article>;
}
