import type { Metadata } from 'next';
import { contextoNova } from './dados';
import { obterSessao } from '../../../../../lib/sessao/servidor';
import { Formulario } from './formulario';

export const metadata: Metadata = { title: 'Nova prova · Professor' };
export const dynamic = 'force-dynamic';

export default async function Page() {
  try {
    const c = await contextoNova();
    const usuario = c.teste ? 'teste' : (await obterSessao())?.usuarioId ?? 'sessao';
    return <>
      <h1>Nova prova</h1>
      <p>Crie a prova e imprima as folhas com QR da turma.</p>
      {c.turmas.length ? <Formulario turmas={c.turmas} usuario={usuario} /> : <p>Nenhuma turma vinculada.</p>}
    </>;
  } catch (e) {
    return <><h1>Nova prova</h1><p role="alert">{e instanceof Error ? e.message : 'Não foi possível carregar a tela.'}</p><a href="/professor/provas/nova">Tentar novamente</a></>;
  }
}
