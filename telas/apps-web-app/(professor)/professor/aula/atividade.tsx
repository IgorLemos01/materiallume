'use client';
import { useFocoErro } from '../../../../components/envio-formulario';
import { useEffect, useState } from 'react';
import type { EntradaQuestao, QuestaoPublicada } from '../../../../../../packages/server/src/sala/atividade';
import { comandarAtividade, indicadorDoQuiz, questoesParaAtividade } from './acoes';
import { sortearGrupos, type IndicadorQuiz, type ModoQuiz } from '../../../../../../packages/server/src/sala/quiz';
import type { AulaVista } from './dominio';
import css from './aula.module.css';

type Editor = { enunciado:string; alternativas:string[]; correta:number; origem?:string };
const alunosN = (n:number) => `${n} ${n===1?'aluno':'alunos'}`;
const vazia = ():Editor => ({enunciado:'', alternativas:['',''], correta:0});
export function AtividadeDaTurma({aula}:{aula:AulaVista}) {
  const [atividade,setAtividade]=useState(aula.atividade);
  const [chave,setChave]=useState('');
  const [questoes,setQuestoes]=useState<Editor[]>([vazia()]);
  const [fontes,setFontes]=useState<QuestaoPublicada[]>([]);
  const [fonte,setFonte]=useState('');
  const [erroFonte,setErroFonte]=useState('');
  const [ocupado,setOcupado]=useState(false);
  const [erro,setErro]=useState('');
  const [carregando,setCarregando]=useState(false);
  const [modo,setModo]=useState<ModoQuiz>('individual');
  const [nGrupos,setNGrupos]=useState(2);
  const [atribuicao,setAtribuicao]=useState<Record<string,number>>({});
  const [indicador,setIndicador]=useState<IndicadorQuiz|null>(null);
  const mesasDaAula=aula.aparelhos.filter(a=>a.alunos>0);
  const rotuloMesa=(a:{mesa:number|null;id:string})=>a.mesa!==null?`Mesa ${a.mesa}`:a.id;
  const [buscou,setBuscou]=useState(false);
  useEffect(()=>{setChave(crypto.randomUUID());},[atividade?.id]);
  // Resultado do quiz: atualiza enquanto há atividade (a lousa mostra o placar do torneio).
  useEffect(()=>{
    if(!atividade)return;
    let vivo=true;
    const ler=()=>indicadorDoQuiz(aula.aulaId).then(r=>{if(vivo)setIndicador(r.indicador);}).catch(()=>undefined);
    void ler();const t=setInterval(()=>void ler(),5000);
    return ()=>{vivo=false;clearInterval(t);};
  },[atividade?.id,atividade?.encerrada,aula.aulaId]);
  useEffect(()=>{if(aula.atividade !== undefined) setAtividade(aula.atividade);},[aula.atividade]);
  const erroRef = useFocoErro(!ocupado && erro, ocupado);
  const erroFonteRef = useFocoErro(!carregando && erroFonte, carregando);
  function mudar(i:number, valor:Partial<Editor>) {setQuestoes(q=>q.map((x,j)=>j===i?{...x,...valor}:x));}
  async function carregarFontes() {
    setCarregando(true);setBuscou(true);setErroFonte('');
    try {const r=await questoesParaAtividade(aula.aulaId);setFontes(r.questoes);setErroFonte(r.erro ?? '');}
    catch {setErroFonte('Não foi possível carregar. Tente de novo.');}
    finally {setCarregando(false);}
  }
  async function executar(acao:'lancar'|'encerrar') {
    if(ocupado)return;setOcupado(true);setErro('');
    const envio:EntradaQuestao[]=questoes.map(q=>q.origem?{origem:q.origem}:{enunciado:q.enunciado,alternativas:q.alternativas,correta:q.correta});
    const grupos=Array.from({length:nGrupos},(_,k)=>({nome:`Grupo ${k+1}`,aparelhos:mesasDaAula.filter(a=>atribuicao[a.id]===k+1).map(a=>a.id)})).filter(g=>g.aparelhos.length>0);
    if(acao==='lancar'&&modo==='grupo'&&grupos.length<2){setErro('Monte pelo menos 2 grupos, cada um com uma mesa.');setOcupado(false);return;}
    try {
      const r=await comandarAtividade(acao==='lancar'?{aulaId:aula.aulaId,id:chave,questoes:envio,modo,...(modo==='grupo'?{grupos}:{})}:{aulaId:aula.aulaId,id:atividade?.id},acao);
      if(r.erro)setErro(r.erro);
      else if(r.atividade !== undefined) {setAtividade(r.atividade);setIndicador(r.indicador ?? null);if(acao==='lancar'){setQuestoes([vazia()]);setAtribuicao({});}}
    } catch {setErro('Não foi possível salvar. Suas questões continuam aqui. Tente de novo.');}
    finally {setOcupado(false);}
  }
  return <section className={css.cartao} aria-labelledby="atividade-titulo">
    <h2 id="atividade-titulo">Atividade rápida</h2>
    <p>Cada aluno responde por si e o resultado entra no indicador. No modo em grupo, a mesa do grupo responde por todos. Não vira nota.</p>
    <p>As mesas recebem a atividade em até 10 segundos.</p>
    {aula.atividadeIndisponivel && <p role="status">Não foi possível atualizar a atividade agora.</p>}
    {atividade && <article>
      <h3>{atividade.encerrada?'Atividade encerrada':'Atividade em andamento'}</h3>
      {(()=>{const n=indicador?indicador.individual.alunos+indicador.grupo.alunos:0;return <p role="status" data-testid="alunos-responderam">{n} {n===1?'aluno respondeu':'alunos responderam'}.</p>;})()}
      {indicador && <div data-testid="indicador-quiz">
        <p>Individual: {indicador.individual.alunos} {indicador.individual.alunos===1?'aluno':'alunos'}{indicador.individual.acertos!==null&&`, ${indicador.individual.acertos} ${indicador.individual.acertos===1?'acerto':'acertos'}`}.</p>
        <p>Em grupo: {indicador.grupo.alunos} {indicador.grupo.alunos===1?'aluno':'alunos'}{indicador.grupo.acertos!==null&&`, ${indicador.grupo.acertos} ${indicador.grupo.acertos===1?'acerto':'acertos'}`}.</p>
        <p>Só entram alunos com consentimento vigente.</p>
        {indicador.placar && <table data-testid="placar-torneio"><caption>Placar do torneio</caption>
          <thead><tr><th scope="col">Grupo</th><th scope="col">Mesa que responde</th><th scope="col">Respondeu</th><th scope="col">Acertos</th></tr></thead>
          <tbody>{[...indicador.placar].sort((a,b)=>(b.acertos??0)-(a.acertos??0)||a.grupo-b.grupo).map(g=><tr key={g.grupo}><th scope="row">{g.nome}</th><td>{g.aparelho}</td><td>{g.respondeu}</td><td>{g.acertos??'após encerrar'}</td></tr>)}</tbody></table>}
      </div>}
      {atividade.encerrada ? <ol>{atividade.questoes.map((q,i)=><li key={i} style={{overflowWrap:'anywhere'}}>
        <p>{q.enunciado}</p><p>Resposta certa: {String.fromCharCode(65+q.correta)}.</p>
        <ul>{q.alternativas.map((a,j)=><li key={j}>{String.fromCharCode(65+j)}: {a} — {alunosN(indicador?.distribuicao?.[i]?.[j] ?? 0)}</li>)}</ul>
      </li>)}</ol> : <button className="secundario" disabled={ocupado} onClick={()=>void executar('encerrar')}>Encerrar atividade</button>}
    </article>}
    {(!atividade || atividade.encerrada) && <details className={css.montar}><summary>{atividade?'Nova atividade':'Criar atividade'}</summary><form method="post" onSubmit={e=>{e.preventDefault();void executar('lancar');}}>
      <p>De 1 a 5 questões. Cada questão tem de 2 a 5 alternativas.</p>
      <fieldset className={css.plano} disabled={ocupado}><legend>Como a turma responde</legend>
        <label style={{display:'flex',gap:8,minHeight:44,alignItems:'center'}}><input type="radio" name="modo-quiz" checked={modo==='individual'} onChange={()=>setModo('individual')}/>Cada aluno responde por si</label>
        <label style={{display:'flex',gap:8,minHeight:44,alignItems:'center'}}><input type="radio" name="modo-quiz" checked={modo==='grupo'} onChange={()=>setModo('grupo')}/>Em grupo (torneio)</label>
        {modo==='grupo' && <div data-testid="montar-grupos">
          <label htmlFor="n-grupos">Quantos grupos</label>{' '}
          <input id="n-grupos" type="number" min={2} max={Math.max(2,Math.min(20,mesasDaAula.length))} value={nGrupos} onChange={e=>setNGrupos(Math.max(2,Math.min(20,Number(e.target.value)||2)))}/>{' '}
          <button type="button" className="secundario" disabled={mesasDaAula.length<nGrupos} onClick={()=>{
            const g=sortearGrupos(mesasDaAula.map(a=>a.id),nGrupos);
            setAtribuicao(Object.fromEntries(g.flatMap((x,k)=>x.aparelhos.map(ap=>[ap,k+1]))));
          }}>Sortear grupos</button>
          {mesasDaAula.length<2 && <p role="status">Precisa de pelo menos 2 mesas com alunos.</p>}
          {mesasDaAula.map(a=><div key={a.id}><label htmlFor={`grupo-${a.id}`}>Grupo da {rotuloMesa(a).toLowerCase()}</label>{' '}
            <select id={`grupo-${a.id}`} value={atribuicao[a.id]??0} onChange={e=>setAtribuicao(x=>({...x,[a.id]:Number(e.target.value)}))}>
              <option value={0}>Fora do torneio</option>{Array.from({length:nGrupos},(_,k)=><option key={k} value={k+1}>Grupo {k+1}</option>)}
            </select></div>)}
        </div>}
      </fieldset>
      <button type="button" className="secundario" disabled={carregando || ocupado} onClick={()=>void carregarFontes()}>Buscar questões de provas publicadas</button>
      {carregando && <p role="status">Carregando questões…</p>}
      {erroFonte && <p ref={erroFonteRef} tabIndex={-1} role="alert">{erroFonte}</p>}
      {fontes.length>0 && <div>
        <label htmlFor="questao-publicada">Questão de prova publicada</label>
        <select id="questao-publicada" className={css.recado} value={fonte} onChange={e=>setFonte(e.target.value)}>
          <option value="">Escolha uma questão</option>{fontes.map(f=><option key={f.id} value={f.id}>{f.prova} · {f.enunciado.slice(0,70)}</option>)}
        </select>
        <button type="button" className="secundario" disabled={!fonte || questoes.length>=5 || ocupado} onClick={()=>{
          const q=fontes.find(q=>q.id===fonte);if(q) setQuestoes(atual=>[...(atual.length===1 && !atual[0]!.enunciado && atual[0]!.alternativas.every(a=>!a)?[]:atual),{enunciado:q.enunciado,alternativas:q.alternativas,correta:q.correta,origem:q.id}]);setFonte('');
        }}>Adicionar questão publicada</button>
      </div>}
      {!carregando && !erroFonte && fontes.length===0 && buscou && <p>Nenhuma questão disponível.</p>}
      {questoes.map((q,i)=><fieldset key={i} className={css.plano} disabled={ocupado}>
        <legend>Questão {i+1}</legend>
        <label htmlFor={`enunciado-${i}`}>Enunciado {i+1}</label>
        <textarea id={`enunciado-${i}`} className={css.recado} required maxLength={2000} value={q.enunciado} readOnly={!!q.origem} onChange={e=>mudar(i,{enunciado:e.target.value})}/>
        {q.alternativas.map((a,j)=><div key={j}>
          <label htmlFor={`alternativa-${i}-${j}`}>Alternativa {String.fromCharCode(65+j)} da questão {i+1}</label>
          <input id={`alternativa-${i}-${j}`} className={css.recado} required maxLength={500} value={a} readOnly={!!q.origem} onChange={e=>mudar(i,{alternativas:q.alternativas.map((v,k)=>k===j?e.target.value:v)})}/>
        </div>)}
        <label htmlFor={`correta-${i}`}>Resposta certa da questão {i+1}</label>{' '}
        <select id={`correta-${i}`} value={q.correta} disabled={!!q.origem} onChange={e=>mudar(i,{correta:Number(e.target.value)})}>{q.alternativas.map((_,j)=><option key={j} value={j}>{String.fromCharCode(65+j)}</option>)}</select>
        <div className={css.acoes}>
          {!q.origem && <><button type="button" className="secundario" disabled={q.alternativas.length>=5} onClick={()=>mudar(i,{alternativas:[...q.alternativas,'']})} aria-label={`Adicionar alternativa à questão ${i+1}`}>Adicionar alternativa</button>
          <button type="button" className="secundario" disabled={q.alternativas.length<=2} onClick={()=>mudar(i,{alternativas:q.alternativas.slice(0,-1),correta:Math.min(q.correta,q.alternativas.length-2)})} aria-label={`Remover última alternativa da questão ${i+1}`}>Remover última</button></>}
          <button type="button" className="secundario" disabled={questoes.length<=1} onClick={()=>setQuestoes(q=>q.filter((_,j)=>i!==j))} aria-label={`Remover questão ${i+1}`}>Remover questão</button>
        </div>
      </fieldset>)}
      <div className={css.acoes}><button type="button" className="secundario" disabled={questoes.length>=5 || ocupado} onClick={()=>setQuestoes(q=>[...q,vazia()])}>Adicionar questão</button>
      <button disabled={ocupado || !chave} type="submit">{ocupado?'Lançando…':'Lançar para a turma'}</button></div>
    </form></details>}
    {erro && <p ref={erroRef} tabIndex={-1} role="alert">{erro}</p>}
  </section>;
}
