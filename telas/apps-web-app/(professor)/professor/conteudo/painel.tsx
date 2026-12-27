'use client';
import { useFocoErro } from '../../../../components/envio-formulario';
import { HabilidadeBncc } from '../../../../components/habilidade-bncc';
import { startTransition, useMemo, useRef, useState } from 'react';
import { listar, salvar, marcarDado } from './acoes';
import { dataVisivel, lerCronogramaDoTexto, lerPlanilha, LIMITE_ARQUIVO_BYTES, LIMITE_MATERIAL, montarItem, SEM_CORRETOR, type ItemConteudo } from './dominio';
import styles from './conteudo.module.css';
const vazio = { tema: '', habilidade: '', inicio: '', fim: '', material: '' };
export function Painel({ turmas }: { turmas: { id: string; nome: string }[] }) {
  const [turmaId, setTurma] = useState('');
  const [disciplina, setDisciplina] = useState('');
  const [campos, setCampos] = useState(vazio);
  const [situacao, setSituacao] = useState<'previsto' | 'dado'>('previsto');
  const [planilha, setPlanilha] = useState('');
  const [itens, setItens] = useState<ItemConteudo[]>([]);
  const [carregado, setCarregado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [erroLista, setErroLista] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const erroRef = useFocoErro(!ocupado && erro, tentativa);
  const listaErroRef = useFocoErro(!ocupado && erroLista, ocupado);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const ids = useRef<string[]>([]);
  const idManual = useRef<string | null>(null);
  const escopo = { turmaId, disciplina: disciplina.trim() };
  const linhas = useMemo(() => lerPlanilha(planilha), [planilha]);
  function mudarEscopo() { setSituacao('previsto'); setCarregado(false); setItens([]); setErroLista(''); setErro(''); setAviso(''); }
  async function carregar() {
    setErroLista(''); setErro('');
    const r = await listar(escopo);
    if (r.ok) { setItens(r.itens); setCarregado(true); setErro(''); }
    else { setErroLista(r.mensagem); setErro(''); setCarregado(false); }
  }
  async function executar(acao: () => Promise<void>) {
    setTentativa(n => n + 1);
    setOcupado(true); setErro(''); setAviso('');
    try { await acao(); }
    catch { setErro('Não foi possível concluir. Seus dados continuam no formulário. Tente novamente.'); }
    finally { setOcupado(false); }
  }
  async function importarArquivo(arquivo: File) {
    if (arquivo.size > LIMITE_ARQUIVO_BYTES) { setErro('O arquivo passa de 10 MB.'); return; }
    let resposta: Response;
    try {
      resposta = await fetch('/api/professor/conteudo/extrair', {
        method: 'POST',
        headers: { 'Content-Type': arquivo.type || 'application/octet-stream' },
        body: arquivo,
      });
    } catch { setErro('O serviço de leitura está fora do ar. Cole o conteúdo no campo de material.'); return; }
    const corpo = await resposta.json().catch(() => null) as { texto?: unknown; erro?: unknown } | null;
    if (!resposta.ok) {
      setErro(typeof corpo?.erro === 'string' ? corpo.erro : 'Não foi possível ler o arquivo. Tente novamente.');
      return;
    }
    const texto = typeof corpo?.texto === 'string' ? corpo.texto : '';
    if (!texto.trim()) { setErro('Não há texto para ler neste arquivo. Cole o conteúdo no campo de material.'); return; }
    const cronograma = lerCronogramaDoTexto(texto);
    if (cronograma) {
      setPlanilha(cronograma);
      setAviso('Cronograma encontrado. Confira as linhas na prévia antes de salvar.');
      requestAnimationFrame(() => document.getElementById('linhas-planilha')?.focus());
      return;
    }
    setCampos(atual => ({ ...atual, material: texto.slice(0, LIMITE_MATERIAL) }));
    setAviso(texto.length > LIMITE_MATERIAL
      ? 'Texto extraído. Copiamos os primeiros 20.000 caracteres; confira antes de salvar.'
      : 'Texto extraído. Confira antes de salvar.');
    requestAnimationFrame(() => document.getElementById('material')?.focus());
  }
  async function cadastrar() {
    idManual.current ??= crypto.randomUUID();
    const item = montarItem({ ...campos, ...escopo, id: idManual.current });
    if (!item.success) { setErro('Confira tema, habilidade e período. Use DD/MM/AAAA e material de até 20.000 caracteres.'); return; }
    const r = await salvar([{ ...item.data, situacao }]);
    if (!r.ok) { setErro(r.mensagem); return; }
    setAviso(`Conteúdo salvo: ${campos.tema} · ${turmas.find(t => t.id === turmaId)?.nome}.`); setCampos(vazio); setSituacao('previsto'); idManual.current = null;
    await carregar();
  }
  async function importar() {
    if (!linhas.length || linhas.length > 200 || linhas.some(l => l.erro)) { setErro('Corrija as linhas da prévia. Importe até 200 linhas por vez.'); return; }
    const lote: ItemConteudo[] = [];
    for (const [index, l] of linhas.entries()) {
      ids.current[index] ??= crypto.randomUUID();
      const p = montarItem({ ...l, ...escopo, id: ids.current[index]!, material: '' });
      if (!p.success) { setErro(`Linha ${l.linha}: confira os campos.`); return; }
      lote.push(p.data);
    }
    const r = await salvar(lote);
    if (!r.ok) { setErro(r.mensagem); return; }
    setAviso(`${lote.length} itens salvos para ${turmas.find(t => t.id === turmaId)?.nome}. Cole o material de cada tema pelo formulário.`);
    setPlanilha(''); ids.current = []; await carregar();
  }
  function editar(item: ItemConteudo) {
    idManual.current = item.id; setSituacao(item.situacao);
    setCampos({ tema: item.tema, habilidade: item.habilidade ?? '', inicio: dataVisivel(item.inicio), fim: dataVisivel(item.fim), material: item.material });
    setAviso('Conteúdo aberto no formulário. Revise e salve.');
    document.getElementById('tema')?.focus();
  }
  return <div className={styles.painel} aria-busy={ocupado}>
    <form method="post" onSubmit={e => { e.preventDefault(); startTransition(() => executar(carregar)); }}>
      <fieldset disabled={ocupado}><legend>Turma e disciplina</legend><div className={styles.grade}>
        <div><label htmlFor="conteudo-turma">Turma</label><select id="conteudo-turma" required value={turmaId} onChange={e => { setTurma(e.target.value); mudarEscopo(); idManual.current = null; }}><option value="">Escolha a turma</option>{turmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></div>
        <label>Disciplina<input required value={disciplina} onChange={e => { setDisciplina(e.target.value); mudarEscopo(); idManual.current = null; }} /></label>
      </div><button type="submit">Carregar cronograma</button></fieldset>
    </form>
    {erroLista && <p ref={listaErroRef} tabIndex={-1} role="alert">{erroLista}</p>}
    <p role="status">{ocupado ? 'Aguarde…' : aviso}</p>
    {erro && <p ref={erroRef} tabIndex={-1} role="alert">{erro}</p>}
    <section aria-labelledby="novo"><h2 id="novo">Cadastrar conteúdo</h2>
      <form method="post" onSubmit={e => { e.preventDefault(); startTransition(() => executar(cadastrar)); }}>
        <fieldset disabled={ocupado || !turmaId || !disciplina.trim()}>
          <div className={styles.arquivo}>
            <label htmlFor="conteudo-arquivo">Ler de PDF ou Word (até 10 MB)</label>
            <input id="conteudo-arquivo" ref={arquivoRef} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" aria-describedby="arquivo-ajuda" onChange={e => {
              const arquivo = e.target.files?.[0];
              if (arquivo) startTransition(() => executar(() => importarArquivo(arquivo)));
            }} />
            {erro && arquivoRef.current?.files?.[0] && <button type="button" disabled={ocupado} onClick={() => {
              const arquivo = arquivoRef.current?.files?.[0];
              if (arquivo) startTransition(() => executar(() => importarArquivo(arquivo)));
            }}>Tentar ler arquivo novamente</button>}
            <p id="arquivo-ajuda">O arquivo não é guardado. O texto vai para o material ou, se for uma tabela, para a prévia do cronograma.</p>
          </div>
          <label>Tema<input id="tema" required {...SEM_CORRETOR} value={campos.tema} onChange={e => setCampos({ ...campos, tema: e.target.value })} /></label>
          <label>Habilidade BNCC (opcional)<input {...SEM_CORRETOR} placeholder="EF06MA01" value={campos.habilidade} onChange={e => setCampos({ ...campos, habilidade: e.target.value })} /></label>
          {campos.habilidade.trim() && <HabilidadeBncc codigo={campos.habilidade} bloco />}
          <div className={styles.grade}>{(['inicio', 'fim'] as const).map(c => <label key={c}>{c === 'inicio' ? 'Início' : 'Fim'} (DD/MM/AAAA)<input required inputMode="numeric" placeholder="DD/MM/AAAA" {...SEM_CORRETOR} value={campos[c]} onChange={e => setCampos({ ...campos, [c]: e.target.value })} /></label>)}</div>
          <label>Material do professor<textarea id="material" {...SEM_CORRETOR} rows={7} maxLength={LIMITE_MATERIAL} aria-describedby="material-ajuda" value={campos.material} onChange={e => setCampos({ ...campos, material: e.target.value })} /></label>
          <p id="material-ajuda">Até 20.000 caracteres. Retire nomes e dados de alunos.</p>
          <button type="submit">Salvar conteúdo</button>
          {idManual.current && <button type="button" onClick={() => { idManual.current = null; setCampos(vazio); setSituacao('previsto'); }}>Novo conteúdo</button>}
        </fieldset>
      </form>
    </section>
    <section aria-labelledby="importar"><h2 id="importar">Colar da planilha</h2><p id="planilha-ajuda">Copie quatro colunas, sem cabeçalho: tema, habilidade (pode ficar vazia), início e fim. Use DD/MM/AAAA. Até 200 linhas.</p>
      <form method="post" onSubmit={e => { e.preventDefault(); startTransition(() => executar(importar)); }}>
        <fieldset disabled={ocupado || !turmaId || !disciplina.trim()}>
          <label>Linhas da planilha<textarea id="linhas-planilha" {...SEM_CORRETOR} rows={5} maxLength={100000} aria-describedby="planilha-ajuda" value={planilha} onChange={e => setPlanilha(e.target.value)} /></label>
          {!!linhas.length && <div><h3>Prévia · {linhas.length} linhas</h3>{linhas.length > 200 && <p role="alert">Divida a planilha em lotes de até 200 linhas.</p>}<ol>{linhas.slice(0, 200).map(l => <li key={l.linha}><strong>Linha {l.linha}: {l.tema || 'Sem tema'}</strong><p>{l.habilidade ? <HabilidadeBncc codigo={l.habilidade} /> : 'Sem habilidade'} · {l.inicio} a {l.fim}</p>{l.erro && <p role="alert">{l.erro}</p>}</li>)}</ol></div>}
          <button type="submit" disabled={!linhas.length || linhas.length > 200 || linhas.some(l => !!l.erro)}>Salvar linhas da prévia</button>
        </fieldset>
      </form>
    </section>
    <section aria-labelledby="cronograma"><h2 id="cronograma">Cronograma</h2>
      {!carregado ? <p>Carregue a turma e a disciplina para consultar o cronograma.</p> : !itens.length ? <p>Nenhum conteúdo cadastrado nesta disciplina.</p> : <ul>{[...itens].sort((a,b) => a.inicio.localeCompare(b.inicio)).map(item => <li key={item.id}>
        <h3>{item.tema}</h3><p>{dataVisivel(item.inicio)} a {dataVisivel(item.fim)} · {item.habilidade ? <HabilidadeBncc codigo={item.habilidade} /> : 'Sem habilidade'} · {item.situacao === 'dado' ? 'Dado' : 'Previsto'}</p>
        {item.material && <details><summary>Ver material de {item.tema}</summary><pre>{item.material}</pre></details>}
        <button type="button" disabled={ocupado} onClick={() => editar(item)}>Editar {item.tema}</button>{' '}
        {item.situacao !== 'dado' && <button type="button" disabled={ocupado} onClick={() => startTransition(() => executar(async () => { const r = await marcarDado({ ...escopo, id: item.id }); if (r.ok) { setAviso(`Conteúdo marcado como dado: ${item.tema} · ${turmas.find(t => t.id === turmaId)?.nome}.`); await carregar(); } else setErro(r.mensagem); }))}>Marcar {item.tema} como dado</button>}
      </li>)}</ul>}
    </section>
  </div>;
}
