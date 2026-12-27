import type { Metadata } from 'next';
import Link from 'next/link';
import { lerCaderno } from './dados';
import { Folha } from './folha';

export const metadata: Metadata = { title: 'Caderno de questões · Professor' };
export const dynamic = 'force-dynamic';

type Busca = { prova?: string | string[]; gabarito?: string | string[] };
const um = (v?: string | string[]) => Array.isArray(v) ? v[0] : v;

export default async function Page({ searchParams }: { searchParams: Promise<Busca> }) {
  const b = await searchParams;
  const id = um(b.prova);
  const gabarito = um(b.gabarito) === '1'; // só por pedido explícito
  const r = await lerCaderno(id, gabarito);
  const volta = <p><Link href="/professor/provas">Voltar para as provas</Link></p>;
  if (!r.ok) return <><h1>Caderno de questões</h1><p role="alert">{r.mensagem}</p>{volta}</>;
  if (!r.guardado) return <><h1>{r.prova.titulo}</h1><p role="status">O caderno desta prova não foi guardado. Ela foi criada sem enunciados. Use as folhas de resposta.</p>{volta}</>;
  const aqui = `/professor/provas/caderno?prova=${id}`;
  return <>
    <h1>{gabarito ? 'Gabarito' : 'Caderno de questões'}</h1>
    <p>{r.prova.titulo} · {r.prova.disciplina} · {r.prova.data}</p>
    {gabarito
      ? <p role="note">O gabarito sai numa folha separada. Não entregue aos alunos.</p>
      : <p>Impressão em A4, preto e branco, sem o gabarito.</p>}
    <Folha prova={r.prova} gabarito={gabarito} voltar={volta} alternar={<Link className="acao secundario" href={gabarito ? aqui : `${aqui}&gabarito=1`}>{gabarito ? 'Voltar ao caderno dos alunos' : 'Abrir o gabarito em folha separada'}</Link>} />
  </>;
}
