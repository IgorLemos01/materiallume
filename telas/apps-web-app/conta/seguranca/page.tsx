import { redirect } from 'next/navigation';
import { criarClienteServidor } from '../../../lib/sessao/servidor';
import { lerSessao } from '../../../lib/sessao/ler';
import Formulario from './formulario';
import Redefinicao from './redefinicao';

export const dynamic = 'force-dynamic';
export default async function Seguranca() {
  const cliente = await criarClienteServidor();
  if (!cliente) return <main id="conteudo" className="pagina-simples"><h1>Segurança da conta</h1><p>Modo de demonstração. A sessão de teste simula a verificação em duas etapas.</p><a href="/gestao">Continuar para gestão</a></main>;
  const sessao = await lerSessao(cliente);
  if (!sessao) redirect('/entrar');
  const [nivel, fatores] = await Promise.all([cliente.auth.mfa.getAuthenticatorAssuranceLevel(), cliente.auth.mfa.listFactors()]);
  if (nivel.error || fatores.error) return <main id="conteudo" className="pagina-simples"><h1>Segurança da conta</h1><p role="alert">Não foi possível consultar sua conta.</p><a href="/conta/seguranca">Tentar novamente</a></main>;
  const estado = await cliente.rpc('mfa_estado_recuperacao');
  if (estado.error) return <main id="conteudo" className="pagina-simples"><h1>Segurança da conta</h1><p role="alert">Não foi possível consultar a recuperação.</p><a href="/conta/seguranca">Tentar novamente</a></main>;
  const recadastro = estado.data?.recadastro === true;
  // Sem redirect por aal2: a ação de TOTP grava cookies e re-renderiza esta página.
  // O formulário deve continuar montado para mostrar os códigos antes de navegar.
  return <main id="conteudo" className="pagina-simples"><h1>Verificação em duas etapas</h1>
    {(sessao.perfil === 'direcao' || sessao.perfil === 'coordenacao' || sessao.perfil === 'secretaria') && <p>Para acessar como {sessao.perfil === 'secretaria' ? 'Secretaria de Educação' : sessao.perfil === 'coordenacao' ? 'Coordenação' : 'Direção'}, confirme sua identidade com um aplicativo autenticador.</p>}
    {estado.data?.redefinidaEm && <p role="status">Seu segundo fator foi redefinido pela administração em {new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(estado.data.redefinidaEm))}. Se você não solicitou, entre em contato com o suporte.</p>}
    {recadastro && <p>Cadastre e confirme um novo autenticador para voltar a acessar a gestão.</p>}
    <Formulario fatorInicial={fatores.data.totp[0]?.id ?? null} />
    {nivel.data.currentLevel === 'aal2' && !recadastro && sessao.perfil === 'admin_cranios' && <Redefinicao />}
  </main>;
}
