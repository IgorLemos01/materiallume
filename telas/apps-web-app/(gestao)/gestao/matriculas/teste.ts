// Dublê isolado por cookie do navegador, importado somente em LUME_E2E fora de produção.
import { cookies } from 'next/headers';
import { cookieSessaoTeste, lerContextoTeste, modoTesteAtivo } from '../../../../lib/sessao-teste';
import { hojeEmSaoPaulo } from '../../../../lib/importar/escopo';
import { type Matricula, Pedido } from './modelo';
import { z } from 'zod';
export const TURMA = '64000000-0000-4000-8000-000000000001';
const ID = '64000000-0000-4000-8000-000000000002';
const cookie = 'lume_e2e_matricula';
async function contexto() {
  if (!modoTesteAtivo()) throw new Error('Teste indisponível');
  const c = lerContextoTeste((await cookies()).get(cookieSessaoTeste)?.value);
  if (c?.perfil !== 'direcao') throw new Error('Sem permissão');
  return c;
}
export async function carregarTeste(turma?: string) {
  const c = await contexto();
  if (turma && turma !== TURMA) throw new Error('Turma indisponível');
  const gravado = (await cookies()).get(cookie)?.value;
  const estado = gravado ? JSON.parse(gravado) : { ate: null, motivo: null };
  const aluno: Matricula = { id: ID, alunoId: ID, nome: 'Estudante de demonstração', matricula: 'EX-001', desde: '2026-01-01', situacao: 'ativa', hoje: hojeEmSaoPaulo(), ...estado };
  return { turmas: [{ id: TURMA, nome: 'Escola de demonstração · Turma exemplo · 2026' }], turma: turma ?? '',
    alunos: turma && c.cenario !== 'isolamento' ? [aluno] : [], indisponivel: c.cenario === 'tristeza' };
}
export async function salvarTeste(p: z.infer<typeof Pedido>) {
  await contexto();
  if (p.turma !== TURMA || p.id !== ID) throw new Error('Sem permissão');
  if (p.acao === 'encerrar' && p.data < '2026-01-01') throw new Error('Data anterior ao início');
  (await cookies()).set(cookie, JSON.stringify(p.acao === 'encerrar' ? { ate: p.data, motivo: p.motivo } : { ate: null, motivo: null }), { httpOnly: true, sameSite: 'strict', path: '/gestao/matriculas' });
}
