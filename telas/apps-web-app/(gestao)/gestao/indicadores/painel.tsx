'use client';
import { Carregando, Erro, SemPermissao, Vazio } from '../../../../components/estado';
import { HabilidadeBncc } from '../../../../components/habilidade-bncc';

import { useEffect, useRef, useState } from 'react';
import { type AdaptadorIndicadores, type Perfil, type Resultado, type Linha, type LinhaPresenca, TEXTO_POUCOS_ALUNOS, TEXTO_CONTAGEM_OCULTA } from './adaptador';
import styles from './painel.module.css';
import { BaixarPlanilha } from '../../../../lib/planilha/botao';
import { carregarIndicadores } from './servidor';
import { CamposPeriodo } from './seletor-periodo';
import { periodoPadrao, PeriodoSchema, parametrosPeriodo, nomeCsvPeriodo, AVISO_FUNCAO, rotuloPeriodo } from './periodo';
const servidor: AdaptadorIndicadores = { carregar: carregarIndicadores };
const percentualPresenca = (l: LinhaPresenca) => l.poucosAlunos ? TEXTO_POUCOS_ALUNOS : l.percentual === null ? 'Sem percentual' : `${l.percentual.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const percentual = (l: Linha) => l.poucosAlunos ? TEXTO_POUCOS_ALUNOS : l.percentual === null ? 'Sem percentual' : `${l.percentual.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
export function Painel({ adaptador = servidor, memoria = false, perfilInicial = 'direcao' }: { adaptador?: AdaptadorIndicadores; memoria?: boolean; perfilInicial?: Perfil }) {
  const [periodo, setPeriodo] = useState(periodoPadrao);
  const valido = PeriodoSchema.safeParse(periodo).success;
  const [perfil, setPerfil] = useState<Perfil>(perfilInicial);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [habilidade, setHabilidade] = useState('todas');
  const [tentativa, setTentativa] = useState(0);
  const pedido = useRef(0);
  useEffect(() => {
    const atual = ++pedido.current;
    setResultado(null);
    if (!valido) { setResultado({ estado: 'erro' }); return; }
    adaptador.carregar(perfil, periodo).then(dados => { if (pedido.current === atual) setResultado(dados); }).catch(() => { if (pedido.current === atual) setResultado({ estado: 'erro' }); });
    return () => { pedido.current++; };
  }, [adaptador, perfil, tentativa, periodo, valido]);
  const linhas = resultado?.estado === 'pronto' ? resultado.linhas : [];
  const habilidades = [...new Set(linhas.map(l => l.habilidade))].sort();
  const presenca = resultado?.estado === 'pronto' ? resultado.presenca ?? [] : [];
  const visiveis = linhas.filter(l => habilidade === 'todas' || l.habilidade === habilidade);
  return <div className={styles.painel}>
<h1>Indicadores</h1>
    <p className="introducao">{perfil === 'direcao' ? 'Acompanhe as habilidades de cada turma da escola.' : 'Compare as habilidades entre escolas da rede.'}</p>
    {memoria && <p className="aviso">Demonstração com dados fictícios. A escolha de visão não altera permissões de acesso.</p>}
    <CamposPeriodo periodo={periodo} onChange={p => { setResultado(null); setPeriodo(p); }} />
    <div className={styles.filtros}>
      {memoria && <label>Visão da demonstração<select value={perfil} onChange={e => { setResultado(null); setPerfil(e.target.value as Perfil); setHabilidade('todas'); }}><option value="direcao">Direção · turmas da escola</option><option value="secretaria">Secretaria · escolas da rede</option></select></label>}
      <label>Habilidade BNCC<select value={habilidade} disabled={!linhas.length} onChange={e => setHabilidade(e.target.value)}><option value="todas">Todas as habilidades</option>{habilidades.map(h => <option key={h}>{h}</option>)}</select></label>
    </div>
    {habilidade !== 'todas' && <p className={styles.escolhida}><HabilidadeBncc codigo={habilidade} /></p>}
    {resultado?.estado === 'pronto' && (visiveis.length > 0 || presenca.length > 0) && <BaixarPlanilha url={`/gestao/indicadores/planilha?${new URLSearchParams({ perfil, habilidade, ...parametrosPeriodo(periodo) })}`} nome={nomeCsvPeriodo(periodo)} />}
    {!resultado && <Carregando>Carregando indicadores…</Carregando>}
    {resultado?.estado === 'funcao-ausente' && <p role="status">{AVISO_FUNCAO}</p>}
    {resultado?.estado === 'erro' && <Erro><h2>Não foi possível carregar</h2><p>Tente novamente em alguns instantes.</p><button onClick={() => setTentativa(t => t + 1)}>Tentar novamente</button></Erro>}
    {resultado?.estado === 'sem-permissao' && <SemPermissao><h2>Sem permissão para estes indicadores</h2><p>Peça à gestão da rede que confira seu vínculo de acesso.</p></SemPermissao>}
    {resultado?.estado === 'pronto' && (visiveis.length === 0 && presenca.length === 0 ? <Vazio><h2>Sem provas neste período</h2><p>Os indicadores aparecerão após a confirmação das notas de questões objetivas.</p></Vazio> : <>
      {visiveis.length === 0 ? <Vazio><h2>Sem provas neste período</h2><p>Os indicadores aparecerão após a confirmação das notas de questões objetivas.</p></Vazio> : <>
      <section className={styles.cartao} aria-labelledby="grafico-titulo"><p className={styles.nota}>{perfil === 'direcao' ? 'Escola · por turma' : 'Rede · por escola'}</p><h2 id="grafico-titulo">Acerto por habilidade</h2><p>{rotuloPeriodo(periodo)}</p><p>Escala de 0 a 100%. Cada barra corresponde a uma linha da tabela.</p>
        <ul aria-label="Barras do gráfico" className={styles.barras} data-grafico="bncc">{visiveis.map(l => <li key={`${l.id}-${l.habilidade}`} className={styles.linha}><div className={styles.rotulo}><strong>{l.nome}</strong><HabilidadeBncc codigo={l.habilidade} bloco /></div><div className={styles.trilho} aria-hidden="true" data-barra="true"><div className={styles.barra} style={{ width: `${l.percentual ?? 0}%` }} /></div><strong>{percentual(l)}</strong></li>)}</ul>
        <p className={styles.nota}>Percentual ponderado pelos pesos das questões objetivas. Inclui apenas notas confirmadas ou publicadas. Questões escritas ficam fora do cálculo.</p>
      </section>
      <section className={styles.cartao} aria-labelledby="tabela-titulo"><h2 id="tabela-titulo">Dados do gráfico</h2><div className={styles.tabela} tabIndex={0} role="region" aria-label="Tabela de indicadores, role para ver todas as colunas"><table><caption>Acerto por {perfil === 'direcao' ? 'turma' : 'escola'} e habilidade BNCC</caption><thead><tr><th scope="col">{perfil === 'direcao' ? 'Turma' : 'Escola'}</th><th scope="col">Habilidade</th><th scope="col">Alunos avaliados</th><th scope="col">Acerto</th></tr></thead><tbody>{visiveis.map(l => <tr key={`${l.id}-${l.habilidade}`}><th scope="row">{l.nome}</th><td><HabilidadeBncc codigo={l.habilidade} /></td><td>{l.alunos ?? TEXTO_CONTAGEM_OCULTA}</td><td>{percentual(l)}</td></tr>)}</tbody></table></div><p className={styles.nota}>A quantidade de alunos é por habilidade. Não some as linhas para obter o total da escola.</p></section></>}
      {presenca.length > 0 && <section className={styles.cartao} aria-labelledby="presenca-titulo"><h2 id="presenca-titulo">Presença</h2><p>{rotuloPeriodo(periodo)}</p><div className={styles.tabela} tabIndex={0} role="region" aria-label="Tabela de presença, role para ver todas as colunas"><table><caption>Presença por {perfil === 'direcao' ? 'turma' : 'escola'}</caption><thead><tr><th scope="col">{perfil === 'direcao' ? 'Turma' : 'Escola'}</th><th scope="col">Alunos</th><th scope="col">Registros de chamada</th><th scope="col">Presença</th></tr></thead><tbody>{presenca.map(l => <tr key={l.id}><th scope="row">{l.nome}</th><td>{l.alunos ?? TEXTO_CONTAGEM_OCULTA}</td><td>{l.registros ?? TEXTO_CONTAGEM_OCULTA}</td><td>{percentualPresenca(l)}</td></tr>)}</tbody></table></div><p className={styles.nota}>Conta só aulas com chamada registrada. Aula sem chamada não entra no cálculo.</p></section>}
    </>)}
  </div>;
}
