import { acrescentarDatas, lerAnulacoes } from './correcoes';
import type { Metadata } from 'next';
import { criarClienteServidor } from '../../../../lib/sessao/servidor';
import { lerSessao } from '../../../../lib/sessao/ler';
import { listarAusencias, listarNotasComQuestoes } from './dados';
import { ListaNotas } from './lista';
import { fonteTeste } from './cenario-teste';
export const metadata: Metadata = { title: 'Minhas notas · Aluno' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  let conteudo;
  try {
    const teste = await fonteTeste();
    if (teste) {
      const [notas, ausencias] = await Promise.all([listarNotasComQuestoes(teste), listarAusencias(teste)]);
      conteudo = <ListaNotas notas={notas} ausencias={ausencias} />;
    } else {
      const cliente = await criarClienteServidor();
      if (!cliente) throw new Error('Banco indisponível');
      const sessao = await lerSessao(cliente);
      const [notas, ausencias] = sessao?.perfil === 'aluno'
        ? await Promise.all([listarNotasComQuestoes(cliente), listarAusencias(cliente)])
        : [[], []];
      const corrigidas = sessao?.perfil === 'aluno' ? await acrescentarDatas(cliente, notas) : { notas };
      conteudo = sessao?.perfil === 'aluno'
        ? <>{'aviso' in corrigidas && corrigidas.aviso && <p role="status">{corrigidas.aviso}</p>}<ListaNotas notas={corrigidas.notas} ausencias={ausencias} anulacoes={await lerAnulacoes(cliente)} /></>
        : <div className="estado" role="alert"><h2>Sem permissão</h2><p>Entre com seu perfil de aluno para consultar suas notas.</p></div>;
    }
  } catch {
    conteudo = <div className="estado" role="alert"><h2>Notas indisponíveis</h2><p>Não foi possível carregar suas notas.</p><a className="acao" href="/aluno/notas">Tentar novamente</a></div>;
  }
  return <><h1>Minhas notas</h1><p>Confira suas notas publicadas pelo professor.</p>{conteudo}</>;
}
