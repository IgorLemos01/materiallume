'use server';
import { z } from 'zod';
import { nomesDosAlunos } from '../copiloto/planos';
import { ItemConteudoSchema, conteudoCitaAluno, type ItemConteudo } from './dominio';
import { repositorio } from './repositorio';
const Escopo = z.object({ turmaId: z.uuid(), disciplina: z.string().trim().min(1) });
const mensagem = (e: unknown, padrao: string) => e instanceof Error && e.message.startsWith('Você não tem acesso') ? e.message : padrao;
export async function listar(entrada: unknown): Promise<{ ok: true; itens: ItemConteudo[] } | { ok: false; mensagem: string }> {
  const p = Escopo.safeParse(entrada);
  if (!p.success) return { ok: false, mensagem: 'Escolha turma e disciplina.' };
  try { return { ok: true, itens: await (await repositorio(p.data.turmaId)).listar(p.data.disciplina) }; }
  catch (e) { return { ok: false, mensagem: mensagem(e, 'Não foi possível carregar o cronograma. Tente novamente.') }; }
}
export async function salvar(entrada: unknown) {
  const p = z.array(ItemConteudoSchema).min(1).max(200).safeParse(entrada);
  if (!p.success) return { ok: false as const, mensagem: 'Confira os dados. Informe até 200 linhas e material de até 20.000 caracteres.' };
  const primeiro = p.data[0]!;
  if (p.data.some(i => i.turmaId !== primeiro.turmaId || i.disciplina !== primeiro.disciplina) || new Set(p.data.map(i => i.id)).size !== p.data.length) return { ok: false as const, mensagem: 'Envie itens de uma única turma e disciplina, sem duplicatas.' };
  try {
    const b = await repositorio(primeiro.turmaId);
    // Mesma checagem do copiloto. Sem lista completa de alunos, falha fechada.
    const nomes = await nomesDosAlunos();
    for (const [index, i] of p.data.entries()) if (conteudoCitaAluno(i, nomes)) {
      return { ok: false as const, mensagem: `Linha ${index + 1}: o conteúdo cita um aluno. Retire o nome antes de salvar.` };
    }
    await b.salvar(p.data);
    return { ok: true as const };
  } catch (e) { return { ok: false as const, mensagem: mensagem(e, 'Não foi possível salvar. Seus dados continuam no formulário. Tente novamente.') }; }
}
export async function marcarDado(entrada: unknown) {
  const p = Escopo.extend({ id: z.uuid() }).safeParse(entrada);
  if (!p.success) return { ok: false as const, mensagem: 'Conteúdo inválido.' };
  try {
    const b = await repositorio(p.data.turmaId);
    const item = (await b.listar(p.data.disciplina)).find(i => i.id === p.data.id);
    if (!item) return { ok: false as const, mensagem: 'Você não tem acesso a este conteúdo.' };
    await b.salvar([{ ...item, situacao: 'dado' }]);
    return { ok: true as const };
  } catch (e) { return { ok: false as const, mensagem: mensagem(e, 'Não foi possível marcar como dado. Tente novamente.') }; }
}
