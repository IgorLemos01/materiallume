import type { Metadata } from 'next';
import { ROTEIRO_DEMO } from '../../../../lib/ia/roteiro-demo';
import { ProfessorIa } from './professor-ia';

export const metadata: Metadata = { title: 'Professor-IA · Aluno' };
export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <>
      <h1>Professor-IA</h1>
      <p>Você está falando com uma IA. Ela pode errar. Ela segue o roteiro da aula e não dá resposta de prova.</p>
      <ProfessorIa roteiro={ROTEIRO_DEMO} />
    </>
  );
}
