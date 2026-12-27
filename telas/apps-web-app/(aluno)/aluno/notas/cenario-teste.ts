import { cookies } from 'next/headers';
import { configSupabase } from '../../../../lib/sessao/modo';
import { cookieSessaoTeste, lerContextoTeste, modoTesteAtivo } from '../../../../lib/sessao-teste';
import type { FonteDetalhes } from './dados';

const NOTA = { avaliacao_id: '00000000-0000-4000-8000-000000002000', titulo: 'Prova sintética', disciplina: 'Matemática', data: '2026-12-12', valor: 7.5, peso_maximo: 10 };
const AUSENCIA = { avaliacao_id: '00000000-0000-4000-8000-000000002001', titulo: 'Prova não feita', disciplina: 'Matemática', data: '2026-12-12', peso_maximo: 10 };

// Somente sessão assinada, fora de produção e sem banco configurado.
export async function fonteTeste(): Promise<FonteDetalhes | null> {
  if (!modoTesteAtivo() || configSupabase()) return null;
  const contexto = lerContextoTeste((await cookies()).get(cookieSessaoTeste)?.value);
  if (contexto?.perfil !== 'aluno') return null;
  const cenario = contexto.cenario;
  return { rpc: async (nome) => {
    if (cenario === 'tristeza') return { error: { code: 'TESTE' }, data: null };
    if (nome === 'aluno_provas_ausentes') return { data: cenario === 'ausente' ? [AUSENCIA] : [], error: null };
    if (nome === 'aluno_nota_questoes') return { data: cenario === 'isolamento' || cenario === 'ausente' ? [] : [
      { numero: 1, tipo: 'objetiva', peso: 1, habilidade: 'EF06MA01', resposta: 'C', situacao: 'acertou' },
      { numero: 2, tipo: 'escrita', peso: 2, habilidade: null, resposta: 'Resposta sintética', situacao: 'em_conferencia' },
    ], error: null };
    if (nome === 'aluno_notas_publicadas_lista' || nome === 'aluno_notas_publicadas') {
      return { data: cenario === 'isolamento' || cenario === 'ausente' ? [] : [NOTA], error: null };
    }
    return { data: [], error: null };
  } };
}
