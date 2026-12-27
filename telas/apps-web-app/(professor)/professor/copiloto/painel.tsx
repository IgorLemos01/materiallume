'use client';
import { useFocoErro } from '../../../../components/envio-formulario';
import { HabilidadeBncc } from '../../../../components/habilidade-bncc';
import { useCallback, useEffect, useState, useTransition } from 'react';
import type { Plano } from '../../../../../../packages/ia/src/guardrails/copiloto-tipos';
import { sugerir, editar, aprovar as aprovarCiclo, descartar, reabrir, valeParaAula, type PlanoSugerido } from '../../../../../../packages/ia/src/guardrails/copiloto-ciclo';
import { gerar, resumir, aprovar, meusPlanos, arquivar, temasDoCronograma } from './acoes';
import { CODIGO_BNCC, LIMITE_TEMAS, dataDaEscola, type PlanoSalvo, type TemaCronograma } from './dominio';
const dia = (iso: string) => iso.split('-').reverse().join('/');
type Cronograma = { estado: 'inicial' } | { estado: 'carregando' } | { estado: 'erro'; mensagem: string } | { estado: 'ok'; temas: TemaCronograma[] };
const texto = { spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off', autoComplete: 'off' } as const;
type Lista = { estado: 'carregando' } | { estado: 'erro'; mensagem: string } | { estado: 'ok'; planos: PlanoSalvo[] };
export function Painel({ turmaId, habilitado }: { turmaId: string; habilitado: boolean }) {
  const [pendente, iniciar] = useTransition();
  const [mensagem, mostrar] = useState('');
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const [carregandoCronograma, setCarregandoCronograma] = useState(false);
  const [erroCronograma, setErroCronograma] = useState('');
  const [resumo, setResumo] = useState('');
  const [plano, setPlano] = useState<Plano | null>(null);
  const [ciclo, setCiclo] = useState<PlanoSugerido | null>(null);
  const [versao, setVersao] = useState(0);
  const [lista, setLista] = useState<Lista>({ estado: 'carregando' });
  const [confirmar, setConfirmar] = useState('');
  const [materia, setMateria] = useState('');
  const [conteudo, setConteudo] = useState('');
  const [codigos, setCodigos] = useState('');
  const [cronograma, setCronograma] = useState<Cronograma>({ estado: 'inicial' });
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const buscarTemas = async () => {
    setCarregandoCronograma(true); setErroCronograma('');
    try {
      const r = await temasDoCronograma(turmaId, materia);
      if (r.ok) {
        setCronograma({ estado: 'ok', temas: r.temas });
        setEscolhidos(antes => antes.filter(id => r.temas.some(t => t.id === id)));
      } else setErroCronograma(r.mensagem);
    } catch { setErroCronograma('Não foi possível carregar o cronograma. Tente novamente.'); }
    finally { setCarregandoCronograma(false); }
  };
  // Marcar ou desmarcar preenche conteúdo e códigos; o professor edita depois.
  const alternar = (temas: TemaCronograma[], id: string) => {
    const novo = escolhidos.includes(id) ? escolhidos.filter(x => x !== id) : [...escolhidos, id];
    const itens = temas.filter(t => novo.includes(t.id));
    setEscolhidos(novo);
    setConteudo(itens.map(t => t.tema).join('; ').slice(0, 2000));
    setCodigos([...new Set(itens.flatMap(t => t.habilidade ? [t.habilidade] : []))].join(', '));
  };
  const listaCodigos = codigos.split(/[\s,;]+/).filter(Boolean).map(c => c.toUpperCase());
  const avisar = (m: string) => { mostrar(m); setErro(''); };
  const falhar = (m: string) => { setTentativa(n => n + 1); setErro(m); mostrar(''); };
  const carregar = useCallback(async () => {
    setLista({ estado: 'carregando' });
    try {
      const r = await meusPlanos(turmaId);
      setLista(r.ok ? { estado: 'ok', planos: r.planos } : { estado: 'erro', mensagem: r.mensagem });
    } catch { setLista({ estado: 'erro', mensagem: 'Não foi possível carregar seus planos.' }); }
  }, [turmaId]);
  useEffect(() => { void carregar(); }, [carregar]);
  const erroRef = useFocoErro(!pendente && erro, tentativa);
  const erroCronogramaRef = useFocoErro(!carregandoCronograma && erroCronograma, carregandoCronograma);
  const agora = () => new Date().toISOString();
  const planoId = ciclo?.id ?? '';
  const aprovado = ciclo?.estado === 'aprovado';
  const travado = ciclo?.estado !== 'sugerido';
  const titulo = !plano ? '' : ciclo?.estado === 'descartado' ? 'Plano descartado' : aprovado ? `Plano salvo · versão ${versao}` : versao ? `Editando · aprovar cria a versão ${versao + 1}` : 'Rascunho · revise antes de aprovar';
  return <section aria-label="Planejamento" aria-busy={pendente}>
    <style>{`.copiloto-form{display:grid;gap:16px;margin:24px 0}.copiloto-form label{display:grid;gap:6px;margin:0}.copiloto-form input:not([type=checkbox]),.copiloto-form textarea{width:100%}.copiloto-acoes{display:flex;flex-wrap:wrap;gap:12px}section[aria-label="Planejamento"]{overflow-wrap:anywhere}select,section[aria-label="Planejamento"] button{max-width:100%}.copiloto-lista{list-style:none;padding:0;display:grid;gap:16px}.copiloto-tema{display:flex;gap:12px;align-items:flex-start;min-height:44px}.copiloto-cronograma{min-width:0}`}</style>
    <button disabled={pendente || !habilitado} onClick={() => iniciar(async () => { try { const r = await resumir(turmaId); if (!r.ok) falhar(r.mensagem); else if ('resumo' in r.valor) { setResumo([r.valor.resumo.resumo, ...r.valor.resumo.metodologias].join('\n')); avisar(''); } } catch { falhar('Não foi possível consultar o resumo. Tente novamente.'); } })}>Pedir resumo da turma</button>
    {resumo && <div><h2>Resumo sugerido · rascunho</h2><p style={{ whiteSpace: 'pre-wrap' }}>{resumo}</p></div>}
    <form method="post" className="copiloto-form" onSubmit={e => { e.preventDefault(); const ruim = listaCodigos.find(c => !CODIGO_BNCC.test(c)); if (ruim) return falhar(`Código BNCC inválido: ${ruim}.`); iniciar(async () => { try { const r = await gerar({ turmaId, materia, conteudo, codigos: listaCodigos, temaIds: escolhidos }); if (!r.ok) falhar(r.mensagem); else if ('plano' in r.valor) { setPlano(r.valor.plano); setCiclo(sugerir(crypto.randomUUID(), r.valor.plano, agora())); setVersao(0); avisar('Rascunho pronto para revisão.'); } } catch { falhar('Não foi possível gerar o plano. Tente novamente.'); } }); }}>
      <h2>Plano de aula</h2><p>Não inclua nomes ou dados individuais de alunos.</p>
      <label>Componente curricular<input name="materia" disabled={pendente || carregandoCronograma} required maxLength={100} value={materia} onChange={e => { setMateria(e.target.value); setErroCronograma(''); setCronograma({ estado: 'inicial' }); setEscolhidos([]); }} {...texto} /></label>
      <div className="copiloto-acoes"><button type="button" disabled={pendente || carregandoCronograma || !materia.trim()} onClick={() => void buscarTemas()}>Ver cronograma da turma</button></div>
      <fieldset className="copiloto-cronograma" aria-describedby="cronograma-ajuda"><legend>Temas do cronograma</legend>
        {carregandoCronograma && <p role="status">Carregando cronograma…</p>}
        {erroCronograma && <p ref={erroCronogramaRef} tabIndex={-1} role="alert">{erroCronograma}</p>}
        <p id="cronograma-ajuda">Escolha até {LIMITE_TEMAS} temas. Os da semana vêm primeiro.</p>
        {cronograma.estado === 'inicial' ? <p>Informe o componente e veja o cronograma, ou digite o conteúdo abaixo.</p>
          : cronograma.estado === 'carregando' ? <p>Carregando cronograma…</p>
          : cronograma.estado === 'erro' ? <p role="alert">{cronograma.mensagem}</p>
          : !cronograma.temas.length ? <p>Nenhum tema cadastrado para este componente. <a href="/professor/conteudo">Cadastrar cronograma</a></p>
          : <ul className="copiloto-lista">{cronograma.temas.map(t => <li key={t.id}><div className="copiloto-tema"><input id={`tema-${t.id}`} type="checkbox" checked={escolhidos.includes(t.id)} disabled={pendente || carregandoCronograma || (!escolhidos.includes(t.id) && escolhidos.length >= LIMITE_TEMAS)} onChange={() => alternar(cronograma.temas, t.id)} /><div><label htmlFor={`tema-${t.id}`} style={{ fontWeight: 400, marginBottom: 0 }}><strong>{t.tema}</strong><br />{dia(t.inicio)} a {dia(t.fim)} · {t.situacao === 'dado' ? 'Dado' : 'Previsto'}{t.naSemana ? ' · Esta semana' : ''}{t.habilidade ? ' · ' : ''}</label>{t.habilidade && <HabilidadeBncc codigo={t.habilidade} />}</div></div></li>)}</ul>}
      </fieldset>
      <label>Conteúdo programático<textarea name="conteudo" required maxLength={2000} value={conteudo} onChange={e => setConteudo(e.target.value)} {...texto} /></label>
      <label>Códigos BNCC (opcional)<input name="codigos" placeholder="EF06MA07, EF06MA08" value={codigos} onChange={e => setCodigos(e.target.value)} {...texto} /></label>
      {listaCodigos.filter(c => CODIGO_BNCC.test(c)).length > 0 && <div>{listaCodigos.filter(c => CODIGO_BNCC.test(c)).map(c => <HabilidadeBncc key={c} codigo={c} bloco />)}</div>}
      <button disabled={pendente || (!habilitado && !listaCodigos.length)}>Gerar rascunho</button>
    </form>
    <p role="status">{pendente ? 'Consultando…' : mensagem}</p>
    <p ref={erroRef} tabIndex={-1} role="alert">{pendente ? '' : erro}</p>
    {plano && <div className="copiloto-form"><h2>{titulo}</h2><p>Aprovar salva o plano em Meus planos. Editar depois cria nova versão.</p>
      <label>Título<input value={plano.titulo} disabled={pendente || travado} onChange={e => setPlano({ ...plano, titulo: e.target.value })} {...texto} /></label>
      <label>Objetivo<textarea value={plano.objetivo} disabled={pendente || travado} onChange={e => setPlano({ ...plano, objetivo: e.target.value })} {...texto} /></label>
      {plano.etapas.map((etapa, i) => <fieldset key={i} disabled={pendente || travado}><legend>Etapa {i + 1} · {etapa.minutos} minutos</legend><label>Título da etapa<input value={etapa.titulo} onChange={e => setPlano({ ...plano, etapas: plano.etapas.map((x, n) => n === i ? { ...x, titulo: e.target.value } : x) })} {...texto} /></label><label>Descrição<textarea value={etapa.descricao} onChange={e => setPlano({ ...plano, etapas: plano.etapas.map((x, n) => n === i ? { ...x, descricao: e.target.value } : x) })} {...texto} /></label></fieldset>)}
      <p>{ciclo && valeParaAula(ciclo) ? 'Vale para a aula e para o arquivo offline.' : 'Ainda não vale para a aula nem para o arquivo offline.'}</p>
      {ciclo && <section aria-label="Versões do plano"><h3>Versões desta edição</h3><ul className="copiloto-lista">{ciclo.versoes.map(v => <li key={v.versao}>Versão {v.versao} · {dataDaEscola(v.em)}{ciclo.aprovada === v.versao ? ' · Aprovada' : ''}</li>)}</ul></section>}
      <div className="copiloto-acoes">{ciclo?.estado === 'aprovado'
        ? <><button disabled={pendente} onClick={() => { setCiclo(reabrir(ciclo)); avisar('Edite e aprove de novo para criar outra versão.'); }}>Editar plano</button><button disabled={pendente} onClick={() => { setPlano(null); setCiclo(null); avisar('Plano fechado. Ele continua em Meus planos.'); }}>Fechar plano</button></>
        : ciclo?.estado === 'descartado'
        ? <><button disabled={pendente} onClick={() => { setCiclo(reabrir(ciclo)); avisar('Plano reaberto. Revise antes de aprovar.'); }}>Reabrir plano</button><button disabled={pendente} onClick={() => { setPlano(null); setCiclo(null); avisar(''); }}>Fechar plano</button></>
        : <><button disabled={pendente} onClick={() => iniciar(async () => { try { const pronto = aprovarCiclo(editar(ciclo!, plano, agora())); const r = await aprovar(turmaId, planoId, plano); if (r.ok) { setCiclo(pronto); setVersao(r.versao); avisar(r.novo ? `Plano salvo em Meus planos. Versão ${r.versao}.` : 'Este plano já estava salvo.'); await carregar(); } else falhar(r.mensagem); } catch { falhar('Não foi possível salvar o plano. Tente novamente.'); } })}>Aprovar plano</button><button disabled={pendente} onClick={() => { setCiclo(descartar(ciclo!)); avisar(versao ? 'Edição descartada. A versão salva continua em Meus planos.' : 'Plano descartado. Reabra para voltar a editar.'); }}>{versao ? 'Descartar edição' : 'Descartar plano'}</button></>}</div>
    </div>}
    <h2>Meus planos</h2>
    {lista.estado === 'carregando' ? <p>Carregando planos…</p>
      : lista.estado === 'erro' ? <div role="alert"><p>{lista.mensagem}</p><button onClick={() => void carregar()}>Tentar de novo</button></div>
      : !lista.planos.length ? <p>Nenhum plano salvo nesta turma.</p>
      : <ul className="copiloto-lista">{lista.planos.map(p => <li key={p.plano_id}>
        <h3>{p.titulo}</h3><a style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44 }} href={`/api/professor/plano-offline?planoId=${p.plano_id}&versao=${p.versao}`} download>Baixar para usar sem internet</a><p>Aprovado em {dataDaEscola(p.aprovado_em)} · versão {p.versao}</p>
        {confirmar === p.plano_id
          ? <div className="copiloto-acoes" role="group" aria-label={`Confirmar arquivamento de ${p.titulo}`}><p>Arquivar este plano? Ele sai da lista.</p>
            <button disabled={pendente} onClick={() => iniciar(async () => { try { const r = await arquivar(p.plano_id); if (r.ok) { setConfirmar(''); if (p.plano_id === planoId) { setPlano(null); setCiclo(null); } avisar('Plano arquivado.'); await carregar(); } else falhar(r.mensagem); } catch { falhar('Não foi possível arquivar o plano. Tente novamente.'); } })}>Confirmar arquivamento</button>
            <button disabled={pendente} onClick={() => setConfirmar('')}>Cancelar</button></div>
          : <div className="copiloto-acoes"><button disabled={pendente} aria-label={`Abrir ${p.titulo}`} onClick={() => { setPlano(p.conteudo); setCiclo(aprovarCiclo(sugerir(p.plano_id, p.conteudo, p.aprovado_em))); setVersao(p.versao); avisar(`Plano aberto. Versão ${p.versao}.`); }}>Abrir</button>
            <button className="secundario" disabled={pendente} aria-label={`Arquivar ${p.titulo}`} onClick={() => setConfirmar(p.plano_id)}>Arquivar</button></div>}
      </li>)}</ul>}
  </section>;
}
