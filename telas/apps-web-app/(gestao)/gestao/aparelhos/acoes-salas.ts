'use server';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { escolherModo } from '../../../../lib/sessao/modo';
import { obterSessao } from '../../../../lib/sessao/servidor';
import { cookieSessaoTeste, lerSessaoTeste } from '../../../../lib/sessao-teste';
import { ESCOLA_TESTE } from '../../../../lib/sala/contexto';
import { gestorDeSalas, limparNomeDeSala, novoIdDeSala, NOME_SALA_MAX, type Sala } from './salas-dados';

export type EstadoSala = { erro?: string; ok?: string };
const SEM_PERMISSAO = 'Sem permissão. Entre com o perfil da direção.';
const INDISPONIVEL = 'As salas estão indisponíveis agora.';

async function escolaDaDirecao(): Promise<string | null> {
  if (escolherModo() === 'memoria') return lerSessaoTeste((await cookies()).get(cookieSessaoTeste)?.value) === 'direcao' ? ESCOLA_TESTE : null;
  const s = await obterSessao();
  return s?.perfil === 'direcao' ? s.escolaId : null;
}

/** null = não foi possível ler (erro não vira lista vazia). */
export async function salasDaEscola(): Promise<Sala[] | null> {
  const gestor = gestorDeSalas();
  const escolaId = await escolaDaDirecao();
  if (!gestor || !escolaId) return null;
  try { return await gestor.listar(escolaId); } catch { return null; }
}

const Nome = z.string().transform(limparNomeDeSala).pipe(z.string().min(1, 'Informe o nome da sala.').max(NOME_SALA_MAX, `O nome tem até ${NOME_SALA_MAX} letras.`));

/** Cria (sem `id`) ou renomeia/ativa/desativa (com `id`). O id novo nasce aqui, então repetir o envio não duplica. */
export async function salvarSala(_: EstadoSala, dados: FormData): Promise<EstadoSala> {
  try {
    const escolaId = await escolaDaDirecao();
    if (!escolaId) return { erro: SEM_PERMISSAO };
    const gestor = gestorDeSalas();
    if (!gestor) return { erro: INDISPONIVEL };
    const nome = Nome.safeParse(dados.get('nome') ?? '');
    if (!nome.success) return { erro: nome.error.issues[0]!.message };
    const idRecebido = dados.get('id');
    const id = idRecebido ? z.string().uuid().safeParse(idRecebido) : null;
    if (id && !id.success) return { erro: 'Sala inválida.' };
    const ativa = dados.get('ativa') !== '0';
    const r = await gestor.salvar(escolaId, id?.success ? id.data : novoIdDeSala(), nome.data, ativa);
    if (r === 'nome_repetido') return { erro: 'Já existe uma sala com esse nome.' };
    revalidatePath('/gestao/aparelhos');
    return { ok: r === 'criada' ? `Sala ${nome.data} criada.` : r === 'alterada' ? `Sala ${nome.data} atualizada.` : 'Nada mudou.' };
  } catch {
    return { erro: 'Não foi possível salvar a sala. Tente de novo.' };
  }
}
