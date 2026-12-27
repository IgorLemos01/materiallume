import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { cookies } from 'next/headers';
import { cookieSenhaInicial, seloInicial, permiteSenhaInicial, senhaJaDefinida } from '../../../../lib/convites/senha-inicial';
import { configuracao } from '../../../../lib/convites/servico';
import { opcoesCookieSessao } from '../../../../lib/sessao/cookies';
import { criarClienteServidor } from '../../../../lib/sessao/servidor';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { recusarPedidoCruzado } from '../../../../lib/sessao/origem';
import { criarServico } from '../../../../lib/convites/servico';
import { lerTodas } from '../../../../lib/leitura/paginas';
import { reservarAceite } from '../../../../lib/convites/limite-aceite';
import { mensagemDeEspera } from '../../../../lib/seguranca/limites';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const json = (v: unknown, status = 200) => NextResponse.json(v, { status, headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
const Token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const Confirmar = z.strictObject({ token: Token, tokenHash: z.string().min(16).max(2048), tipo: z.enum(['invite', 'magiclink']) });
const Aceite = z.strictObject({ token: Token, chaveIdempotencia: z.uuid(), nome: z.string().trim().min(1).max(120), senha: z.string().min(12).max(200).optional() });

export async function POST(request: NextRequest, { params }: { params: Promise<{ acao: string }> }) {
  const recusa = recusarPedidoCruzado(request);
  if (recusa) return json({ erro: recusa.erro }, recusa.status);
  const usuario = await criarClienteServidor();
  const s = usuario && criarServico(usuario);
  if (!usuario || !s) return json({ erro: 'Convites ainda não disponíveis. Peça ajuda à escola.' }, 503);
  const { acao } = await params;
  const corpo: unknown = await request.json().catch(() => null);
  try {
    if (acao === 'conferir') {
      const p = z.strictObject({ token: Token }).safeParse(corpo);
      if (!p.success) return json({ erro: 'Link inválido. Peça outro convite à escola.' }, 400);
      const r = await s.regras.conferir(p.data.token);
      if (!r.ok) return json({ erro: r.codigo === 'temporariamente_indisponivel' ? 'Convites ainda não disponíveis.' : 'Link vencido, usado ou cancelado. Peça outro convite à escola.' }, 400);
      const escola = r.convite.escolaId ? await s.servico.from('escolas').select('nome').eq('id', r.convite.escolaId).single() : null;
      return json({ convite: { ...r.convite, escola: escola?.data?.nome ?? 'Rede de ensino' } });
    }
    if (acao === 'confirmar') {
      const p = Confirmar.safeParse(corpo);
      if (!p.success) return json({ erro: 'Link inválido. Peça outro convite.' }, 400);
      const convite = await s.regras.conferir(p.data.token);
      if (!convite.ok) return json({ erro: 'Link vencido, usado ou cancelado. Peça outro convite.' }, 400);
      const r = await usuario.auth.verifyOtp({ token_hash: p.data.tokenHash, type: p.data.tipo });
      if (r.error || !r.data.user) return json({ erro: 'Link inválido ou já usado. Peça outro convite.' }, 401);
      const armazem = await cookies();
      if (p.data.tipo === 'invite') armazem.set(cookieSenhaInicial, seloInicial(r.data.user.id, convite.convite.id, configuracao()!.segredo), { httpOnly: true, secure: true, sameSite: 'strict', path: '/api/convites', maxAge: 900 });
      else armazem.delete({ name: cookieSenhaInicial, path: '/api/convites' });
      // A identidade é confirmada novamente contra o destinatário no aceite transacional.
      return json({ confirmado: true, nova: p.data.tipo === 'invite' });
    }
    if (acao === 'aceitar') {
      const p = Aceite.safeParse(corpo);
      if (!p.success) return json({ erro: 'Informe seu nome e uma senha de 12 a 200 caracteres, se solicitada.' }, 400);
      // A-36: limite por convite e, com proxy confiável, por rede de origem. Nunca um balde para todos.
      const espera = await reservarAceite(p.data.token, request.headers);
      if (espera > 0) return json({ erro: mensagemDeEspera(espera) }, 429);
      const identidade = await usuario.auth.getUser();
      const pessoa = identidade.data.user;
      if (identidade.error || !pessoa) return json({ erro: 'Confirme primeiro o link recebido por e-mail.' }, 401);
      // Confere o destinatário antes de alterar qualquer atributo da conta.
      const { createHash } = await import('node:crypto');
      const { ConvitesSupabase } = await import('../../../../../../packages/server/src/convites/supabase');
      const repo = new ConvitesSupabase({ usuario, servico: s.servico });
      const resumo = createHash('sha256').update(p.data.token).digest('hex');
      const c = await repo.conferir(resumo);
      const destino = c?.perfil === 'professor' ? '/professor' : '/conta/seguranca';
      if (c?.estado === 'aceito') {
        const repeticao = await repo.aceitar({ resumoToken: resumo, pessoaId: pessoa.id, email: pessoa.email ?? '', chaveIdempotencia: p.data.chaveIdempotencia });
        if ('codigo' in repeticao || !repeticao.vinculo) return json({ erro: 'Convite indisponível para esta conta.' }, 403);
        (await cookies()).set('lume-vinculo', repeticao.vinculo, opcoesCookieSessao());
        return json({ aceito: true, destino });
      }
      if (!c || c.estado !== 'pendente' || !c.email || c.email.toLowerCase() !== pessoa.email?.toLowerCase()) return json({ erro: 'Este convite não está disponível para esta conta.' }, 403);
      const armazem = await cookies();
      const inicial = permiteSenhaInicial(armazem.get(cookieSenhaInicial)?.value, pessoa.id, c.id, configuracao()!.segredo);
      if (p.data.senha && !inicial) return json({ erro: 'Conta existente: use sua senha atual. O convite não troca a senha.' }, 400);
      const definida = inicial && senhaJaDefinida(armazem.get(cookieSenhaInicial)?.value);
      if (inicial && !definida && !p.data.senha) return json({ erro: 'Defina uma senha de 12 a 200 caracteres.' }, 400);
      if (p.data.senha && !definida) {
        const senha = await usuario.auth.updateUser({ password: p.data.senha });
        if (senha.error) return json({ erro: 'Não foi possível definir a senha. Tente novamente.' }, 503);
        armazem.set(cookieSenhaInicial, seloInicial(pessoa.id, c.id, configuracao()!.segredo, Date.now(), true), { httpOnly: true, secure: true, sameSite: 'strict', path: '/api/convites', maxAge: 900 });
      }
      const nome = await usuario.auth.updateUser({ data: { nome: p.data.nome } });
      if (nome.error) return json({ erro: 'Não foi possível guardar seu nome. Tente novamente.' }, 503);
      const r = await repo.aceitar({ resumoToken: resumo, pessoaId: pessoa.id, email: pessoa.email ?? '', chaveIdempotencia: p.data.chaveIdempotencia });
      if ('codigo' in r) return json({ erro: 'Não foi possível aceitar este convite. Tente novamente ou peça ajuda à escola.' }, 400);
      if (!r.vinculo) return json({ erro: 'Vínculo indisponível. Peça ajuda à escola.' }, 503);
      armazem.set('lume-vinculo', r.vinculo, opcoesCookieSessao());
      armazem.delete({ name: cookieSenhaInicial, path: '/api/convites' });
      return json({ aceito: true, destino });
    }
    if (!['solicitar', 'cancelar'].includes(acao)) return json({ erro: 'Ação inválida.' }, 404);
    const ctx = await contextoClassroom();
    if (!ctx) return json({ erro: 'Entre como direção ou secretaria e confirme o segundo fator.' }, 403);
    const escolas = await lerTodas<{ id: string }>((i, f) => ctx.cliente.rpc('escolas_geridas_lista', {}, { count: 'exact' }).order('id').range(i, f), e => e.id);
    const ator = { pessoaId: ctx.sessao.usuarioId, perfil: ctx.sessao.perfil, segundoFator: true,
      escolaIds: ctx.sessao.perfil === 'direcao' ? escolas.map(e => e.id) : [], escolasGeridas: escolas.map(e => e.id) };
    const r = acao === 'solicitar' ? await s.regras.solicitar(corpo, ator) : await s.regras.cancelar(corpo, ator);
    if (!r.ok) return json({ erro: r.codigo === 'temporariamente_indisponivel' ? 'Convites ainda não disponíveis. Tente mais tarde.'
      : r.codigo === 'limite_excedido' ? 'Limite de envios atingido. Tente de novo mais tarde.'
      : 'Não foi possível concluir. Confira o acesso e os dados.' }, r.codigo === 'limite_excedido' ? 429 : 400);
    return json('resposta' in r ? r.resposta : { estado: r.estado });
  } catch { return json({ erro: 'Não foi possível concluir agora. Tente novamente.' }, 503); }
}
