'use client';
import Link from 'next/link';
import { Atuacoes } from './atuacoes';
import { alvoInicial } from '../../../../lib/formularios/alvo';
import { useFocoErro } from '../../../../components/envio-formulario';
import { Carregando, Vazio } from '../../../../components/estado';

import { useEffect, useMemo, useRef, useState } from 'react';
import { consultarLista, consultarProva } from './acoes';
import type { Comando, ProvaDoBanco, ResumoProva } from '../../../../lib/professor/provas';
import { formatarPontos, lerPontos, objetivas, pedeConferencia, somaSugerida } from '../../../../lib/professor/nota-sugerida';
import { Fechamento } from './fechamento';
import { Imprimir } from './imprimir';
import { Leitura } from './leitura';
import { HabilidadeBncc } from '../../../../components/habilidade-bncc';
import { PendentesSegundaChamada } from './pendentes-segunda-chamada';
import { SugestaoSegundaChamada } from './sugestao-segunda-chamada';
import styles from './provas.module.css';

type ComandoSemProva = Comando extends infer C ? C extends { avaliacaoId: string } ? Omit<C, 'avaliacaoId'> : never : never;
const data = (d: string) => d.split('-').reverse().join('/');

export default function Banco() {
  const [lista, setLista] = useState<ResumoProva[]>([]);
  const [selecionada, setSelecionada] = useState('');
  const [prova, setProva] = useState<ProvaDoBanco | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [tentativa, setTentativa] = useState(0);
  // Só nesta visita: não vai para URL, armazenamento do navegador nem servidor.
  const [semNomes, setSemNomes] = useState(false);
  const [vistos, setVistos] = useState<string[]>([]);
  const [voltou, setVoltou] = useState('');
  const [focar, setFocar] = useState(false);
  const [todas, setTodas] = useState(false);
  const pedido = useRef(0);
  const erroRef = useFocoErro<HTMLDivElement>(erro, tentativa);

  async function abrir(avaliacaoId: string, comando?: ComandoSemProva) {
    const meu = ++pedido.current;
    setTentativa(n => n + 1);
    setErro(''); if (!comando) { setCarregando(true); setProva(null); setMensagem(''); } else setOcupado(true);
    try {
      const r = await consultarProva(avaliacaoId, comando);
      if (meu !== pedido.current) return false;
      if (r.revisada && comando?.acao === 'revisar' && prova) {
        const nova = { ...prova, respostas: prova.respostas.map(x => x.id === comando.respostaId ? { ...x, lida: comando.texto.trim(), fonte: 'professor' as const, confianca: 1, revisaoPendente: false } : x) };
        setProva(nova); setConfirmacao(''); return nova;
      }
      if (r.erro || !r.prova) { if (r.prova) { setProva(r.prova); setConfirmacao(''); } setErro(r.erro ?? 'Não foi possível concluir. Tente novamente.'); return false; }
      setProva(r.prova); setConfirmacao('');
      return r.prova;
    } catch { if (meu === pedido.current) setErro('Não foi possível conectar. Tente novamente.'); return false; }
    finally { if (meu === pedido.current) { setCarregando(false); setOcupado(false); } }
  }
  async function iniciar() {
    setCarregando(true); setErro(''); setTentativa(n => n + 1);
    try {
      const r = await consultarLista();
      if (r.erro) { setErro(r.erro); setCarregando(false); return; }
      const l = r.lista ?? []; setLista(l);
      const alvo = alvoInicial(l);
      setSelecionada(alvo);
      if (alvo) await abrir(alvo); else setCarregando(false);
    } catch { setErro('Não foi possível conectar. Tente novamente.'); setCarregando(false); }
  }
  useEffect(() => { void iniciar(); }, []);

  const ordem = useMemo(() => {
    if (!prova) return [] as string[];
    const ids = [...new Set([...prova.respostas.map(r => r.alunoId), ...prova.notas.map(n => n.alunoId), ...prova.ausentes])].sort();
    if (semNomes) return ids;
    const nome = (id: string) => prova.alunos.find(a => a.id === id)?.nome;
    return ids.slice().sort((a, b) => (nome(a) ?? '￿').localeCompare(nome(b) ?? '￿', 'pt-BR') || a.localeCompare(b));
  }, [prova, semNomes]);
  const numerados = useMemo(() => prova ? [...new Set([...prova.respostas.map(r => r.alunoId), ...prova.notas.map(n => n.alunoId), ...prova.ausentes])].sort() : [], [prova]);
  const rotulo = (alunoId: string) => {
    const nome = semNomes ? undefined : prova?.alunos.find(a => a.id === alunoId)?.nome.trim();
    return nome || `Estudante ${numerados.indexOf(alunoId) + 1}`;
  };
  const bloqueadoDe = (alunoId: string) => { const n = prova?.notas.find(n => n.alunoId === alunoId); return !!n && n.estado !== 'rascunho'; };

  const fila = useMemo(() => {
    if (!prova) return [];
    const q = (id: string) => prova.questoes.find(x => x.id === id)?.numero ?? 0;
    return prova.respostas.slice().sort((a, b) => q(a.questaoId) - q(b.questaoId) || ordem.indexOf(a.alunoId) - ordem.indexOf(b.alunoId));
  }, [prova, ordem]);
  const pede = (r: RespostaDaFila) => pedeConferencia(r, prova?.questoes.find(x => x.id === r.questaoId)?.tipo);
  // Leitura óptica segura não entra na fila: seriam centenas de confirmações por prova. O professor pode pedir para ver.
  const seguras = fila.filter(r => r.fonte !== 'professor' && !pede(r)).length;
  const naFila = fila.filter(r => todas || r.fonte === 'professor' || pede(r));
  const pendentes = naFila.filter(r => r.fonte !== 'professor' && !bloqueadoDe(r.alunoId));
  const atual = (voltou && fila.find(r => r.id === voltou)) || pendentes[0];
  const feitas = naFila.length - pendentes.length;

  async function salvarResposta(respostaId: string, texto: string) {
    const ok = await abrir(selecionada, { acao: 'revisar', respostaId, texto });
    if (!ok) return;
    setVistos(v => [...v, respostaId]); setVoltou(''); setFocar(true); setMensagem('Resposta salva.');
  }
  function voltar() {
    const ultimo = vistos[vistos.length - 1]; if (!ultimo) return;
    setVistos(v => v.slice(0, -1)); setVoltou(ultimo); setFocar(true); setMensagem('');
  }
  async function executar(comando: ComandoSemProva) {
    const ok = await abrir(selecionada, comando);
    if (!ok) return;
    const aluno = 'alunoId' in comando ? comando.alunoId : '';
    setMensagem(`Alteração salva: ${ok.avaliacao.titulo}${aluno ? ` · ${rotulo(aluno)}` : ''}.`);
  }
  function escolher(id: string) {
    setSelecionada(id); setVistos([]); setVoltou(''); setFocar(false); setTodas(false); setConfirmacao(''); setMensagem(''); setErro('');
    if (id) void abrir(id); else { setProva(null); pedido.current++; setCarregando(false); }
  }

  const q = atual && prova?.questoes.find(x => x.id === atual.questaoId);
  const daQuestao = q ? naFila.filter(r => r.questaoId === q.id) : [];
  const pesoTotal = prova?.questoes.reduce((s, x) => s + x.peso, 0) ?? 0;
  return <div className={styles.pagina}>
<h1>Revisão das provas</h1>
    <p className="introducao">Confira as leituras e salve a nota total de cada estudante. Depois, confirme e publique.</p>
    {carregando && <Carregando>Carregando…</Carregando>}
    {erro && <div ref={erroRef} tabIndex={-1} role="alert" className="estado"><p>{erro}</p><button disabled={ocupado || carregando} onClick={() => void (selecionada ? abrir(selecionada) : iniciar())}>Tentar novamente</button></div>}
    <PendentesSegundaChamada revisao={JSON.stringify(prova?.ausentes ?? [])} />
    <p role="status">{mensagem}</p>
    {!carregando && !erro && !lista.length && <Vazio><h2>Nenhuma avaliação para revisar</h2><p>As avaliações aparecerão após o cadastro e a leitura das folhas.</p></Vazio>}
    {!!lista.length && <><label htmlFor="avaliacao">Avaliação</label><select id="avaliacao" disabled={ocupado || carregando} value={selecionada} onChange={e => escolher(e.target.value)}>
      <option value="" disabled>Selecione a avaliação</option>{lista.map(a => <option key={a.id} value={a.id}>{a.titulo} — {data(a.data)}</option>)}
    </select>
    <label className={styles.opcao}><input type="checkbox" checked={semNomes} onChange={e => setSemNomes(e.target.checked)} />Corrigir sem ver os nomes</label></>}
    {prova && <section aria-busy={ocupado || carregando}>
      <h2>{prova.avaliacao.titulo}</h2><Atuacoes avaliacaoId={prova.avaliacao.id} /><p>{prova.avaliacao.disciplina} · {data(prova.avaliacao.data)}</p>
      <SugestaoSegundaChamada semNomes={semNomes} avaliacaoId={prova.avaliacao.id} revisao={JSON.stringify(prova.ausentes)} />
      <p><a href={`/professor/provas/caderno?prova=${prova.avaliacao.id}`}>Abrir o caderno de questões</a></p>
      <Imprimir key={prova.avaliacao.id} avaliacaoId={prova.avaliacao.id} />
      {!ordem.length && <p>Nenhuma resposta recebida nesta avaliação.</p>}
      {!!fila.length && <section className={styles.fila} aria-labelledby="titulo-fila">
        <h3 id="titulo-fila">Para conferir</h3>
        <p role="status" aria-live="polite">{feitas} de {naFila.length} respostas conferidas</p>
        {seguras > 0 && <label className={styles.opcao}><input type="checkbox" checked={todas} onChange={e => setTodas(e.target.checked)} />Rever também as {seguras} respostas lidas com segurança</label>}
        {atual && q ? <>
          <p>Questão {q.numero} · {formatarPontos(q.peso)} {q.peso === 1 ? 'ponto' : 'pontos'} · {daQuestao.indexOf(atual) + 1} de {daQuestao.length} nesta questão</p>
          <Conferir key={atual.id} resposta={atual} objetiva={q.tipo === 'objetiva'} aluno={rotulo(atual.alunoId)} numero={q.numero}
            bloqueado={ocupado || bloqueadoDe(atual.alunoId)} focar={focar} onSalvar={t => salvarResposta(atual.id, t)} />
          <button type="button" className="secundario" disabled={ocupado || !vistos.length} onClick={voltar}>Voltar</button>
          {/* Depois do Voltar: a descrição longa tem botão e não pode entrar no caminho do teclado da fila. */}
          {q.habilidade && <p>Habilidade da BNCC: <HabilidadeBncc codigo={q.habilidade} /></p>}
        </> : <>
          <p>{seguras ? 'Nenhuma resposta pendente.' : 'Todas as respostas foram conferidas.'} Salve a nota de cada estudante abaixo.</p>
          <button type="button" className="secundario" disabled={ocupado || !vistos.length} onClick={voltar}>Voltar</button>
        </>}
      </section>}
      {ordem.map(alunoId => {
        const nota = prova.notas.find(n => n.alunoId === alunoId);
        const respostas = prova.respostas.filter(r => r.alunoId === alunoId);
        const bloqueado = ocupado || bloqueadoDe(alunoId);
        const nome = rotulo(alunoId);
        return <article className={styles.resumo} key={`${selecionada}-${alunoId}`}>
          <h3>{nome}</h3>
          <p>Nota: {prova.ausentes.includes(alunoId) ? (prova.segundaChamada[alunoId] ? `Segunda chamada em ${data(prova.segundaChamada[alunoId]!)}` : 'Ausente') : nota ? `${nota.valor.toLocaleString('pt-BR')} pontos · ${nota.estado}` : 'Ainda não salva'}</p>
          {(nota?.estado === 'publicada' || prova.ausentes.includes(alunoId)) && <Link className="acao" href={`/professor/provas/correcao?avaliacao=${prova.avaliacao.id}&aluno=${alunoId}`}>Corrigir nota</Link>}
          <NotaAluno key={`${nota?.valor ?? 'nova'}-${nota?.estado ?? ''}-${respostas.map(r => r.lida).join('|')}`} prova={prova} alunoId={alunoId} nome={nome} nota={nota} pesoTotal={pesoTotal}
            desabilitado={bloqueado || !respostas.length} onSalvar={valor => executar({ acao: 'nota', alunoId, valor })} />
          {nota && nota.estado !== 'publicada' && <>
            <button disabled={ocupado} onClick={() => setConfirmacao(alunoId)}>{nota.estado === 'rascunho' ? 'Conferir e confirmar nota' : 'Conferir e publicar nota'}</button>
            {confirmacao === alunoId && <div className={styles.confirmacao}>
              <p>{nota.estado === 'rascunho' ? 'Confirmar' : 'Publicar'} {nota.valor.toLocaleString('pt-BR')} pontos de {nome}?</p>
              <button disabled={ocupado} onClick={() => void executar({ acao: nota.estado === 'rascunho' ? 'confirmar' : 'publicar', alunoId, valorEsperado: nota.valor })}>Confirmar {nota.estado === 'rascunho' ? 'nota' : 'publicação'}</button>
              <button disabled={ocupado} onClick={() => setConfirmacao('')}>Cancelar</button>
            </div>}
          </>}
        </article>;
      })}
      <Fechamento key={prova.avaliacao.id} avaliacaoId={prova.avaliacao.id} semNomes={semNomes} revisao={JSON.stringify([prova.notas, prova.respostas])} ocupado={ocupado} aoOcupar={setOcupado} atualizar={async () => { const r = await consultarProva(selecionada); if (r.prova) setProva(r.prova); else setErro(r.erro ?? 'Atualize os dados.'); }} />
    </section>}
  </div>;
}

type RespostaDaFila = ProvaDoBanco['respostas'][number];
/** Uma resposta por vez. O texto digitado vive aqui: se salvar falhar, nada é perdido. Enter = "Leitura certa". */
function Conferir({ resposta, objetiva, aluno, numero, bloqueado, focar, onSalvar }: {
  resposta: RespostaDaFila; objetiva: boolean; aluno: string; numero: number; bloqueado: boolean; focar: boolean; onSalvar: (texto: string) => Promise<void>;
}) {
  const [texto, setTexto] = useState(resposta.lida);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => { if (focar) campo.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const igual = texto === resposta.lida;
  return <form method="post" onSubmit={e => { e.preventDefault(); void onSalvar(texto); }}>
    <fieldset disabled={bloqueado}><legend>Questão {numero} · {aluno}</legend>
      <p>Resposta lida: <span className={styles.lida}>{resposta.lida || 'Em branco'}</span></p>
      <Leitura resposta={resposta} />
      <p>Recorte da folha indisponível neste painel. Confira a folha original.</p>
      <label htmlFor="conferir-texto">Resposta{objetiva ? ' (A a E ou em branco)' : ''}</label>
      <input ref={campo} id="conferir-texto" name="texto" value={texto} onChange={e => setTexto(e.target.value)} maxLength={objetiva ? 1 : 2000} spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off" />
      <button type="submit">{igual ? 'Leitura certa' : 'Salvar correção'}</button>
    </fieldset>
  </form>;
}

type NotaDoBanco = ProvaDoBanco['notas'][number];
/** Soma sugerida: objetivas pelo gabarito + pontos digitados das escritas. Só preenche o campo; o professor salva e pode mudar. */
function NotaAluno({ prova, alunoId, nome, nota, pesoTotal, desabilitado, onSalvar }: {
  prova: ProvaDoBanco; alunoId: string; nome: string; nota?: NotaDoBanco; pesoTotal: number; desabilitado: boolean; onSalvar: (valor: number) => Promise<void>;
}) {
  const obj = objetivas(prova.questoes, prova.respostas, alunoId);
  const escritas = prova.questoes.filter(q => q.tipo !== 'objetiva');
  const [pontos, setPontos] = useState<Record<string, string>>({});
  const [manual, setManual] = useState<string | null>(null);
  const lidos = escritas.map(q => lerPontos(pontos[q.id] ?? '', q.peso));
  const sugerida = somaSugerida(obj.pontos, lidos.map(p => p ?? 0));
  const mexeu = Object.keys(pontos).length > 0;
  const valor = manual ?? (mexeu || !nota ? String(sugerida) : String(nota.valor));
  return <form method="post" onSubmit={e => { e.preventDefault(); void onSalvar(Number(valor)); }}>
    <fieldset disabled={desabilitado}><legend>Nota total da avaliação</legend>
      {obj.maximo > 0 && <p>Objetivas: {formatarPontos(obj.pontos)} de {formatarPontos(obj.maximo)} pontos</p>}
      {escritas.map(q => <div key={q.id}>
        <label htmlFor={`pontos-${alunoId}-${q.id}`}>Pontos da questão {q.numero} · {nome} (máximo {formatarPontos(q.peso)})</label>
        <input id={`pontos-${alunoId}-${q.id}`} type="number" inputMode="decimal" min="0" max={q.peso} step="0.01" value={pontos[q.id] ?? ''}
          aria-invalid={lerPontos(pontos[q.id] ?? '', q.peso) === null} onChange={e => { setPontos(p => ({ ...p, [q.id]: e.target.value })); setManual(null); }} />
      </div>)}
      {!!escritas.length && <p className={styles.nota}>Os pontos de cada questão escrita não são gravados. Só a nota total é salva.</p>}
      <label htmlFor={`nota-${alunoId}`}>Pontuação de {nome}</label>
      <input id={`nota-${alunoId}`} name="valor" type="number" inputMode="decimal" min="0" max={pesoTotal} step="0.01" required value={valor} onChange={e => setManual(e.target.value)} />
      <button type="submit" disabled={lidos.includes(null)}>Salvar nota em rascunho</button>
    </fieldset>
  </form>;
}
