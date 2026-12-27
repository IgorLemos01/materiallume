import { cookies } from 'next/headers';
import { randomUUID } from 'node:crypto';
import { cookieSessaoTeste, lerSessaoTeste, modoTesteAtivo } from '../../../../lib/sessao-teste';
import { protegerChave, ligarProfessorIa, type ChaveMestra, type EventoProfessorIa } from '../../../../../../packages/server/src/professor-ia';
import { revalidatePath } from 'next/cache';
const ESCOLA = '16000000-0000-4000-8000-000000000001';
const TURMA = '16000000-0000-4000-8000-000000000002';
const ATOR = '16000000-0000-4000-8000-000000000003';
type Estado = { chave?: ChaveMestra & { id: string; criada_em: string }; eventos: EventoProfessorIa[]; ate?: string; encerrada?: string; avisos: { alerta_id: string; recebido_em: string; escola_id: string; operacao: 'emitida' | 'revogada' }[] };
const g = globalThis as typeof globalThis & { __professorIaTeste?: Map<string, Estado> };
async function estado() {
  if (!modoTesteAtivo()) throw new Error('Teste indisponível');
  const token = (await cookies()).get(cookieSessaoTeste)?.value;
  if (!token || lerSessaoTeste(token) !== 'direcao') return null;
  const mapa: Map<string, Estado> = g.__professorIaTeste ??= new Map<string, Estado>();
  if (mapa.size > 100) mapa.clear();
  if (!mapa.has(token)) mapa.set(token, { eventos: [], avisos: [] });
  return mapa.get(token)!;
}
export async function carregarTeste() {
  const e = await estado();
  if (!e) return null;
  return { prazo: true, avisos: e.avisos, eu: ATOR, escolas: [{ id: ESCOLA, nome: 'Escola de demonstração' }],
    turmas: [{ id: TURMA, escola_id: ESCOLA, nome: 'Turma de demonstração', ano_letivo: 2026 }],
    chaves: e.chave ? [{ id: e.chave.id, escola_id: ESCOLA, criada_em: e.chave.criada_em }] : [],
    historico: e.eventos.filter(v => v.acao === 'professor_ia.ligar').map(v => ({ ator_id: v.atorId, ocorrido_em: v.em, turma: 'Turma de demonstração', turma_id: TURMA, ate: e.ate ?? null, encerrada_em: e.encerrada ?? null, ativa: !!e.chave && !e.encerrada })) };
}
export async function executarTeste(p: { acao: string; escola?: string; id?: string; turma?: string; chave?: string; codigo?: string; ate?: string }) {
  const e = await estado();
  if (!e) return { ok: false, mensagem: 'Sem permissão.' };
  if ((p.acao === 'emitir' || p.acao === 'revogar') && p.codigo !== '123456') return { ok: false, mensagem: 'Código inválido ou expirado. Use o código atual do aplicativo e tente novamente.' };
  if (p.acao === 'emitir') {
    if (p.escola !== ESCOLA || e.chave) return { ok: false, mensagem: 'Já existe uma chave ativa.' };
    const chave = randomUUID();
    e.chave = { ...await protegerChave(chave), id: randomUUID(), criada_em: new Date().toISOString(), pessoaId: ATOR, escolaId: ESCOLA };
    e.avisos.push({ alerta_id: randomUUID(), recebido_em: new Date().toISOString(), escola_id: ESCOLA, operacao: p.acao === 'emitir' ? 'emitida' : 'revogada' });
    revalidatePath('/gestao/professor-ia');
    return { ok: true, chave, mensagem: 'Guarde a chave em local seguro. Ela aparece somente agora.' };
  }
  if (p.acao === 'revogar') {
    if (p.escola !== ESCOLA || p.id !== e.chave?.id) return { ok: false, mensagem: 'Sem permissão.' };
    e.chave = undefined;
    e.avisos.push({ alerta_id: randomUUID(), recebido_em: new Date().toISOString(), escola_id: ESCOLA, operacao: 'revogada' });
    revalidatePath('/gestao/professor-ia');
    return { ok: true, mensagem: 'Chave revogada.' };
  }
  if (p.acao === 'encerrar') {
    if (p.turma !== TURMA) return { ok: false, mensagem: 'Sem permissão.' };
    e.encerrada = new Date().toISOString();
    revalidatePath('/gestao/professor-ia');
    return { ok: true, mensagem: 'Professor-IA encerrado para esta turma.' };
  }
  try {
    await ligarProfessorIa({ agora: () => new Date(), repo: {
      async chavesAtivas() { return e.chave ? [e.chave] : []; },
      async escolaDaTurma(id) { return id === TURMA ? ESCOLA : null; },
    }, auditoria: { async registrar(v) { e.eventos.push(v); }, async contarNegados(_, desde) {
      return e.eventos.filter(v => v.acao === 'professor_ia.negado' && v.em >= desde).length;
    } } }, { pessoaId: ATOR, perfil: 'direcao' }, { turmaId: p.turma, chave: p.chave });
    e.ate = new Date(`${p.ate}T03:00:00Z`).toISOString();
    e.ate = new Date(Date.parse(e.ate) + 86400000).toISOString();
    e.encerrada = undefined;
    revalidatePath('/gestao/professor-ia');
    return { ok: true, mensagem: 'Professor-IA liberado para a turma.' };
  } catch { return { ok: false, mensagem: 'Professor-IA não liberado. Confira a chave. Após 5 tentativas, aguarde 15 minutos.' }; }
}
