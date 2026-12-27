import { origemPermitida } from '../../../../lib/professor/lote/servico';
import { cookies } from 'next/headers';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { chaveOpaca, mensagemDeEspera, reservarTentativa, zerarTentativas } from '../../../../lib/seguranca/limites';
import { verificarMfa } from '../../../../lib/sessao/mfa';
import { modoTesteAtivo, cookieSessaoTeste, lerSessaoTeste } from '../../../../lib/sessao-teste';
import { Pedido, Exportacao, Previa, Exclusao, arquivoHtml, arquivoExclusaoHtml } from './modelo';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const responder = (dados: unknown, status = 200) => Response.json(dados, { status, headers });
const nomeErrado = () => responder({ erro: 'NOME_NAO_CONFERE', mensagem: 'O nome digitado não confere.' }, 400);
const negar = () => responder({ erro: 'SEM_PERMISSAO', mensagem: 'Sem permissão para este pedido.' }, 403);
export async function POST(req: Request) {
  if (!origemPermitida({ origin: req.headers.get('origin'), host: req.headers.get('host'), forwardedHost: req.headers.get('x-forwarded-host') })) return negar();
  try {
    const pedido = Pedido.safeParse(await req.json());
    if (!pedido.success) return responder({ erro: 'ENTRADA_INVALIDA', mensagem: 'Confira o aluno e os seis números do autenticador.' }, 400);
    const p = pedido.data;
    let dados: unknown;
    if (modoTesteAtivo()) {
      if (lerSessaoTeste((await cookies()).get(cookieSessaoTeste)?.value) !== 'direcao') return negar();
      if (p.aluno !== '00000000-0000-4000-8000-000000000001') return negar();
      if (p.codigo !== '123456') return responder({ erro: 'MFA_INVALIDO', mensagem: 'Código inválido ou expirado.' }, 403);
      // Dados sintéticos; nunca carrega este ramo em produção.
      if (p.acao === 'exportar') dados = { versao: 1, aluno_id: p.aluno, gerado_em: '2026-12-12T17:00:00Z', cadastro: { nome: '<script>alert(1)</script>', criado_em: '2026-12-01T02:00:00Z' }, nao_incluido: [{ dado: 'hashes, senhas e códigos de recuperação', motivo: 'segredo de segurança' }] };
      else {
        if (p.acao === 'excluir' && p.nome.toLowerCase().replace(/\s+/g, ' ') !== 'estudante 0001') return nomeErrado();
        const base = { versao: 1, aluno_id: p.aluno, base_legal: 'Cumprimento de obrigação legal pela escola (LGPD, art. 16, I).', inteligencia_artificial: 'Respostas do coach e do professor IA: apagadas.',
          mantido: [{ tabela: 'notas', dado: 'Notas', linhas: 3, motivo: 'Notas do histórico escolar (LGPD, art. 16, I).' }, { tabela: 'presencas', dado: 'Frequência', linhas: 20, motivo: 'Frequência escolar (LGPD, art. 16, I).' }],
          anonimizado: [{ tabela: 'presencas', dado: 'Frequência', o_que_saiu: 'Observação do professor e número da mesa', linhas: 2 }],
          apagado: [{ tabela: 'respostas', dado: 'Respostas lidas das provas', linhas: 12 }, { tabela: 'folhas', dado: 'Fotos das provas corrigidas', linhas: 3 }] };
        dados = p.acao === 'previa' ? { ...base, previa: true, gerado_em: '2026-12-12T17:00:00Z' } : { ...base, pedido: p.acao === 'excluir' ? p.pedido : null, excluido_em: '2026-12-12T17:00:00Z', repetido: false };
      }
    } else {
      const c = await contextoClassroom();
      if (!c || c.sessao.perfil !== 'direcao') return negar();
      const fatores = await c.cliente.auth.mfa.listFactors();
      const fator = fatores.data?.totp.find(f => f.status === 'verified');
      if (fatores.error || !fator) return negar();
      // A-32: 5 códigos por pessoa a cada 15 min. Passou do limite, espera e pede outro código.
      const chave = chaveOpaca('familia-totp', c.sessao.usuarioId);
      const espera = await reservarTentativa(chave, 5, 900);
      if (espera > 0) return Response.json({ erro: 'MUITAS_TENTATIVAS', mensagem: mensagemDeEspera(espera) }, { status: 429, headers: { ...headers, 'Retry-After': String(espera) } });
      const mfa = await verificarMfa(c.cliente, { fatorId: fator.id, codigo: p.codigo });
      if (mfa.erro) return responder({ erro: 'MFA_INVALIDO', mensagem: mfa.erro }, 403);
      await zerarTentativas(chave);
      // O JWT renovado pela verificação é usado pelo mesmo cliente. A RPC revalida escola, perfil e recência, e audita atomicamente.
      const r = p.acao === 'excluir'
        ? await c.cliente.rpc('lgpd_aluno_excluir', { p_aluno: p.aluno, p_nome: p.nome, p_pedido: p.pedido })
        : await c.cliente.rpc(p.acao === 'exportar' ? 'lgpd_aluno_exportar' : 'lgpd_aluno_excluir_previa', { p_aluno: p.aluno });
      if (r.error?.code === '42501') return negar();
      if (r.error?.code === '22023') return r.error.message.includes('nome') ? nomeErrado()
        : responder({ erro: 'PEDIDO_REPETIDO', mensagem: 'Este pedido já foi usado. Recarregue a página.' }, 409);
      // Tabela nova sem destino na 0093: o banco para a exclusão inteira.
      if (r.error?.code === 'P0001') return responder({ erro: 'EXCLUSAO_BLOQUEADA', mensagem: 'A exclusão está bloqueada. Avise o suporte da Crânios.' }, 409);
      if (r.error) throw new Error('consulta');
      dados = r.data;
    }
    if (p.acao === 'previa') return responder({ previa: Previa.parse(dados) });
    if (p.acao === 'excluir') { const resultado = Exclusao.parse(dados); return responder({ resultado, html: arquivoExclusaoHtml(resultado) }); }
    const exportacao = Exportacao.parse(dados);
    return responder({ html: arquivoHtml(exportacao), json: JSON.stringify(exportacao, null, 2) });
  } catch { return responder({ erro: 'INDISPONIVEL', mensagem: 'Não foi possível consultar. Tente novamente.' }, 503); }
}
