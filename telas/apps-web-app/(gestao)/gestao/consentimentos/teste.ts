// Adaptador só para o servidor de desenvolvimento E2E. Não é carregado no caminho de produção.
import { cookies } from 'next/headers';
import { cookieSessaoTeste, lerSessaoTeste, modoTesteAtivo } from '../../../../lib/sessao-teste';
import { type Aluno, type PedidoSchema } from './modelo';
import type { z } from 'zod';
export const TURMA = '00000000-0000-4000-8000-000000000100';
const ALUNO = '00000000-0000-4000-8000-000000000001';
const processo = globalThis as typeof globalThis & { __consentimentosTeste?: Map<string, Aluno[]> };
export async function dadosTeste(): Promise<{ turmas: { id: string; nome: string; ano_letivo: number }[]; turmaId: string; alunos: Aluno[] } | null> {
  if (!modoTesteAtivo()) throw new Error('Teste indisponível');
  const token = (await cookies()).get(cookieSessaoTeste)?.value;
  if (!token || lerSessaoTeste(token) !== 'direcao') return null;
  const mapa = processo.__consentimentosTeste ??= new Map();
  // Limita memória do servidor de testes. Cada sessão tem seu próprio conjunto.
  if (mapa.size > 100) mapa.clear();
  if (!mapa.has(token)) mapa.set(token, [{ id: ALUNO, nome: 'Estudante 0001', matricula: 'DEMO-001', historico: [] }]);
  return { turmas: [{ id: TURMA, nome: 'Turma de demonstração', ano_letivo: 2026 }], turmaId: TURMA, alunos: mapa.get(token)! };
}
export async function gravarTeste(p: z.infer<typeof PedidoSchema>) {
  const dados = await dadosTeste();
  const aluno = dados?.alunos.find(a => a.id === p.alunoId);
  if (!aluno) throw new Error('Sem permissão');
  if (p.acao === 'registrar') {
    if (!aluno.historico.some(c => c.id === p.id)) aluno.historico.push({ id: p.id, alunoId: p.alunoId, registradoPor: ALUNO, versaoTermo: p.versaoTermo, finalidades: p.finalidades, concedidoEm: `${p.data}T03:00:00Z` });
  } else {
    const c = aluno.historico.find(c => c.id === p.id);
    if (!c) throw new Error('Registro não encontrado');
    c.revogadoEm ??= new Date().toISOString();
  }
}
