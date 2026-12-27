'use server';
import { acessoClassroom, contextoClassroom } from '../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { mensagemDeEscopo, resolverEscopo, type ClienteEscopo } from '../../../../lib/importar/escopo';
import { clienteEscopoTeste } from '../../../../lib/importar/opcoes';
import type { ClienteRpcImportacao } from '../../../../lib/importar/repositorio-supabase';
import {
  ErroGoogleNaoConectado,
  ErroGoogleResposta,
  criarClienteClassroomGoogle,
  googleConfigurado,
  obterTokenGoogle,
} from '../../../../lib/classroom/google';
import { executarEtapa, type EstadoImportacao } from '../../../../lib/classroom/execucao';

export type Estado = EstadoImportacao;

const SEM_PERMISSAO = 'Sem permissão. Entre com a direção ou a secretaria e confirme a autenticação em duas etapas.';

export async function executar(_anterior: Estado, form: FormData): Promise<Estado> {
  try {
    if (modoTesteAtivo()) {
      if (!await acessoClassroom()) return { fase: 'erro', mensagem: SEM_PERMISSAO };
      const { clienteClassroomTeste, clienteRpcTeste } = await import('../../../../lib/classroom/teste');
      return await executarEtapa(form, {
        clienteGoogle: clienteClassroomTeste(),
        clienteSupabase: clienteRpcTeste(),
        ...await resolverEscopo(clienteEscopoTeste(), form.get('escolaId'), form.get('anoLetivo')),
      });
    }

    if (!googleConfigurado()) return { fase: 'erro', mensagem: 'A conexão com o Google ainda não foi configurada.' };
    const contexto = await contextoClassroom();
    if (!contexto) return { fase: 'erro', mensagem: SEM_PERMISSAO };

    // Regra única (lib/importar/escopo.ts): escola da lista da sessão e ano corrente/seguinte, revalidados aqui.
    const escopo = await resolverEscopo(contexto.cliente as unknown as ClienteEscopo, form.get('escolaId'), form.get('anoLetivo'));

    const token = await obterTokenGoogle(contexto.cliente);
    return await executarEtapa(form, {
      clienteGoogle: criarClienteClassroomGoogle(token),
      clienteSupabase: contexto.cliente as unknown as ClienteRpcImportacao,
      ...escopo,
    });
  } catch (erro) {
    const doEscopo = mensagemDeEscopo(erro);
    if (doEscopo) return { fase: 'erro', mensagem: doEscopo };
    if (erro instanceof ErroGoogleNaoConectado) {
      return { fase: 'erro', mensagem: 'Conecte sua conta Google novamente para importar a turma.' };
    }
    if (erro instanceof ErroGoogleResposta) {
      return { fase: 'erro', mensagem: 'Não foi possível consultar os dados da escola. Tente novamente.' };
    }
    return { fase: 'erro', mensagem: 'Não foi possível concluir a importação. Tente novamente.' };
  }
}
