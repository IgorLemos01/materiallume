import { carregar } from './dados';
import { Painel } from './painel';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{prova?:string;aluno?:string;turma?:string}>}) {
 try { const b=await searchParams; const dados=await carregar(b.prova,b.aluno,b.turma);
  return dados ? <Painel key={`${dados.turmaId}:${dados.avaliacaoId}:${dados.alunoId}`} dados={dados}/> : <><h1>Provas e notas</h1><p role="alert">Sem permissão. Entre como direção ou coordenação e confirme o segundo fator.</p></>;
 } catch { return <><h1>Provas e notas</h1><p role="alert">Não foi possível carregar as provas. Confira o acesso ou tente novamente.</p></>; }
}
