import type { Metadata } from 'next';
import { Coach } from './coach';

export const metadata: Metadata = { title: 'Coach · Aluno' };
export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <>
      <h1>Coach de estudos</h1>
      <p>Você está falando com uma IA. Ela pode errar. Ela ajuda a pensar, mas não dá resposta de prova.</p>
      <Coach />
    </>
  );
}
