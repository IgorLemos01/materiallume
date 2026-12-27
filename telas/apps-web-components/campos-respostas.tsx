'use client';
/** Campos compartilhados pela digitação do professor e pela aplicação da gestão. */
export function CamposRespostas({ questoes, valores, aoMudar }: {
 questoes: { id: string; numero: number; tipo: 'objetiva' | 'escrita' }[];
 valores: Record<string,string>; aoMudar?: (id:string,valor:string)=>void;
}) {
 return <>{questoes.map(q=>{
  const id=`q-${q.id}`;
  const valor=valores[q.id] ?? '';
  const props=aoMudar ? {value:valor,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>aoMudar(q.id,e.target.value)} : {defaultValue:valor};
  return <p key={q.id}><label htmlFor={id}>Questão {q.numero}{q.tipo==='objetiva' ? ' (A a E ou em branco)' : ' (texto)'}</label>
   {q.tipo==='objetiva' ? <input {...props} id={id} name={id} maxLength={1} size={2} spellCheck={false} autoComplete="off" autoCapitalize="characters" /> : <textarea {...props} id={id} name={id} maxLength={2000} rows={3} />}
  </p>;
 })}</>;
}
