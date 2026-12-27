'use client';
import { useState, useRef, useEffect } from 'react';
import { z } from 'zod';
export function Foto({avaliacaoId,alunoId,motivo,aoLer}: {avaliacaoId:string;alunoId:string;motivo:string;aoLer:(r:Record<string,string>)=>void;questoes:unknown[]}) {
 const [foto,setFoto]=useState<File|null>(null);const [url,setUrl]=useState('');const [erro,setErro]=useState('');const [ocupado,setOcupado]=useState(false);
 const chave=useRef<{foto:File;motivo:string;id:string}|null>(null);
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url);},[url]);
 return <div><h2>Fotografar respostas</h2><p>Use a folha gerada. Confira as alternativas lidas e transcreva as respostas escritas pela foto.</p><label htmlFor="foto-gestao">Foto da folha (PNG ou JPEG, até 10 MB)</label><input id="foto-gestao" type="file" accept="image/png,image/jpeg" capture="environment" onChange={e=>{const f=e.target.files?.[0]??null;setFoto(f);setUrl(f?URL.createObjectURL(f):'');}}/>
 {url && <img src={url} alt="Foto da folha para conferência das respostas" style={{maxWidth:'100%',height:'auto'}}/>}
 <button disabled={!foto||ocupado} onClick={async()=>{if(!foto)return;setOcupado(true);setErro('');try{
  if(foto.size>10*1024*1024)throw new Error('A foto passa de 10 MB.');
  if(chave.current?.foto!==foto||chave.current?.motivo!==motivo)chave.current={foto,motivo,id:crypto.randomUUID()};
  const f=new FormData();f.set('foto',foto);f.set('avaliacaoId',avaliacaoId);f.set('alunoId',alunoId);f.set('motivo',motivo);f.set('chaveIdempotencia',chave.current.id);
  const r=await fetch('/api/gestao/provas/foto',{method:'POST',body:f});const bruto=await r.json();if(!r.ok)throw new Error(bruto.erro??'Leitura indisponível.');
  const d=z.object({respostas:z.array(z.object({questaoId:z.string(),lida:z.string()}))}).parse(bruto);aoLer(Object.fromEntries(d.respostas.map(x=>[x.questaoId,x.lida])));
 }catch(e){setErro(e instanceof Error?e.message:'Leitura indisponível.');}finally{setOcupado(false);}}}>{ocupado?'Lendo foto…':'Ler foto'}</button><p role="alert">{erro}</p></div>;
}
