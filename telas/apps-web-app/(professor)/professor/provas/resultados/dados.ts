import { cookies } from 'next/headers';
import { escolherModo } from '../../../../../lib/sessao/modo';
import { cookieSessaoTeste, lerSessaoTeste } from '../../../../../lib/sessao-teste';
import { criarAdaptadorMemoria } from '../adaptador';
import { alunosDaTurma } from '../../aula/acoes';
import type { AlunoDaProva } from './linhas';
import { consultarProvas, type ResultadoProvas } from '../acoes';

/** O mesmo repositório de avaliações da revisão, autenticado e restrito às lotações. */
export async function carregarResultados(): Promise<ResultadoProvas> {
  if (escolherModo() !== 'memoria') return consultarProvas();
  if (lerSessaoTeste((await cookies()).get(cookieSessaoTeste)?.value) !== 'professor') {
    return { erro: 'Sem permissão. Entre com seu perfil de professor.' };
  }
  const revisoes = await criarAdaptadorMemoria().listar();
  return { dados: revisoes.map(r => ({ avaliacao: r.avaliacao, questoes: r.itens.map(i => i.questao), respostas: r.itens.map(i => i.resposta), notas: r.notas, alunos: [], ausentes: [], segundaChamada: {} })) };
}

/** Nomes da turma para o professor lançar a nota. Falha sobe: planilha com nome faltando seria pior que nenhuma. */
export async function alunosDaProva(turmaId: string): Promise<AlunoDaProva[] | undefined> {
  if (escolherModo() === 'memoria') return undefined;
  const r = await alunosDaTurma(turmaId);
  if (r.erro) throw new Error('alunos indisponíveis');
  return r.alunos;
}
