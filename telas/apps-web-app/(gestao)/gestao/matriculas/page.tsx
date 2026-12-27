import Link from 'next/link';
import { randomUUID } from 'node:crypto';
import { SemPermissao } from '../../../../components/estado';
import { carregar } from './dados';
import { Linha } from './painel';
import { mensagemErro } from './modelo';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ turma?: string }> }) {
  const dados = await carregar((await searchParams).turma);
  return <><Link href="/gestao">← Visão da escola</Link><h1>Matrículas</h1>
    <p>Encerre uma matrícula quando o aluno sair da escola. O histórico, as notas e os consentimentos ficam guardados.</p>
    <p>Aluno em aula aberta continua até o fim daquela aula. Ele não entra na próxima.</p>
    {!dados ? <SemPermissao faltaMfa><h2>Sem permissão</h2><p>Entre como direção ou secretaria e confirme a autenticação em duas etapas.</p></SemPermissao>
      : !dados.turmas.length ? <p>Nenhuma turma disponível nas escolas que você gerencia.</p>
      : <><form><label htmlFor="turma">Turma</label>{' '}<select id="turma" name="turma" defaultValue={dados.turma} required>
        <option value="" disabled>Selecione a turma</option>{dados.turmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
      </select>{' '}<button>Consultar turma</button></form>
      {!dados.turma ? <p>Escolha uma turma para consultar as matrículas.</p>
        : dados.indisponivel ? <p role="status">{mensagemErro('PGRST202')}</p>
        : !dados.alunos.length ? <p>Nenhuma matrícula nesta turma.</p>
        : <section aria-label="Matrículas da turma">{dados.alunos.map(m => <Linha key={m.id} aluno={m} turmaId={dados.turma} turma={dados.turmas.find(t => t.id === dados.turma)!.nome} pedido={randomUUID()} />)}</section>}
      </>}
    <p><Link href="/gestao/importar">Importar cadastros</Link> · <Link href="/gestao/consentimentos">Consultar consentimentos</Link></p>
  </>;
}
