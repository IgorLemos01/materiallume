import { agregarIndicadores } from './dominio';
import { cookies } from 'next/headers';
import { criarClienteServidor, obterSessao } from '../../../../lib/sessao/servidor';
import { modoTesteAtivo, cookieSessaoTeste, lerContextoTeste } from '../../../../lib/sessao-teste';
import { ProvasSupabase } from '../../../../../../packages/server/src/provas/supabase';
import { buscar } from '../biblioteca/dados';
import type { HabilidadeTurma, Recurso } from '../../../../../../packages/ia/src/index';

/** Mensagem própria para a tela; qualquer outro erro (banco, validação) vira texto genérico. */
class ErroTela extends Error {}
export const mensagemDe = (e: unknown, padrao: string) => (e instanceof ErroTela ? e.message : padrao);

export async function contexto() {
  const teste = modoTesteAtivo() ? lerContextoTeste((await cookies()).get(cookieSessaoTeste)?.value) : null;
  if (teste) {
    if (teste.perfil !== 'professor') throw new ErroTela('Você não tem acesso a este recurso.');
    return { turmas: [{ id: '00000000-0000-4000-8000-000000000001', nome: 'Turma de demonstração' }], cliente: null, teste };
  }
  if ((await obterSessao())?.perfil !== 'professor') throw new ErroTela('Você não tem acesso a este recurso.');
  const cliente = await criarClienteServidor();
  if (!cliente) throw new ErroTela('Conexão indisponível. Tente novamente.');
  const { data, error } = await cliente.from('turmas').select('id, nome').order('nome');
  if (error) throw new ErroTela('Não foi possível carregar as turmas.');
  return { turmas: data as { id: string; nome: string }[], cliente, teste: null };
}

export async function lerTurma(id: string) {
  const c = await contexto();
  const turma = c.turmas.find(t => t.id === id);
  if (!turma) throw new ErroTela('Você não tem acesso a esta turma.');
  const habilidades: HabilidadeTurma[] = c.cliente
    ? agregarIndicadores(await new ProvasSupabase(c.cliente).habilidadesDaTurma(id))
    : [{ codigo: 'EF06MA03', acerto: .5, alunos: 20 }];
  const catalogo: Recurso[] = [];
  if (c.cliente) for (const h of habilidades) {
    const itens = await buscar(c.cliente, { tipo: 'bncc', termo: h.codigo });
    for (const i of itens) if (!catalogo.some(r => r.id === i.id)) catalogo.push({ id: i.id, titulo: i.titulo, codigoBncc: h.codigo, tipo: 'biblioteca', url: i.url_origem });
  }
  return { turma, habilidades, catalogo };
}
