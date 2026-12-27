'use server';

import { criarClienteServidor } from '../../../lib/sessao/servidor';
import { lerSessao } from '../../../lib/sessao/ler';
import { destinoDoPerfil } from '../../../lib/sessao/rotas';
import { iniciarCadastroMfa, verificarMfa } from '../../../lib/sessao/mfa';
import { registrarCodigosRecuperacao, consumirCodigoRecuperacao, redefinirSegundoFator } from '../../../lib/sessao/recuperacao';
import { z } from 'zod';

export async function cadastrarAutenticador() {
  const cliente = await criarClienteServidor();
  if (!cliente || !await lerSessao(cliente)) return { erro: 'Entre novamente para continuar.' };
  return iniciarCadastroMfa(cliente);
}

export async function confirmarCodigo(entrada: unknown) {
  const cliente = await criarClienteServidor();
  const sessao = cliente ? await lerSessao(cliente) : null;
  if (!cliente || !sessao) return { erro: 'Entre novamente para continuar.' };
  const resultado = await verificarMfa(cliente, entrada);
  if (resultado.erro) return { erro: resultado.erro };
  const fator = z.object({ fatorId: z.uuid() }).parse(entrada);
  const recuperacao = await registrarCodigosRecuperacao(cliente, fator.fatorId);
  if (recuperacao.erro) return { erro: recuperacao.erro };
  return { destino: destinoDoPerfil(sessao.perfil), codigos: recuperacao.codigos };
}

export async function recuperarConta(entrada: unknown) {
  const cliente = await criarClienteServidor();
  if (!cliente || !await lerSessao(cliente)) return { erro: 'Entre novamente para continuar.' };
  return consumirCodigoRecuperacao(cliente, entrada);
}

export async function redefinirConta(entrada: unknown) {
  const cliente = await criarClienteServidor();
  const sessao = cliente ? await lerSessao(cliente) : null;
  if (!cliente || sessao?.perfil !== 'admin_cranios') return { erro: 'Acesso indisponível.' };
  // RPC repete a autorização no banco e exige aal2, mesmo para chamadas diretas.
  return redefinirSegundoFator(cliente, entrada);
}
