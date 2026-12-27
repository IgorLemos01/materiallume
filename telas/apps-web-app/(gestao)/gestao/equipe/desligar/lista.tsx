import Link from 'next/link';
import { listar, FalhaDesligamento } from './dados';
import { mostrarData } from '../modelo';
import { rotuloPerfil } from './modelo';
export async function ListaDesligamento({ escola }: { escola: string }) {
  try {
    const alvos = await listar(escola);
    return <section aria-labelledby="saida-equipe"><h2 id="saida-equipe">Saída da equipe</h2><p>Confira o impacto antes de desligar uma pessoa da escola.</p>
      {!alvos.length ? <p>Nenhuma pessoa disponível para desligamento.</p> : <ul>{alvos.map(a => <li key={a.id}><p>{a.nome} · {rotuloPerfil(a.perfil)} · Desde {mostrarData(a.desde.slice(0,10))}</p><Link href={`/gestao/equipe/desligar?vinculo=${a.id}`}>Desligar {a.nome}</Link></li>)}</ul>}
    </section>;
  } catch (e) { return <section><h2>Saída da equipe</h2><p role="status">{e instanceof FalhaDesligamento ? e.message : 'Não foi possível carregar a lista para desligamento. Tente novamente.'}</p></section>; }
}
