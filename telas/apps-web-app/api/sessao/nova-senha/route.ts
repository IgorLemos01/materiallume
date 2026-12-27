import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { createHmac } from 'node:crypto';
import { recusarPedidoCruzado } from '../../../../lib/sessao/origem';
import { verificarMfa } from '../../../../lib/sessao/mfa';
import { abrirRecuperacao, caminhoRecuperacao, chavePedido, configRecuperacao, cookieRecuperacao, criarClienteRecuperacao, identidadeRecuperacao, mensagemLinkUsado, NovaSenha, opcoesCookieRecuperacao, resselarRecuperacao, retomarRecuperacao, selarRecuperacao, TokenRecuperacao, trocarSenha, validadeRecuperacao } from '../../../../lib/sessao/senha';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const json = (dados: unknown, status = 200) => NextResponse.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });
const invalido = () => json({ erro: mensagemLinkUsado }, 401);
const trocasEmCurso = new Set<string>();
const trocas = new Map<string, { hash: string; alterada: boolean; concluida: boolean; ate: number }>();

// Troca de token explícita por POST: um scanner de e-mail não consome o link via GET.
// O cliente não grava cookies: a sessão de recuperação só existe dentro do selo cifrado,
// que o navegador guarda sem ler e só manda para esta rota. A sessão do app fica intacta.
export async function POST(request: NextRequest) {
  const recusa = recusarPedidoCruzado(request);
  if (recusa) return json({ erro: recusa.erro }, recusa.status);
  const config = configRecuperacao();
  const cliente = criarClienteRecuperacao();
  if (!config || !cliente) return json({ erro: 'Recuperação de senha ainda não disponível. Peça ajuda à escola.' }, 503);
  const corpo = TokenRecuperacao.safeParse(await request.json().catch(() => null));
  if (!corpo.success) return invalido();
  const resultado = await cliente.auth.verifyOtp({ token_hash: corpo.data.token, type: 'recovery' });
  const sessao = resultado.data.session;
  if (resultado.error || !sessao) return invalido();
  const identidade = await identidadeRecuperacao(cliente);
  if (!identidade) return invalido();
  const fatores = await cliente.auth.mfa.listFactors();
  if (fatores.error) return json({ erro: 'Não foi possível consultar o autenticador. Peça outro link e tente novamente.' }, 503);
  const selo = selarRecuperacao({ ...identidade, acesso: sessao.access_token, renovacao: sessao.refresh_token, ate: Date.now() + validadeRecuperacao * 1000 }, config.segredo);
  (await cookies()).set(cookieRecuperacao, selo, opcoesCookieRecuperacao());
  return json({ valido: true, exigeMfa: fatores.data.totp.some(fator => fator.status === 'verified') });
}

export async function PUT(request: NextRequest) {
  const recusa = recusarPedidoCruzado(request);
  if (recusa) return json({ erro: recusa.erro }, recusa.status);
  const config = configRecuperacao();
  const cliente = criarClienteRecuperacao();
  if (!config || !cliente) return json({ erro: 'Recuperação de senha ainda não disponível. Peça ajuda à escola.' }, 503);
  const corpo = NovaSenha.safeParse(await request.json().catch(() => null));
  if (!corpo.success) return json({ erro: 'Use uma senha com 12 a 200 caracteres.' }, 400);
  const chave = z.uuid().safeParse(request.headers.get('idempotency-key'));
  if (!chave.success) return json({ erro: 'Recarregue o link para tentar novamente.' }, 400);
  const armazem = await cookies();
  const apagar = () => armazem.delete({ name: cookieRecuperacao, path: caminhoRecuperacao });
  // Selo alterado, vencido ou com tokens de outra pessoa ou sessão: recusa e apaga.
  const selo = abrirRecuperacao(armazem.get(cookieRecuperacao)?.value, config.segredo);
  const identidade = selo && await retomarRecuperacao(cliente, selo);
  if (!selo || !identidade) { apagar(); return invalido(); }
  // Guarda os tokens atuais (após MFA ou renovação) para a repetição não pedir outro link.
  const guardar = async () => {
    const novo = await resselarRecuperacao(cliente, selo, config.segredo);
    if (novo) armazem.set(cookieRecuperacao, novo, { ...opcoesCookieRecuperacao(), maxAge: Math.max(1, Math.floor((selo.ate - Date.now()) / 1000)) });
  };
  if (trocasEmCurso.has(identidade.sessao)) return json({ erro: 'A troca já está em andamento. Aguarde.' }, 409);
  trocasEmCurso.add(identidade.sessao);
  try {
    const fatores = await cliente.auth.mfa.listFactors();
    if (fatores.error) return json({ erro: 'Não foi possível consultar o autenticador. Tente novamente.' }, 503);
    const fator = fatores.data.totp.find(item => item.status === 'verified');
    if (fator) {
      const nivel = await cliente.auth.mfa.getAuthenticatorAssuranceLevel();
      if (nivel.error) return json({ erro: 'Não foi possível confirmar a sessão. Tente novamente.' }, 503);
      if (nivel.data.currentLevel !== 'aal2') {
        if (!corpo.data.codigo) return json({ erro: 'Digite os seis números do aplicativo autenticador.', exigeMfa: true }, 403);
        const confirmado = await verificarMfa(cliente, { fatorId: fator.id, codigo: corpo.data.codigo });
        if ('erro' in confirmado) return json(confirmado, 403);
        await guardar();
      }
    }
    const agora = Date.now();
    for (const [id, valor] of trocas) if (valor.ate <= agora) trocas.delete(id);
    const id = chavePedido(identidade.sessao, chave.data);
    const hash = createHmac('sha256', config.segredo).update(corpo.data.senha).digest('hex');
    let estado = trocas.get(id);
    if (estado && estado.hash !== hash) return json({ erro: 'Esta tentativa já foi usada com outra senha. Tente novamente.' }, 409);
    if (!estado) {
      if (trocas.size >= 10000) return json({ erro: 'Não foi possível trocar a senha agora. Tente novamente.' }, 503);
      estado = { hash, alterada: false, concluida: false, ate: agora + validadeRecuperacao * 1000 };
      trocas.set(id, estado);
    }
    const resultado = await trocarSenha(cliente, corpo.data.senha, estado);
    if ('erro' in resultado) {
      if (resultado.linkUsado) { apagar(); return invalido(); }
      await guardar();
      return json(resultado, 503);
    }
    apagar();
    return json(resultado);
  } finally { trocasEmCurso.delete(identidade.sessao); }
}
