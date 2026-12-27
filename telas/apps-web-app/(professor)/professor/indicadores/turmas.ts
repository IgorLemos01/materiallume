import { cookies } from 'next/headers';
import { escolherModo } from '../../../../lib/sessao/modo';
import { criarClienteServidor, obterSessao } from '../../../../lib/sessao/servidor';
import { cookieSessaoTeste, lerSessaoTeste } from '../../../../lib/sessao-teste';
import { ESCOLA_TESTE, TURMA_TESTE } from '../../../../lib/sala/contexto';
import { turmasDaConsulta } from '../aula/dominio';
import { comAnoLetivo, type TurmaDaTela } from './dominio';

export const SEM_PERMISSAO = 'Sem permissão. Entre com seu perfil de professor.';
export const LISTA_INDISPONIVEL = 'Não foi possível carregar suas turmas. Tente novamente.';

/** Duas turmas fictícias só para o modo de teste (LUME_E2E=1) exercitar a escolha. */
const TURMAS_DE_DEMONSTRACAO: TurmaDaTela[] = [
  { id: TURMA_TESTE, escolaId: ESCOLA_TESTE, nome: 'Turma de demonstração', anoLetivo: 2026 },
  { id: '00000000-0000-4000-8000-0000000000b2', escolaId: ESCOLA_TESTE, nome: 'Turma de demonstração 2', anoLetivo: 2026 },
];

/** Lista do professor autenticado. Falha de leitura nunca vira lista vazia. */
export async function carregarTurmas(): Promise<{ turmas: TurmaDaTela[]; erro?: string }> {
  try {
    if (escolherModo() === 'memoria') {
      if (lerSessaoTeste((await cookies()).get(cookieSessaoTeste)?.value) !== 'professor') {
        return { turmas: [], erro: SEM_PERMISSAO };
      }
      return { turmas: TURMAS_DE_DEMONSTRACAO };
    }
    const sessao = await obterSessao();
    if (!sessao || sessao.perfil !== 'professor') return { turmas: [], erro: SEM_PERMISSAO };
    const cliente = await criarClienteServidor();
    if (!cliente) return { turmas: [], erro: LISTA_INDISPONIVEL };
    // Mesma leitura da chamada e da aula: `turmas` com RLS, que só devolve lotação vigente.
    const resposta = await cliente.from('turmas').select('id, escola_id, nome, ano_letivo').order('nome');
    return { turmas: comAnoLetivo(turmasDaConsulta(resposta), resposta.data) };
  } catch {
    return { turmas: [], erro: LISTA_INDISPONIVEL };
  }
}
