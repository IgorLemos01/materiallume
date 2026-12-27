import { SemPermissao } from '../../../../components/estado';
import Link from 'next/link';
import { acessoClassroom } from '../../../../lib/classroom/acesso';
import { googleConfigurado } from '../../../../lib/classroom/google';
import { cursosDeDemonstracao } from '../../../../lib/classroom/servico';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { opcoesDeEscopo } from '../../../../lib/importar/opcoes';
import { Painel } from './painel';
export const dynamic = 'force-dynamic';
export default async function Classroom() {
  const permitido = await acessoClassroom();
  const configurado = googleConfigurado();
  const opcoes = permitido ? await opcoesDeEscopo() : { escolas: [], anos: [] };
  return <><Link href="/gestao">← Visão da escola</Link><h1>Importar turma</h1>
    {!configurado && <aside className="aviso"><p>Conexão com o Google ainda não configurada</p><p>O botão de confirmação fica desabilitado até a escola conectar o Google Workspace.</p></aside>}
    {permitido
      ? <Painel opcoes={opcoes} configurado={configurado} cursos={cursosDeDemonstracao()} demonstracao={modoTesteAtivo()} />
      : <SemPermissao faltaMfa><h2>Sem permissão</h2><p>Entre com o perfil da direção ou secretaria e confirme a autenticação em duas etapas.</p></SemPermissao>}</>;
}
