'use server';
import { cookies } from 'next/headers';
import { criarClienteServidor, obterSessao } from '../../../../lib/sessao/servidor';
import { escolherModo } from '../../../../lib/sessao/modo';
import { TecnicoSchema, mascarar, type Resultado, type Responsavel } from './modelo';

const memoria = () => process.env.LUME_INCIDENTES_E2E === '1' && escolherModo() === 'memoria';
async function lerMemoria(): Promise<Responsavel[]> {
  try { return JSON.parse((await cookies()).get('incidentes-e2e')?.value ?? '[]'); } catch { return []; }
}
export async function carregar(): Promise<Resultado> {
  if (memoria()) return { estado: 'pronto', comandante: true, lista: await lerMemoria() };
  try {
    const sessao = await obterSessao();
    if (sessao?.perfil !== 'admin_cranios') return { estado: 'sem-permissao' };
    const db = await criarClienteServidor();
    if (!db) return { estado: 'erro' };
    const lista: Responsavel[] = [];
    let comandante = false;
    for (let inicio = 0; ; inicio += 500) {
      const { data, error } = await db.from('incidente_responsaveis')
        .select('id,tipo,papel,rotulo,canal,contato,ordem,ativo,pessoa_id').order('papel').order('ordem').order('id').range(inicio, inicio + 499);
      if (error) return { estado: 'erro' };
      for (const r of data ?? []) {
        if (r.ativo && r.papel === 'comandante' && r.pessoa_id === sessao.usuarioId) comandante = true;
        lista.push({ id: r.id, tipo: r.tipo, papel: r.papel, rotulo: r.rotulo, canal: r.canal, contatoMascarado: mascarar(r.contato), ordem: r.ordem, ativo: r.ativo });
      }
      if (!data || data.length < 500) break;
    }
    return { estado: 'pronto', comandante, lista };
  } catch { return { estado: 'erro' }; }
}
export async function salvar(entrada: unknown): Promise<string | null> {
  const dados = TecnicoSchema.safeParse(entrada);
  if (!dados.success) return 'Confira os campos. Ordem de 1 a 99; pessoa exige UUID da conta; agente exige referência e canal Paperclip.';
  const v = dados.data;
  try {
    const acesso = await carregar();
    if (acesso.estado !== 'pronto' || !acesso.comandante) return 'Somente o Comandante pode cadastrar técnicos.';
    if (memoria()) {
      if (acesso.lista.some(r => r.id === v.id && r.papel !== 'tecnico')) return 'Cadastro não permitido.';
      if (acesso.lista.some(r => r.id !== v.id && r.ativo && r.papel === 'tecnico' && r.ordem === v.ordem)) return 'Esta ordem já está em uso.';
      const lista = acesso.lista.filter(r => r.id !== v.id);
      lista.push({ id: v.id, tipo: v.tipo, papel: 'tecnico', rotulo: v.rotulo, canal: v.canal, contatoMascarado: mascarar(v.contato), ordem: v.ordem, ativo: true });
      (await cookies()).set('incidentes-e2e', JSON.stringify(lista), { httpOnly: true, sameSite: 'strict', path: '/gestao/incidentes' });
      return null;
    }
    // UUID estável permite repetir a mesma solicitação sem duplicar o cadastro.
    if (acesso.lista.some(r => r.id === v.id && r.papel !== 'tecnico')) return 'Cadastro não permitido.';
    const db = await criarClienteServidor();
    if (!db) return 'Não foi possível salvar.';
    const { error } = await db.rpc('incidente_responsavel_salvar', { p_id: v.id, p_tipo: v.tipo, p_papel: 'tecnico', p_rotulo: v.rotulo, p_pessoa: v.pessoa || null, p_agente: v.agente || null, p_canal: v.canal, p_contato: v.contato, p_ordem: v.ordem, p_ativo: true });
    return error ? 'Não foi possível salvar. Confira a ordem e sua permissão.' : null;
  } catch { return 'Não foi possível salvar. Tente novamente.'; }
}
export async function desativar(id: string): Promise<string | null> {
  try {
    const acesso = await carregar();
    if (acesso.estado !== 'pronto' || !acesso.comandante || !acesso.lista.some(r => r.id === id && r.papel === 'tecnico')) return 'Operação não permitida.';
    if (memoria()) {
      (await cookies()).set('incidentes-e2e', JSON.stringify(acesso.lista.map(r => r.id === id ? { ...r, ativo: false } : r)), { httpOnly: true, sameSite: 'strict', path: '/gestao/incidentes' });
      return null;
    }
    const db = await criarClienteServidor();
    if (!db) return 'Não foi possível desativar.';
    const { data: r, error } = await db.from('incidente_responsaveis').select('*').eq('id', id).eq('papel', 'tecnico').single();
    if (error || !r) return 'Não foi possível desativar.';
    const resultado = await db.rpc('incidente_responsavel_salvar', { p_id: r.id, p_tipo: r.tipo, p_papel: r.papel, p_rotulo: r.rotulo, p_pessoa: r.pessoa_id, p_agente: r.agente_ref, p_canal: r.canal, p_contato: r.contato, p_ordem: r.ordem, p_ativo: false });
    return resultado.error ? 'Não foi possível desativar.' : null;
  } catch { return 'Não foi possível desativar.'; }
}
