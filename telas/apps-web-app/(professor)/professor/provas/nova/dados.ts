import { z } from 'zod';
import { contexto } from '../../copiloto/dados';
import { lerTodas } from '../../../../../lib/leitura/paginas';

/** A RPC usa a função única de autorização, inclusive fuso e desligamento. */
export async function contextoNova() {
  const c = await contexto();
  if (!c.cliente) return { ...c, turmas: c.turmas.map(t => ({ ...t, disciplinas: ['Matemática', 'Ciências', 'Português', 'Geografia', 'História', 'Artes'] })) };
  const cliente = c.cliente;
  const linhas = await lerTodas<{ turma_id: string; componente: string }>((de, ate) =>
    cliente.rpc('prova_disciplinas', {}, { count: 'exact' }).order('turma_id').order('componente').range(de, ate),
    l => JSON.stringify([l.turma_id, l.componente]));
  const lotacoes = z.array(z.object({ turma_id: z.uuid(), componente: z.string().trim().min(1) })).parse(linhas);
  return { ...c, turmas: c.turmas.map(t => ({ ...t,
    disciplinas: [...new Set(lotacoes.filter(l => l.turma_id === t.id).map(l => l.componente))],
  })).filter(t => t.disciplinas.length) };
}
