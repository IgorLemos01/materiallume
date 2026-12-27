import { lerTodas } from '../../../../lib/leitura/paginas';
import { alunosAusentesDoCsv } from '../../../../../../packages/server/src/importador';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { resolverEscopo, type ClienteEscopo } from '../../../../lib/importar/escopo';
import { clienteEscopoTeste } from '../../../../lib/importar/opcoes';

export type AlunoAusente = { id: string; matricula: string; nome: string };
export type ComparacaoAusentes = { alunos: AlunoAusente[] } | { indisponivel: true };

/** A sessão e o escopo são revalidados; nunca usa service_role nem grava alunos. */
export async function consultarAusentes(escolaId: string, anoLetivo: string, csv: string): Promise<ComparacaoAusentes> {
  try {
    if (modoTesteAtivo()) {
      await resolverEscopo(clienteEscopoTeste(), escolaId, anoLetivo);
      return { alunos: alunosAusentesDoCsv(csv, [
        { id: '00000000-0000-4000-8000-000000000003', matricula: 'EX-AUSENTE', nome: 'Estudante de demonstração' },
      ]) };
    }
    const contexto = await contextoClassroom();
    if (!contexto) return { indisponivel: true };
    await resolverEscopo(contexto.cliente as unknown as ClienteEscopo, escolaId, anoLetivo);
    const ativos = await lerTodas<AlunoAusente>(async (inicio, fim) => {
      const pagina = await contexto.cliente.rpc('gestao_alunos_ativos', { p_escola: escolaId }, { count: 'exact' })
        .order('id').range(inicio, fim);
      // Só usa a comparação antiga se a coluna também não existe: cache de RPC atrasado
      // num banco já migrado não pode fazer aluno encerrado parecer ativo.
      if (pagina.error && ['PGRST202', '42883'].includes(pagina.error.code)) {
        const versao = await contexto.cliente.from('matriculas').select('ate').limit(1);
        if (versao.error?.code !== '42703') throw new Error('vigencia_indisponivel');
        return contexto.cliente.from('alunos').select('id, matricula, nome', { count: 'exact' })
          .eq('escola_id', escolaId).eq('ativo', true).order('id').range(inicio, fim);
      }
      return pagina;
    }, aluno => aluno.id);
    return { alunos: alunosAusentesDoCsv(csv, ativos) };
  } catch {
    // Falha de leitura não vira uma falsa contagem zero e não impede a importação.
    return { indisponivel: true };
  }
}
