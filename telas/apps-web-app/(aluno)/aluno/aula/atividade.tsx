'use client';
import { useFocoErro } from '../../../../components/envio-formulario';
import { useEffect, useState } from 'react';
import type { AtividadeAluno } from '../../../../../../packages/server/src/sala/atividade';
import { lerQuizDaMesa, responderAtividade } from './acoes';
import type { QuizDoAparelho } from '../../../../../../packages/server/src/sala/quiz';
import { selecoesDaMesa, confirmarSelecao } from './respostas';

export function AtividadeDaMesa({atividade}:{atividade:AtividadeAluno}) {
  const [pendentes,setPendentes]=useState<Record<string,number>>({});
  const [erro,setErro]=useState('');
  const [aviso,setAviso]=useState('');
  const [ocupado,setOcupado]=useState(false);
  const [quiz,setQuiz]=useState<QuizDoAparelho|null>(null);
  const [aluno,setAluno]=useState('');
  useEffect(()=>{
    let vivo=true;
    const ler=()=>lerQuizDaMesa().then(r=>{if(vivo&&r.quiz)setQuiz(r.quiz);}).catch(()=>undefined);
    void ler();const t=setInterval(()=>void ler(),5000);
    return ()=>{vivo=false;clearInterval(t);};
  },[atividade.id,atividade.encerrada]);
  const grupo=quiz?.modo==='grupo';
  const podeResponder=!!quiz&&(grupo?!!quiz.grupo:!!aluno);
  // Respostas já salvas: do aluno escolhido (individual) ou do grupo (qualquer membro serve; a mesa é a mesma).
  const doQuiz=Object.fromEntries(Object.entries(quiz?.respostas??{}).filter(([k])=>grupo||k.startsWith(`${aluno}:`)).map(([k,v])=>[k.split(':')[1]!,v]));
  const erroRef = useFocoErro(!ocupado && erro, ocupado);
  const marcadas=selecoesDaMesa(doQuiz,pendentes,atividade.encerrada);
  // Confirmação local evita voltar à resposta anterior enquanto a próxima consulta não chega.
  const [salvas,setSalvas]=useState<Record<string,number>>({});
  useEffect(()=>{setSalvas(s=>Object.fromEntries(Object.entries(s).filter(([k,v])=>doQuiz[k]!==v)));},[quiz,aluno]);
  const visiveis=atividade.encerrada?marcadas:{...doQuiz,...salvas,...pendentes};
  async function enviar(i:number) {
    const valor=visiveis[i];if(valor===undefined || ocupado)return;
    setOcupado(true);setErro('');setAviso('');
    try {
      const r=await responderAtividade({id:atividade.id,questao:i,alternativa:valor,...(grupo||!aluno?{}:{alunoId:aluno})});
      if(r.erro)setErro(r.erro);
      else {setSalvas(s=>({...s,[i]:valor}));setPendentes(p=>confirmarSelecao(p,i,valor));setAviso(`Resposta da questão ${i+1} salva.`);}
    } catch {setErro('Não foi possível salvar. Sua opção continua marcada. Tente de novo.');}
    finally {setOcupado(false);}
  }
  return <article aria-labelledby="atividade-mesa" data-testid="atividade-da-mesa" style={{overflowWrap:'anywhere'}}>
    <h3 id="atividade-mesa">Atividade da mesa</h3>
    {quiz&&grupo&&<p data-testid="aviso-grupo">{quiz.grupo?`Torneio: vocês respondem pelo ${quiz.grupo.nome}. A resposta vale para todos do grupo que estão presentes.`:'Torneio: o seu grupo responde em outro aparelho. Aqui você acompanha.'}</p>}
    {quiz&&!grupo&&<fieldset style={{minWidth:0,margin:'12px 0'}} disabled={atividade.encerrada}><legend>Quem está respondendo?</legend>
      {quiz.alunos.length===0&&<p role="status">Esta mesa ainda não tem alunos registrados pelo professor.</p>}
      {quiz.alunos.map((a,i)=><label key={a} style={{display:'flex',gap:8,alignItems:'center',minHeight:44}}>
        <input type="radio" name="aluno-da-mesa" value={a} checked={aluno===a} onChange={()=>{setAluno(a);setPendentes({});setSalvas({});}}/>Aluno {i+1}
      </label>)}
    </fieldset>}
    <p>{grupo?'Não vale nota.':'Cada um responde por si. Não vale nota.'}</p>
    {atividade.encerrada?<p>Atividade encerrada.</p>:<p>Vocês podem trocar a resposta até o professor encerrar.</p>}
    {atividade.questoes.map((q,i)=><fieldset key={i} style={{minWidth:0,margin:'12px 0'}} disabled={atividade.encerrada || ocupado || !podeResponder}>
      <legend>Questão {i+1}: {q.enunciado}</legend>
      {q.alternativas.map((a,j)=><label key={j} style={{display:'flex',gap:8,alignItems:'center',minHeight:44}}>
        <input type="radio" name={`questao-${i}`} value={j} checked={visiveis[i]===j} onChange={()=>{setPendentes(p=>({...p,[i]:j}));setAviso('Opção marcada. Salve a resposta.');}}/>
        <span>{String.fromCharCode(65+j)}: {a}</span>
      </label>)}
      {!atividade.encerrada && <button type="button" disabled={ocupado || !podeResponder || visiveis[i]===undefined} onClick={()=>void enviar(i)}>Salvar resposta da questão {i+1}</button>}
      {atividade.encerrada && 'correta' in q && <p>Sua resposta: {doQuiz[i]===undefined?'não respondeu':String.fromCharCode(65+doQuiz[i]!)}. Resposta certa: {String.fromCharCode(65+q.correta)}.</p>}
    </fieldset>)}
    {atividade.encerrada && Object.keys(pendentes).length>0 && <p role="status">A atividade encerrou. As opções que não foram salvas não entraram no resultado.</p>}
    {!atividade.encerrada && aviso && <p role="status">{aviso}</p>}
    {erro && <p ref={erroRef} tabIndex={-1} role="alert">{erro}</p>}
  </article>;
}
