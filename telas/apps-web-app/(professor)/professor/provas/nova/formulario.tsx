'use client';
import { useFocoErro } from '../../../../../components/envio-formulario';
import { useEffect, useState, useTransition, type FormEvent } from 'react';
import { criarProva, type Resultado } from './acoes';
import { Assistente, Sugestoes, useTemas } from './painel-assistente';
import type { QuestaoTela } from './assistente-tipos';
import { cabeNaFolha, lerQuestoes, ordemDaFolha, MAX_ESCRITAS, MAX_OBJETIVAS } from './dominio';
import { Caderno } from './caderno';
import { Editor, texto, vazia } from './questao';
import { apagarRascunhos, gravarRascunho, lerRascunho, type Campos } from './rascunho';
import styles from './nova.module.css';

const LIMITE = `A folha permite até ${MAX_OBJETIVAS} objetivas e ${MAX_ESCRITAS} escritas.`;
const CAMPOS_VAZIOS: Campos = { titulo: '', turmaId: '', disciplina: '', data: '' };

/** Objetivas ficam antes das escritas, como na folha. */
const inserir = (lista: QuestaoTela[], q: QuestaoTela) => {
  if (q.tipo === 'escrita') return [...lista, q];
  const ultima = lista.map(x => x.tipo).lastIndexOf('objetiva');
  return [...lista.slice(0, ultima + 1), q, ...lista.slice(ultima + 1)];
};

export function Formulario({ turmas, usuario }: { turmas: { id: string; nome: string; disciplinas: string[] }[]; usuario: string }) {
  const [pendente, iniciar] = useTransition();
  const [avaliacaoId, setAvaliacaoId] = useState(() => crypto.randomUUID()); // chave de idempotência: reenviar não duplica
  const [campos, setCampos] = useState<Campos>(CAMPOS_VAZIOS);
  const [questoes, setQuestoes] = useState<QuestaoTela[]>([]);
  const [sugestoes, setSugestoes] = useState<QuestaoTela[]>([]);
  const [atalho, setAtalho] = useState('');
  const [tentativaAtalho, setTentativaAtalho] = useState(0);
  const [erroAtalho, setErroAtalho] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pronto, setPronto] = useState(false);
  const [r, setR] = useState<Resultado | null>(null);
  const [pdf, setPdf] = useState<string | null>(null);

  // O rascunho volta depois de erro ou de recarregar a página.
  useEffect(() => {
    const salvo = lerRascunho(usuario);
    if (salvo) { setAvaliacaoId(salvo.avaliacaoId); setCampos({ ...CAMPOS_VAZIOS, ...salvo.campos }); setQuestoes(salvo.questoes); setSugestoes(salvo.sugestoes); }
    setPronto(true);
    // Sair da conta apaga o rascunho deste navegador.
    const aoSair = (e: Event) => { if ((e.target as HTMLFormElement | null)?.action?.includes('/sessao/sair')) apagarRascunhos(); };
    document.addEventListener('submit', aoSair, true);
    return () => document.removeEventListener('submit', aoSair, true);
  }, [usuario]);
  useEffect(() => { if (pronto && !r?.ok) gravarRascunho(usuario, { avaliacaoId, campos, questoes, sugestoes }); }, [pronto, usuario, avaliacaoId, campos, questoes, sugestoes, r]);

  const { temas, erro: erroTemas } = useTemas(campos.turmaId, campos.disciplina.trim());
  const lista = temas ?? [];
  const campo = (k: keyof Campos) => (e: { target: { value: string } }) => setCampos(c => ({ ...c, [k]: e.target.value }));
  const mudar = (uid: string, p: Partial<QuestaoTela>) => setQuestoes(l => l.map(q => q.uid === uid ? { ...q, ...p } : q));
  const mudarSugestao = (uid: string, p: Partial<QuestaoTela>) => setSugestoes(l => l.map(q => q.uid === uid ? { ...q, ...p } : q));
  const mover = (uid: string, d: -1 | 1) => setQuestoes(l => {
    const i = l.findIndex(q => q.uid === uid), j = i + d;
    if (i < 0 || j < 0 || j >= l.length) return l;
    const c = [...l]; [c[i], c[j]] = [c[j]!, c[i]!]; return c;
  });
  const adicionar = (tipo: 'objetiva' | 'escrita') => {
    if (!cabeNaFolha([...questoes, { tipo }])) { setAviso(LIMITE); return; }
    setAviso(null); setQuestoes(l => inserir(l, vazia(tipo)));
  };
  function aprovar(lista: QuestaoTela[]) {
    if (!cabeNaFolha([...questoes, ...lista])) { setAviso(`${LIMITE} Remova questões antes de aprovar.`); return false; }
    setAviso(null);
    setQuestoes(atual => lista.reduce((acc, q) => inserir(acc, { ...q, conferirGabarito: false }), atual));
    setSugestoes(s => s.filter(x => !lista.some(q => q.uid === x.uid)));
    return true;
  }
  function usarAtalho() {
    setTentativaAtalho(n => n + 1);
    const l = lerQuestoes(atalho);
    if (!l.ok) { setErroAtalho(l.mensagem); return; }
    if (!cabeNaFolha([...questoes, ...l.questoes])) { setErroAtalho(LIMITE); return; }
    setErroAtalho(null); setAtalho('');
    setQuestoes(atual => l.questoes.reduce((acc, q) => inserir(acc, { ...vazia(q.tipo), gabarito: q.gabarito ?? '', habilidade: q.habilidade ?? '' }), atual));
  }

  const erroRef = useFocoErro(r && !r.ok, r);
  const erroAtalhoRef = useFocoErro(erroAtalho, tentativaAtalho);
  const avisoRef = useFocoErro(aviso);
  const ordemOk = ordemDaFolha(questoes);
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    iniciar(async () => {
      const res = await criarProva({ avaliacaoId, turmaId: campos.turmaId, disciplina: campos.disciplina, titulo: campos.titulo, data: campos.data,
        questoes: questoes.map(q => ({ tipo: q.tipo, gabarito: q.gabarito, habilidade: q.habilidade, ...(q.enunciado.trim() ? { enunciado: q.enunciado, ...(q.tipo === 'objetiva' ? { alternativas: q.alternativas } : {}) } : {}) })) }).catch(() => ({ ok: false as const, mensagem: 'Não foi possível salvar. Seus dados continuam no formulário.' }));
      setR(res);
      if (res.ok) apagarRascunhos();
      if (res.ok && res.impressao.ok) {
        const bin = atob(res.impressao.pdf);
        setPdf(URL.createObjectURL(new Blob([Uint8Array.from(bin, c => c.charCodeAt(0))], { type: 'application/pdf' })));
      } else setPdf(null);
    });
  }
  const temCaderno = questoes.some(q => q.enunciado.trim());
  if (r?.ok) return <div role="status">
    <p>Prova criada. {r.folhas} {r.folhas === 1 ? 'folha' : 'folhas'}.</p><p>{campos.titulo} · Turma: {turmas.find(t => t.id === campos.turmaId)?.nome}.</p>
    <div className={styles.acoes}>
      {temCaderno && <a className="acao" href={`/professor/provas/caderno?prova=${r.avaliacaoId}`}>Imprimir o caderno de questões</a>}
      {r.impressao.ok && pdf ? <a className="acao" href={pdf} download="folhas-da-turma.pdf">Imprimir as folhas de resposta</a> : <button type="button" disabled>Imprimir as folhas de resposta</button>}
    </div>
    {!temCaderno && <p>Esta prova não tem enunciados. Só as folhas de resposta ficam para imprimir.</p>}
    {!r.impressao.ok && <p>{r.impressao.mensagem}</p>}
    <p><a href="/professor/provas">Ver provas e imprimir folhas depois</a></p>
    <p><a href="/professor/provas/nova" onClick={() => { apagarRascunhos(); }}>Criar outra prova</a></p>
  </div>;
  return <div className={styles.tela}>
    <div className={styles.principal}>
      <form method="post" onSubmit={enviar} aria-busy={pendente}>
        <label>Título<input name="titulo" required maxLength={150} value={campos.titulo} onChange={campo('titulo')} {...texto} /></label>
        <label htmlFor="turma">Turma</label><select id="turma" name="turma" required value={campos.turmaId} onChange={e => setCampos(c => ({ ...c, turmaId: e.target.value, disciplina: '' }))}>
          <option value="" disabled>Escolha uma turma</option>{turmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</select>
        <label htmlFor="disciplina">Disciplina</label><select id="disciplina" name="disciplina" required value={campos.disciplina} onChange={campo('disciplina')} disabled={!campos.turmaId}>
          <option value="" disabled>Escolha uma disciplina</option>{turmas.find(t => t.id === campos.turmaId)?.disciplinas.map(d => <option key={d} value={d}>{d}</option>)}</select>
        <p>Somente suas disciplinas com lotação vigente nesta turma.</p>
        <label>Data (DD/MM/AAAA)<input name="data" required inputMode="numeric" placeholder="DD/MM/AAAA" pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}" value={campos.data} onChange={campo('data')} {...texto} /></label>

        <section aria-labelledby="tit-questoes"><h2 id="tit-questoes">Questões ({questoes.length})</h2>
          <p className={styles.ajuda}>{LIMITE} Coloque as objetivas antes das escritas. Dá para montar só com as letras do gabarito.</p>
          <div className={styles.rapido}><label htmlFor="atalho">Gabarito rápido</label>
            <textarea id="atalho" rows={3} value={atalho} onChange={e => setAtalho(e.target.value)} aria-describedby="ajuda-atalho" {...texto} />
            <p id="ajuda-atalho" className={styles.ajuda}>Uma questão por linha. Objetiva: letra de A a E, com habilidade se quiser (ex.: B EF06MA01). Escrita: &quot;escrita: resposta esperada&quot;.</p>
            <button className="secundario" type="button" onClick={usarAtalho} disabled={!atalho.trim()}>Adicionar ao editor</button>
            {erroAtalho && <p ref={erroAtalhoRef} tabIndex={-1} role="alert" className={styles.erro}>{erroAtalho}</p>}</div>
          {questoes.length ? <Editor questoes={questoes} temas={lista} mudar={mudar} mover={mover} remover={uid => setQuestoes(l => l.filter(q => q.uid !== uid))} /> : <p>Nenhuma questão ainda. Adicione abaixo ou peça ajuda ao assistente.</p>}
          {!ordemOk && <p role="alert" className={styles.erro}>Coloque as questões objetivas antes das escritas para imprimir a folha.</p>}
          {aviso && <p ref={avisoRef} tabIndex={-1} role="alert" className={styles.erro}>{aviso}</p>}
          <div className={styles.acoes}>
            <button className="secundario" type="button" onClick={() => adicionar('objetiva')}>Adicionar objetiva</button>
            <button className="secundario" type="button" onClick={() => adicionar('escrita')}>Adicionar escrita</button>
          </div>
        </section>
        {sugestoes.length > 0 && <p role="note" className={styles.nota}>{sugestoes.length} {sugestoes.length === 1 ? 'sugestão da IA' : 'sugestões da IA'} ainda não {sugestoes.length === 1 ? 'está' : 'estão'} na prova.</p>}
        <div className={styles.acoes}>
          <button disabled={pendente}>{pendente ? 'Salvando…' : 'Criar prova'}</button>
          <button className="secundario" type="button" onClick={() => window.print()} disabled={!questoes.some(q => q.enunciado.trim())}>Imprimir caderno de questões</button>
        </div>
        {r && !r.ok && <p ref={erroRef} tabIndex={-1} role="alert" className={styles.erro}>{r.mensagem}</p>}
      </form>
      <Sugestoes temas={lista} itens={sugestoes} mudar={mudarSugestao} recusar={uid => setSugestoes(s => s.filter(q => q.uid !== uid))}
        aprovar={uid => { const q = sugestoes.find(x => x.uid === uid); if (q) aprovar([q]); }}
        aprovarTodas={() => aprovar(sugestoes)} bloqueioTodas={sugestoes.some(q => q.conferirGabarito)} />
    </div>
    <Assistente temas={temas} erroTemas={erroTemas} campos={campos} questoes={questoes} pendentes={sugestoes} receber={novas => setSugestoes(s => [...s, ...novas])} />
    <Caderno titulo={campos.titulo} disciplina={campos.disciplina} data={campos.data} questoes={questoes} />
  </div>;
}
