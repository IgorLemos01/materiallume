import { ipDaRequisicao } from '../../../../lib/seguranca/ip';
import { chaveOpaca, esperaDeTentativa, mensagemDeEspera, registrarTentativa, reservarTentativa, zerarTentativas } from '../../../../lib/seguranca/limites';
import { cookieAparelhoLogin, emitirAparelhoLogin, lerAparelhoLogin, opcoesCookieAparelhoLogin, segredoDoAparelhoLogin } from '../../../../lib/seguranca/aparelho-login';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { cookies } from 'next/headers';
import { criarClienteServidor } from '../../../../lib/sessao/servidor';
import { lerSessao } from '../../../../lib/sessao/ler';
import { destinoDoPerfil } from '../../../../lib/sessao/rotas';
import { recusarPedidoCruzado } from '../../../../lib/sessao/origem';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Entrada = z.object({ email: z.string().email().max(254), senha: z.string().min(1).max(200) });
// A-31. 8 senhas erradas por e-mail e 60 por origem em 15 min. A origem tem folga porque uma escola inteira
// pode sair pelo mesmo endereço; o e-mail é por pessoa. Só erro conta na origem; login certo zera o e-mail.
const LIMITE_LOGIN = { email: 8, origem: 60, janelaS: 900 } as const;
const json = (dados: unknown, status = 200) => NextResponse.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: NextRequest) {
  const recusa = recusarPedidoCruzado(request);
  if (recusa) return json({ erro: recusa.erro }, recusa.status);
  const cliente = await criarClienteServidor();
  if (!cliente) return json({ erro: 'Entrada indisponível neste ambiente.' }, 404);
  const corpo = Entrada.safeParse(await request.json().catch(() => null));
  if (!corpo.success) return json({ erro: 'Confira e-mail e senha.' }, 400);
  const ip = ipDaRequisicao(request.headers);
  const emailNormal = corpo.data.email.trim().toLowerCase();
  const segredo = segredoDoAparelhoLogin();
  const armazem = await cookies();
  // Aparelho conhecido para este e-mail usa contador próprio e não é barrado pelo contador do e-mail.
  const aparelho = lerAparelhoLogin(armazem.get(cookieAparelhoLogin)?.value, emailNormal, segredo);
  const chaveEmail = aparelho ? chaveOpaca('login-aparelho', aparelho) : chaveOpaca('login-email', emailNormal);
  const chaveOrigem = ip ? chaveOpaca('login-origem', ip) : null;
  // Mesma resposta exista a conta ou não: o limite conta toda tentativa errada.
  const espera = Math.max(
    await reservarTentativa(chaveEmail, LIMITE_LOGIN.email, LIMITE_LOGIN.janelaS),
    chaveOrigem ? await esperaDeTentativa(chaveOrigem, LIMITE_LOGIN.origem, LIMITE_LOGIN.janelaS) : 0,
  );
  if (espera > 0) return NextResponse.json({ erro: mensagemDeEspera(espera) }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(espera) } });
  const { error } = await cliente.auth.signInWithPassword({ email: corpo.data.email, password: corpo.data.senha });
  if (error) {
    if (chaveOrigem) await registrarTentativa(chaveOrigem, LIMITE_LOGIN.janelaS);
    return json({ erro: 'E-mail ou senha incorretos.' }, 401);
  }
  await zerarTentativas(chaveEmail);
  armazem.delete('lume-vinculo');
  if (segredo) armazem.set(cookieAparelhoLogin, emitirAparelhoLogin(emailNormal, segredo, aparelho ?? undefined).valor, opcoesCookieAparelhoLogin);
  const sessao = await lerSessao(cliente);
  if (!sessao) { await cliente.auth.signOut(); return json({ erro: 'Sem vínculo com uma escola.' }, 403); }
  return json({ destino: destinoDoPerfil(sessao.perfil) });
}
