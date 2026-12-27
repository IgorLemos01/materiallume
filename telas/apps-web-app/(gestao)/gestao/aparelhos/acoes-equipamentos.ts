'use server';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { escolherModo } from '../../../../lib/sessao/modo';
import { obterSessao } from '../../../../lib/sessao/servidor';
import { cookieSessaoTeste, lerSessaoTeste } from '../../../../lib/sessao-teste';
import { ESCOLA_TESTE } from '../../../../lib/sala/contexto';
import { codigoDaEtiqueta, gestorDeEquipamentos, type EquipamentoDaEscola, type PedidoDeEntrada } from './pre-cadastro-dados';

export type EstadoEquipamento = { erro?: string; ok?: string };
const SEM_PERMISSAO = 'Sem permissão. Entre com o perfil da direção.';

async function escolaDaDirecao(): Promise<string | null> {
  if (escolherModo() === 'memoria') return lerSessaoTeste((await cookies()).get(cookieSessaoTeste)?.value) === 'direcao' ? ESCOLA_TESTE : null;
  const s = await obterSessao();
  return s?.perfil === 'direcao' ? s.escolaId : null;
}

/** null = não foi possível ler (erro não vira lista vazia). */
export async function equipamentosDaEscola(): Promise<EquipamentoDaEscola[] | null> {
  const gestor = gestorDeEquipamentos();
  const escolaId = await escolaDaDirecao();
  if (!gestor || !escolaId) return null;
  try { return await gestor.listar(escolaId); } catch { return null; }
}

const Dados = z.object({
  tipo: z.enum(['lousa', 'servidor'], { message: 'Escolha o papel do aparelho.' }),
  serie: z.string().transform((s) => s.replace(/\s+/g, ' ').trim().toUpperCase()).pipe(z.string().min(1, 'Informe o número de série.').max(80, 'O número de série tem até 80 caracteres.')),
  modelo: z.string().transform((s) => s.replace(/\s+/g, ' ').trim()).pipe(z.string().max(120, 'O modelo tem até 120 caracteres.')),
  codigo: z.string().transform((s) => codigoDaEtiqueta(s)).pipe(z.string({ message: 'Código da etiqueta inválido. Ex.: K7P2-9XQM.' })),
  salaId: z.string().uuid('Escolha a sala.'),
});

const MENSAGENS: Record<string, string> = {
  serie_repetida: 'Esse número de série já está cadastrado.',
  etiqueta_repetida: 'Essa etiqueta já está cadastrada.',
  sala_inativa: 'A sala está desativada. Escolha outra.',
  equipamento_baixado: 'Esse equipamento foi baixado.',
  equipamento_em_uso: 'Esse equipamento já tem um aparelho.',
};

export async function preCadastrarAparelho(_: EstadoEquipamento, f: FormData): Promise<EstadoEquipamento> {
  try {
    const escolaId = await escolaDaDirecao();
    if (!escolaId) return { erro: SEM_PERMISSAO };
    const gestor = gestorDeEquipamentos();
    if (!gestor) return { erro: 'O pré-cadastro está indisponível agora.' };
    const d = Dados.safeParse({ tipo: f.get('tipo'), serie: f.get('serie') ?? '', modelo: f.get('modelo') ?? '', codigo: f.get('codigo') ?? '', salaId: f.get('sala') });
    if (!d.success) return { erro: d.error.issues[0]!.message };
    const r = await gestor.preCadastrar(escolaId, d.data);
    if (MENSAGENS[r]) return { erro: MENSAGENS[r]! };
    revalidatePath('/gestao/aparelhos');
    return { ok: r === 'repetido' ? 'Esse aparelho já estava pré-cadastrado.' : 'Aparelho pré-cadastrado. Falta aprovar quando ele pedir entrada.' };
  } catch {
    return { erro: 'Não foi possível pré-cadastrar. Tente de novo.' };
  }
}

export async function pedidosDeEntrada(): Promise<PedidoDeEntrada[] | null> {
  const gestor = gestorDeEquipamentos();
  const escolaId = await escolaDaDirecao();
  if (!gestor || !escolaId) return null;
  try { return await gestor.pedidos(escolaId); } catch { return null; }
}

const Uuid = z.string().uuid();

/** Um toque quando a série bate; senão a direção digita o código que aparece na tela do aparelho. */
export async function aprovarPedido(_: EstadoEquipamento, f: FormData): Promise<EstadoEquipamento> {
  try {
    const escolaId = await escolaDaDirecao();
    if (!escolaId) return { erro: SEM_PERMISSAO };
    const gestor = gestorDeEquipamentos();
    if (!gestor) return { erro: 'A aprovação está indisponível agora.' };
    const pedido = Uuid.safeParse(f.get('pedido')); const aparelho = Uuid.safeParse(f.get('aparelho'));
    if (!pedido.success || !aparelho.success) return { erro: 'Pedido inválido.' };
    const bruto = String(f.get('codigo') ?? '').trim();
    const codigo = bruto ? bruto.toUpperCase().replace(/[\s-]/g, '') : undefined;
    if (codigo !== undefined && !/^[A-Z0-9]{8}$/.test(codigo)) return { erro: 'O código da tela tem 8 letras e números.' };
    const r = await gestor.aceitar(escolaId, pedido.data, aparelho.data, codigo);
    revalidatePath('/gestao/aparelhos');
    switch (r.resultado) {
      case 'aprovado': case 'repetido': return { ok: 'Aparelho aprovado.' };
      case 'codigo_errado': return { erro: `Código errado. Restam ${r.tentativasRestantes ?? 0} tentativas.` };
      case 'bloqueado': return { erro: 'Muitas tentativas. Recuse o pedido e peça outro no aparelho.' };
      case 'expirado': return { erro: 'O pedido venceu. Peça outro no aparelho.' };
      case 'tipo_diferente': return { erro: 'O papel do pedido é diferente do pré-cadastro.' };
      case 'revogado': return { erro: 'Esse aparelho foi revogado.' };
      case 'equipamento_baixado': return { erro: 'Esse equipamento foi baixado.' };
      default: return { erro: 'Essa chave já está em uso. Recuse o pedido.' };
    }
  } catch {
    return { erro: 'Não foi possível aprovar. Tente de novo.' };
  }
}

export async function recusarPedido(_: EstadoEquipamento, f: FormData): Promise<EstadoEquipamento> {
  try {
    const escolaId = await escolaDaDirecao();
    if (!escolaId) return { erro: SEM_PERMISSAO };
    const gestor = gestorDeEquipamentos();
    const pedido = Uuid.safeParse(f.get('pedido'));
    if (!gestor) return { erro: 'A recusa está indisponível agora.' };
    if (!pedido.success) return { erro: 'Pedido inválido.' };
    await gestor.recusar(escolaId, pedido.data);
    revalidatePath('/gestao/aparelhos');
    return { ok: 'Pedido recusado.' };
  } catch {
    return { erro: 'Não foi possível recusar. Tente de novo.' };
  }
}

export async function mudarDeSala(_: EstadoEquipamento, f: FormData): Promise<EstadoEquipamento> {
  try {
    const escolaId = await escolaDaDirecao();
    if (!escolaId) return { erro: SEM_PERMISSAO };
    const gestor = gestorDeEquipamentos();
    if (!gestor) return { erro: 'A troca de sala está indisponível agora.' };
    const aparelho = Uuid.safeParse(f.get('aparelho')); const sala = Uuid.safeParse(f.get('sala'));
    if (!aparelho.success || !sala.success) return { erro: 'Escolha a sala.' };
    const r = await gestor.mudarSala(escolaId, aparelho.data, sala.data);
    if (r === 'sala_inativa') return { erro: 'A sala está desativada. Escolha outra.' };
    revalidatePath('/gestao/aparelhos');
    return { ok: r === 'repetido' ? 'O aparelho já está nessa sala.' : 'Aparelho mudou de sala.' };
  } catch {
    return { erro: 'Não foi possível mudar de sala. Tente de novo.' };
  }
}

/** Só chamada depois da confirmação na tela. Idempotente no banco. */
export async function marcarPerdido(_: EstadoEquipamento, f: FormData): Promise<EstadoEquipamento> {
  try {
    const escolaId = await escolaDaDirecao();
    if (!escolaId) return { erro: SEM_PERMISSAO };
    const gestor = gestorDeEquipamentos();
    const aparelho = Uuid.safeParse(f.get('aparelho'));
    if (!gestor) return { erro: 'A revogação está indisponível agora.' };
    if (!aparelho.success) return { erro: 'Aparelho inválido.' };
    const r = await gestor.perdido(escolaId, aparelho.data);
    revalidatePath('/gestao/aparelhos');
    return { ok: r === 'repetido' ? 'Esse aparelho já estava revogado.' : 'Aparelho marcado como perdido ou roubado. Ele não entra mais.' };
  } catch {
    return { erro: 'Não foi possível revogar. Tente de novo.' };
  }
}
