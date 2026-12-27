import Link from 'next/link';
import { randomUUID } from 'node:crypto';
import { SemPermissao } from '../../../../components/estado';
import { carregar, podeConsultarFamilia } from './dados';
import { Painel } from './painel';
export const dynamic = 'force-dynamic';
export default async function Consentimentos({ searchParams }: { searchParams: Promise<{ turma?: string }> }) {
  const dados = await carregar((await searchParams).turma);
  return <><Link href="/gestao">← Visão da escola</Link><h1>Consentimentos</h1>
    <p>Consulte as autorizações por turma e registre o termo assinado pelo responsável.</p>
    {!dados ? <SemPermissao faltaMfa><h2>Sem permissão</h2><p>Entre como direção ou secretaria e confirme a autenticação em duas etapas.</p></SemPermissao>
      : !dados.turmas.length ? <p>Nenhuma turma disponível nas escolas que você gerencia.</p>
      : <><form className="em-linha"><label htmlFor="turma">Turma</label>{' '}<select id="turma" name="turma" defaultValue={dados.turmaId} required><option value="" disabled>Selecione a turma</option>{dados.turmas.map(t => <option key={t.id} value={t.id}>{t.nome} · {t.ano_letivo}</option>)}</select>{' '}<button>Consultar turma</button></form>
        {!dados.turmaId ? <p>Selecione a turma para consultar os consentimentos.</p> : <Painel pedidoFamilia={await podeConsultarFamilia()} key={dados.turmaId} alunos={dados.alunos} pedidos={Object.fromEntries(dados.alunos.map(a => [a.id, randomUUID()]))} />}</>}
  </>;
}
