'use client';
import { dataIso } from '../../../(professor)/professor/provas/segunda-chamada/dominio';
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import type { GestaoProvaComando } from '../../../../../../packages/contracts/src/gestao-provas';
import { mensagemResultado, mensagemErro } from '../../../../lib/gestao-provas/mensagens';
import { CamposRespostas } from '../../../../components/campos-respostas';
import { executar } from './acoes';
import type { Dados } from './dados';
import styles from './provas.module.css';
const data=(s:string)=>s.split('-').reverse().join('/');
const Respostas=z.object({versao:z.string(),respostas:z.array(z.object({questaoId:z.string(),lida:z.string()}))});
export function Painel({dados:d}:{dados:Dados}) {
 const router=useRouter(); const [turma,setTurma]=useState(d.turmaId);
 const [motivo,setMotivo]=useState(''); const [valores,setValores]=useState<Record<string,string>>({}); const [versao,setVersao]=useState('');const [iniciais,setIniciais]=useState<Record<string,string>>({});const [confirmarApagar,setConfirmarApagar]=useState(false);
 const [valor,setValor]=useState(String(d.nota?.valor ?? '')); const [pontos,setPontos]=useState<Record<string,string>>({}); const [anteriores,setAnteriores]=useState<Record<string,string>>({});
 const [dataSegunda,setDataSegunda]=useState('');const [ocupado,setOcupado]=useState(false);const [erro,setErro]=useState('');const [mensagem,setMensagem]=useState('');const [pdf,setPdf]=useState('');
 const novaProva=useRef(crypto.randomUUID()); const foco=useRef<HTMLParagraphElement>(null); const pedido=useRef<{conteudo:string;chave:string}|null>(null);
 useEffect(()=>{if(erro)foco.current?.focus();},[erro]);useEffect(()=>()=>{if(pdf)URL.revokeObjectURL(pdf);},[pdf]);
 const apagaria=d.questoes.filter(q=>(iniciais[q.id]??'').trim()!=='' && !(valores[q.id]??'').trim()).length;
 const fechada=!!d.nota && d.nota.estado!=='rascunho';
 async function enviar(acao:GestaoProvaComando['acao'],conteudo:unknown={}) {
  const bruto={acao,avaliacaoId:d.avaliacaoId,alunoId:d.alunoId,motivo,dados:conteudo};const conteudoPedido=JSON.stringify(bruto);
  if(pedido.current?.conteudo!==conteudoPedido)pedido.current={conteudo:conteudoPedido,chave:crypto.randomUUID()};
  setOcupado(true);setErro('');setMensagem('');
  try {const r=await executar({...bruto,chaveIdempotencia:pedido.current.chave});
   if(!r.ok){setErro(mensagemErro(r.erro));return;}
   if(acao==='respostas'){pedido.current=null;const a=Respostas.parse(r.resultado);setVersao(a.versao);setValores(Object.fromEntries(a.respostas.map(x=>[x.questaoId,x.lida])));setIniciais(Object.fromEntries(a.respostas.map(x=>[x.questaoId,x.lida])));setConfirmarApagar(false);setMensagem('Respostas carregadas. Confira cada questão antes de salvar.');}
   else if(acao==='folha'){const p=z.object({pdf:z.string()}).parse(r.resultado); const bytes=Uint8Array.from(atob(p.pdf),c=>c.charCodeAt(0));setPdf(URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})));setMensagem('Folha pronta.');}
   else {setMensagem(mensagemResultado(r.resultado));router.refresh(); if(acao==='digitar')setVersao('');}
  }catch{setErro('Conexão indisponível. Tente novamente; o mesmo pedido será reutilizado.');}finally{setOcupado(false);}
 }
 return <div className={styles.painel}><h1>Provas e notas</h1><p>Aplique uma prova quando o professor não estiver presente. Toda ação exige motivo e fica registrada.</p>
 <label htmlFor="turma-gestao">Turma</label><select id="turma-gestao" value={turma} onChange={e=>{setTurma(e.target.value);router.push(`/gestao/provas?turma=${e.target.value}`);}}><option value="">Escolha uma turma</option>{d.turmas.map(t=><option key={t.id} value={t.id}>{t.nome}</option>)}</select>
 <label htmlFor="prova-gestao">Prova</label><select id="prova-gestao" value={d.avaliacaoId} onChange={e=>router.push(`/gestao/provas?prova=${e.target.value}`)}><option value="">Escolha uma prova</option>{d.provas.filter(p=>p.turma_id===turma).map(p=><option key={p.id} value={p.id}>{p.titulo} · {p.disciplina} · {p.data.split('-').reverse().join('/')}</option>)}</select>
 {d.avaliacaoId && <><label htmlFor="aluno-gestao">Aluno</label><select id="aluno-gestao" value={d.alunoId} onChange={e=>router.push(`/gestao/provas?prova=${d.avaliacaoId}&aluno=${e.target.value}`)}><option value="">Escolha um aluno</option>{d.alunos.map(a=><option key={a.id} value={a.id}>{a.nome}</option>)}</select></>}
 {d.alunoId && <><p>Nota: {d.nota ? `${d.nota.valor.toLocaleString('pt-BR')} (${d.nota.estado})` : d.ausente ? 'Ausente' : 'Ainda não lançada'}</p>
 <label htmlFor="motivo-gestao">Motivo da atuação</label><textarea id="motivo-gestao" required minLength={10} maxLength={500} value={motivo} onChange={e=>setMotivo(e.target.value)} aria-describedby="aviso-motivo"/><p id="aviso-motivo">De 10 a 500 caracteres. O professor verá o motivo. Não inclua dados sensíveis.</p>
 {d.ausente && <section aria-labelledby="seg-gestao"><h2 id="seg-gestao">Este aluno faltou. Gerar a segunda chamada?</h2><p>A nova prova usa as mesmas questões desta, que já circularam. Nada é criado sem a sua confirmação.</p><label htmlFor="data-segunda">Data da segunda chamada (DD/MM/AAAA)</label><input id="data-segunda" inputMode="numeric" placeholder="DD/MM/AAAA" pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}" maxLength={10} autoComplete="off" value={dataSegunda} onChange={e=>setDataSegunda(e.target.value)}/><button disabled={ocupado||!dataIso(dataSegunda)||motivo.trim().length<10} onClick={()=>void enviar('segunda_chamada',{novaAvaliacaoId:novaProva.current,data:dataIso(dataSegunda),titulo:`Segunda chamada: ${d.provas.find(p=>p.id===d.avaliacaoId)?.titulo ?? ''}`.slice(0,200).trim()})}>Gerar segunda chamada</button>{motivo.trim().length<10 && <p>Escreva o motivo da atuação para gerar.</p>}</section>}
 <fieldset disabled={ocupado}><legend>Aplicação da prova</legend><button onClick={()=>void enviar('folha')}>Gerar folha</button>{pdf && <a href={pdf} download="folha-da-prova.pdf">Baixar folha em PDF</a>}<button onClick={()=>void enviar('respostas')}>Carregar respostas</button><button onClick={()=>void enviar(d.ausente?'desmarcar':'ausente')}>{d.ausente?'Desmarcar ausência':'Marcar ausente'}</button>
 <Foto avaliacaoId={d.avaliacaoId} alunoId={d.alunoId} motivo={motivo} aoLer={r=>{setValores(v=>({...v,...r}));setMensagem('Foto lida. Confira as alternativas e transcreva as escritas antes de salvar.');}} questoes={d.questoes} />
 <CamposRespostas questoes={d.questoes} valores={valores} aoMudar={(id,v)=>setValores(atual=>({...atual,[id]:v}))}/>
 {apagaria>0 && <p><label><input type="checkbox" checked={confirmarApagar} onChange={e=>setConfirmarApagar(e.target.checked)}/>Confirmo apagar {apagaria} resposta(s) que ficaram em branco.</label></p>}<button disabled={!versao||fechada||(apagaria>0&&!confirmarApagar)} onClick={()=>void enviar('digitar',{versao,confirmarBranco:confirmarApagar?apagaria:0,respostas:d.questoes.map(q=>({questaoId:q.id,lida:valores[q.id]??''}))})}>Salvar respostas</button>
 <label htmlFor="nota-gestao">Valor da nota</label><input id="nota-gestao" type="number" min="0" step="0.01" value={valor} onChange={e=>setValor(e.target.value)}/><button disabled={fechada||valor.trim()===''} onClick={()=>void enviar('nota',{valor:Number(valor)})}>Lançar nota</button><button disabled={d.nota?.estado!=='rascunho'} onClick={()=>void enviar('confirmar',{valorEsperado:d.nota?.valor})}>Confirmar nota</button><button disabled={d.nota?.estado!=='confirmada'} onClick={()=>void enviar('publicar',{valorEsperado:d.nota?.valor})}>Publicar nota</button>
 {(d.nota?.estado==='publicada'||d.ausente) && <><h2>Corrigir nota publicada</h2><p>Altere a resposta objetiva ou informe os pontos da escrita. A direção será avisada.</p>{d.questoes.filter(q=>q.tipo==='escrita').map(q=><div key={q.id}><label htmlFor={`antes-${q.id}`}>Questão {q.numero}: pontos antes</label><input id={`antes-${q.id}`} type="number" min="0" max={q.peso} step="0.01" value={anteriores[q.id]??''} onChange={e=>setAnteriores(v=>({...v,[q.id]:e.target.value}))}/><label htmlFor={`pontos-${q.id}`}>Questão {q.numero}: pontos depois</label><input id={`pontos-${q.id}`} type="number" min="0" max={q.peso} step="0.01" value={pontos[q.id]??''} onChange={e=>setPontos(v=>({...v,[q.id]:e.target.value}))}/></div>)}<button disabled={!versao} onClick={()=>void enviar('corrigir',{valorEsperado:d.nota?.valor??null,itens:d.questoes.map(q=>({questaoId:q.id,...(q.tipo==='objetiva'?{lida:valores[q.id]??''}:{lida:valores[q.id]??'',pontos:Number(pontos[q.id]),pontosAntes:Number(anteriores[q.id])})}))})}>Registrar correção</button></>}
 </fieldset><h2>Registro da gestão</h2>{d.registros.map(r=><p key={r.id}>{r.perfil==='coordenacao'?'Coordenação':'Direção'} · {data(r.dia_escola)} · {r.motivo}</p>)}</>}
 <p role="alert" tabIndex={-1} ref={foco}>{erro}</p><p role="status">{ocupado?'Processando…':mensagem}</p></div>;
}
import { Foto } from './foto';
