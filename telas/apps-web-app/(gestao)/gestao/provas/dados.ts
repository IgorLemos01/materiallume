import { z } from 'zod';
import { contextoGestaoProvas } from '../../../../lib/gestao-provas/acesso';
import { lerTodas } from '../../../../lib/leitura/paginas';
const Id=z.uuid();
const Turma=z.object({id:Id,nome:z.string()});
const Prova=z.object({id:Id,turma_id:Id,titulo:z.string(),disciplina:z.string(),data:z.string()});
const Questao=z.object({id:Id,numero:z.number(),tipo:z.enum(['objetiva','escrita']),peso:z.number()});
const Aluno=z.object({id:Id,nome:z.string()});
const Nota=z.object({valor:z.number(),estado:z.enum(['rascunho','confirmada','publicada'])});
const Registro=z.object({id:Id,perfil:z.enum(['direcao','coordenacao']),ocorrido_em:z.string(),dia_escola:z.string(),motivo:z.string()});
export type Dados = { turmas:z.infer<typeof Turma>[]; provas:z.infer<typeof Prova>[]; alunos:z.infer<typeof Aluno>[]; questoes:z.infer<typeof Questao>[]; nota:z.infer<typeof Nota>|null; registros:z.infer<typeof Registro>[]; avaliacaoId:string; turmaId:string; alunoId:string; ausente:boolean };
export async function carregar(avaliacao?:string, aluno?:string, turma?:string):Promise<Dados|null> {
 const ctx=await contextoGestaoProvas(); if(!ctx)return null;
 const c=ctx.cliente;
 if(avaliacao)Id.parse(avaliacao); if(aluno)Id.parse(aluno);
 const turmas=Turma.array().parse(await lerTodas((de,ate)=>c.from('turmas').select('id,nome',{count:'exact'}).eq('escola_id',ctx.sessao.escolaId!).order('id').range(de,ate),(r:{id:string})=>r.id));
 const provas=turmas.length ? Prova.array().parse(await lerTodas((de,ate)=>c.from('avaliacoes').select('id,turma_id,titulo,disciplina,data',{count:'exact'}).in('turma_id',turmas.map(t=>t.id)).order('id').range(de,ate),(r:{id:string})=>r.id)) : [];
 const dados:Dados={turmas,provas,alunos:[],questoes:[],nota:null,registros:[],avaliacaoId:avaliacao ?? '',turmaId:provas.find(p=>p.id===avaliacao)?.turma_id ?? (turmas.some(t=>t.id===turma)?turma! : ''),alunoId:aluno ?? '',ausente:false};
 if(!avaliacao)return dados;
 if(!provas.some(p=>p.id===avaliacao))return null;
 const a=await c.rpc('gestao_prova_alunos',{p:{avaliacaoId:avaliacao}}); if(a.error)throw new Error('banco');
 dados.alunos=Aluno.array().parse(a.data);
 dados.questoes=Questao.array().parse(await lerTodas((de,ate)=>c.from('questoes').select('id,numero,tipo,peso',{count:'exact'}).eq('avaliacao_id',avaliacao).order('numero').order('id').range(de,ate),(r:{id:string})=>r.id));
 if(!aluno)return dados;
 if(!dados.alunos.some(a=>a.id===aluno))return null;
 const [n,h,aus]=await Promise.all([
  c.from('notas').select('valor,estado').eq('avaliacao_id',avaliacao).eq('aluno_id',aluno).maybeSingle(),
  lerTodas((de,ate)=>c.from('gestao_prova_auditoria').select('id,perfil,ocorrido_em,dia_escola,motivo',{count:'exact'}).eq('avaliacao_id',avaliacao).eq('aluno_id',aluno).order('ocorrido_em',{ascending:false}).order('id').range(de,ate),(r:{id:string})=>r.id),
  c.from('ausencias_prova').select('aluno_id').eq('avaliacao_id',avaliacao).eq('aluno_id',aluno).maybeSingle(),
 ]);
 if(n.error||aus.error)throw new Error('banco');
 dados.nota=n.data ? Nota.parse(n.data):null; dados.registros=Registro.array().parse(h);dados.ausente=Boolean(aus.data);
 return dados;
}
