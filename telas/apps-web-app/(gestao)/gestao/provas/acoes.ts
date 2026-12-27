'use server';
import { z } from 'zod';
import { executarGestaoProva, ErroGestaoProva } from '../../../../../../packages/server/src/gestao-provas/servico';
import { contextoGestaoProvas } from '../../../../lib/gestao-provas/acesso';
import { cabeNaFolha, ordemDaFolha } from '../../../(professor)/professor/provas/nova/dominio';
import { impressoraDoAmbiente } from '../../../(professor)/professor/provas/nova/impressao';

export async function executar(entrada: unknown) {
  try {
    const ctx = await contextoGestaoProvas();
    if (!ctx) return { ok: false as const, erro: 'sem_permissao' };
    const resultado = await executarGestaoProva(ctx.cliente, entrada);
    if ((entrada as { acao?: string })?.acao === 'folha') {
      const p = z.object({ avaliacaoId: z.uuid(), alunoId: z.uuid(), nome: z.string(), matricula: z.string(), objetivas: z.number().int(), escritas: z.number().int(), questoes:z.array(z.object({numero:z.number().int(),tipo:z.enum(['objetiva','escrita'])})) }).parse(resultado);
      if (!cabeNaFolha(p.questoes) || !ordemDaFolha(p.questoes) || p.questoes.some((q,i)=>q.numero!==i+1) || p.questoes.length===0) return { ok: false as const, erro: 'A prova não cabe na folha.' };
      const imp = await impressoraDoAmbiente().gerar({ ...p, folhas: [{ alunoId: p.alunoId, nome: p.nome, matricula: p.matricula, pagina: 1 }] });
      return imp.ok ? { ok: true as const, resultado: { pdf: imp.pdf } } : { ok: false as const, erro: 'Impressão indisponível. Tente novamente.' };
    }
    return { ok: true as const, resultado };
  } catch (e) { return { ok: false as const, erro: e instanceof ErroGestaoProva ? e.codigo : 'indisponivel' }; }
}
