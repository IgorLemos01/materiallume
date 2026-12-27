'use server';
import { revalidatePath } from 'next/cache';
import { acessoClassroom, contextoClassroom } from '../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { Pedido, mensagemErro, type Estado, Alunos } from './modelo';
export async function salvar(_anterior: Estado, form: FormData): Promise<Estado> {
  if (!await acessoClassroom()) return { mensagem: mensagemErro('42501') };
  const pedido = Pedido.safeParse(Object.fromEntries(form));
  if (!pedido.success) return { mensagem: 'Confira os campos e a data DD/MM/AAAA. Marque a confirmação.' };
  const p = pedido.data;
  try {
    if (modoTesteAtivo()) await (await import('./teste')).salvarTeste(p);
    else {
      const contexto = await contextoClassroom();
      if (!contexto) return { mensagem: mensagemErro('42501') };
      // Revalida a associação matrícula/turma no banco; nomes e escopos do formulário não autorizam nada.
      const lista = await contexto.cliente.rpc('gestao_matriculas_lista', { p_turma: p.turma });
      if (lista.error) return { mensagem: mensagemErro(lista.error.code) };
      const alvo = Alunos.parse(lista.data).find(m => m.id === p.id);
      if (!alvo || alvo.situacao !== 'ativa') return { mensagem: mensagemErro('42501') };
      if (p.acao === 'encerrar' && p.data < alvo.desde) return { mensagem: 'A data de encerramento não pode ser anterior ao início da matrícula.' };
      const resposta = p.acao === 'encerrar'
        ? await contexto.cliente.rpc('matricula_encerrar', { p_matricula: p.id, p_data: p.data, p_motivo: p.motivo, p_pedido: p.pedido })
        : await contexto.cliente.rpc('matricula_reabrir', { p_matricula: p.id, p_fim_esperado: p.fim, p_pedido: p.pedido });
      if (resposta.error) return { mensagem: mensagemErro(resposta.error.code) };
    }
    for (const rota of ['/gestao/matriculas', '/gestao/consentimentos', '/gestao', '/professor/aula', '/professor/chamada', '/professor/provas/nova', '/professor/indicadores', '/gestao/indicadores']) revalidatePath(rota);
    return { sucesso: true, mensagem: p.acao === 'encerrar' ? 'Encerramento registrado. Se o aluno está em aula aberta, continua até o fim daquela aula.' : 'Matrícula reaberta. O encerramento foi desfeito e ficou registrado na auditoria.' };
  } catch { return { mensagem: mensagemErro() }; }
}
