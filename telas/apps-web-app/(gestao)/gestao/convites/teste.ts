import { cookies } from 'next/headers';
import { cookieSessaoTeste, lerContextoTeste, modoTesteAtivo } from '../../../../lib/sessao-teste';
import type { Dados } from './dados';
const id = (n: number) => `79000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
export async function carregarTeste(escola?: string): Promise<Dados | null> {
  if (!modoTesteAtivo()) throw new Error('Teste indisponível');
  const ctx = lerContextoTeste((await cookies()).get(cookieSessaoTeste)?.value);
  if (!ctx || ctx.perfil !== 'direcao' || (escola && escola !== id(1))) return null;
  if (ctx.cenario === 'tristeza') throw new Error('Falha artificial');
  return { escolas: [{ id:id(1), nome:'Escola de demonstração' }], escolaId:id(1), perfil:'professor', fuso:'America/Sao_Paulo', turmas:[{id:id(2), nome:'Turma de demonstração'}], convites:ctx.cenario === 'isolamento' ? [] : [{ id:id(3), email:'professor@example.invalid', perfil:'professor', estado:'pendente', expira_em:'2026-12-15T12:00:00Z', criado_em:'2026-12-13T12:00:00Z', lotacoes:[{turmaId:id(2),componente:'Matemática'}], pode_cancelar:true }], indisponivel:ctx.cenario === 'ausente' };
}
