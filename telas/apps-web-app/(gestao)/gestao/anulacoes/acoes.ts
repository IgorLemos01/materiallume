'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { configSupabase } from '../../../../lib/sessao/modo';
import { chaveOpaca, mensagemDeEspera, registrarTentativa, reservarTentativa, zerarTentativas } from '../../../../lib/seguranca/limites';
import { criarServicoAnulacao, ErroAnulacao } from '../../../../../../packages/server/src/anulacao/servico';

export type Retorno = { ok: boolean; texto: string };
const Form = z.object({
  anulacaoId: z.uuid(), decisao: z.enum(['aprovar', 'recusar']),
  senha: z.string().max(200).optional(), motivo: z.string().max(500).optional(),
});
const textos: Record<string, string> = {
  aprovada: 'Anulação aprovada. As notas foram recalculadas.', recusada: 'Pedido recusado.',
  ja_decidida: 'Este pedido já foi decidido.', notas_em_andamento: 'Há notas desta prova em andamento. Tente depois.',
};
/** Confere a senha em cliente descartável (não troca a sessão). Limite de 5 erros por pessoa em 15 min. */
async function senhaConfere(email: string, senha: string): Promise<boolean> {
  const config = configSupabase();
  if (!config) return false;
  const descartavel = createClient(config.url, config.chave, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await descartavel.auth.signInWithPassword({ email, password: senha });
  return !error;
}
export async function decidirAnulacao(_antes: Retorno | null, form: FormData): Promise<Retorno> {
  const f = Form.safeParse(Object.fromEntries(form));
  if (!f.success) return { ok: false, texto: 'Confira os dados e tente novamente.' };
  const ctx = await contextoClassroom();
  if (!ctx || ctx.sessao.perfil !== 'direcao') return { ok: false, texto: 'Sem permissão. Confirme o acesso de direção e o segundo fator.' };
  if (f.data.decisao === 'aprovar') {
    const chave = chaveOpaca('anulacao-senha', ctx.sessao.usuarioId);
    const espera = await reservarTentativa(chave, 5, 900);
    if (espera > 0) return { ok: false, texto: mensagemDeEspera(espera) };
    if (!ctx.sessao.email || !f.data.senha || !(await senhaConfere(ctx.sessao.email, f.data.senha))) {
      await registrarTentativa(chave, 900);
      return { ok: false, texto: 'Senha incorreta.' };
    }
    await zerarTentativas(chave);
  }
  try {
    const r = await criarServicoAnulacao(ctx.cliente).decidir(f.data.decisao === 'aprovar'
      ? { anulacaoId: f.data.anulacaoId, decisao: 'aprovar' } : { anulacaoId: f.data.anulacaoId, decisao: 'recusar', motivo: f.data.motivo ?? '' });
    revalidatePath('/gestao/anulacoes');
    return { ok: r.resultado === 'aprovada' || r.resultado === 'recusada', texto: textos[r.resultado]! };
  } catch (e) {
    const c = e instanceof ErroAnulacao ? e.codigo : 'indisponivel';
    return { ok: false, texto: c === 'sem_permissao' ? 'Confirme de novo o código do autenticador e tente outra vez. Você não decide o próprio pedido.'
      : c === 'entrada_invalida' ? 'Informe o motivo da recusa (10 a 500 letras).' : 'Não foi possível concluir. Tente novamente.' };
  }
}
