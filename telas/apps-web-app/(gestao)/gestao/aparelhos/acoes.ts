'use server';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { escolherModo } from '../../../../lib/sessao/modo';
import { obterSessao } from '../../../../lib/sessao/servidor';
import { cookieSessaoTeste, lerSessaoTeste } from '../../../../lib/sessao-teste';
import { ESCOLA_TESTE } from '../../../../lib/sala/contexto';
import { assinarAparelho, cookieAparelho, lerAparelho, opcoesCookieAparelho, segredoDoAparelho } from '../../../../lib/sala/aparelho';
import { gestorDeAparelhos, MESA_MAX, type MesaDaEscola } from '../../../../lib/sala/aparelhos';

export type EstadoAparelho = { mesa?: number; ativo?: boolean; erro?: string; ok?: string };
const INDISPONIVEL = 'O cadastro de aparelhos está indisponível agora.';

/** Só direção, em cada chamada. O segundo fator vem do middleware e do layout da gestão. */
async function escolaDaDirecao(): Promise<string | null> {
  if (escolherModo() === 'memoria') return lerSessaoTeste((await cookies()).get(cookieSessaoTeste)?.value) === 'direcao' ? ESCOLA_TESTE : null;
  const s = await obterSessao();
  return s?.perfil === 'direcao' ? s.escolaId : null;
}

/** null = não foi possível ler (erro não vira lista vazia). */
export async function mesasDaEscola(): Promise<MesaDaEscola[] | null> {
  const gestor = gestorDeAparelhos();
  const escolaId = await escolaDaDirecao();
  if (!gestor || !escolaId) return null;
  try { return await gestor.listar(escolaId); } catch { return null; }
}

/** Revoga uma mesa da lista, mesmo sem o aparelho na mão. Só direção; o banco confere o segundo fator. */
export async function revogarMesa(id: string): Promise<EstadoAparelho & { id?: string }> {
  try {
    const escolaId = await escolaDaDirecao();
    if (!escolaId) return { erro: 'Sem permissão. Entre com o perfil da direção.' };
    const gestor = gestorDeAparelhos();
    if (!gestor) return { erro: INDISPONIVEL };
    const alvo = z.string().min(1).max(64).safeParse(id);
    if (!alvo.success) return { erro: 'Mesa inválida.' };
    const segredo = segredoDoAparelho();
    await gestor.revogar(alvo.data, escolaId);
    // Se era o aparelho desta mão, ele também sai.
    const arm = await cookies();
    if (segredo && lerAparelho(arm.get(cookieAparelho)?.value, segredo) === alvo.data) arm.delete(cookieAparelho);
    revalidatePath('/gestao/aparelhos');
    return { id: alvo.data, ok: 'Mesa revogada. O número está livre.' };
  } catch {
    return { erro: 'Não foi possível revogar. Tente de novo.' };
  }
}

export async function estadoDoAparelho(): Promise<EstadoAparelho> {
  const segredo = segredoDoAparelho();
  const gestor = gestorDeAparelhos();
  const escolaId = await escolaDaDirecao();
  if (!segredo || !gestor || !escolaId) return { erro: escolaId ? INDISPONIVEL : 'Sem permissão. Entre com o perfil da direção.' };
  const id = lerAparelho((await cookies()).get(cookieAparelho)?.value, segredo);
  try {
    const d = id ? await gestor.ler(id) : null;
    return d && d.escolaId === escolaId ? { mesa: d.numeroDaMesa, ativo: d.ativo } : {};
  } catch {
    return { erro: INDISPONIVEL };
  }
}

export async function cadastrarAparelho(_: EstadoAparelho, dados: FormData): Promise<EstadoAparelho> {
  try {
    const escolaId = await escolaDaDirecao();
    if (!escolaId) return { erro: 'Sem permissão. Entre com o perfil da direção.' };
    const segredo = segredoDoAparelho();
    const gestor = gestorDeAparelhos();
    if (!segredo || !gestor) return { erro: INDISPONIVEL };
    const n = z.coerce.number().int().min(1).max(MESA_MAX).safeParse(dados.get('mesa'));
    if (!n.success) return { erro: `Informe o número da mesa, de 1 a ${MESA_MAX}.` };
    const id = randomUUID();
    const r = await gestor.registrar(escolaId, id, n.data);
    if (!r.ok) return { erro: r.erro };
    const arm = await cookies();
    const anterior = lerAparelho(arm.get(cookieAparelho)?.value, segredo);
    arm.set(cookieAparelho, assinarAparelho(id, segredo), opcoesCookieAparelho());
    // Trocou de mesa: libera o número antigo, que ninguém mais conseguiria revogar daqui.
    if (anterior) await gestor.revogar(anterior, escolaId);
    revalidatePath('/gestao/aparelhos');
    return { mesa: n.data, ativo: true, ok: `Este aparelho agora é a mesa ${n.data}.` };
  } catch {
    return { erro: INDISPONIVEL };
  }
}

export async function revogarAparelho(): Promise<EstadoAparelho> {
  try {
    const escolaId = await escolaDaDirecao();
    if (!escolaId) return { erro: 'Sem permissão. Entre com o perfil da direção.' };
    const segredo = segredoDoAparelho();
    const gestor = gestorDeAparelhos();
    if (!segredo || !gestor) return { erro: INDISPONIVEL };
    const arm = await cookies();
    const id = lerAparelho(arm.get(cookieAparelho)?.value, segredo);
    if (id) await gestor.revogar(id, escolaId);
    arm.delete(cookieAparelho);
    revalidatePath('/gestao/aparelhos');
    return { ok: 'Aparelho revogado. Ele não entra mais em aulas.' };
  } catch {
    return { erro: INDISPONIVEL };
  }
}
