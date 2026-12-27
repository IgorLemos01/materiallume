'use server';
import { reportarResposta, responderProfessorIa } from '../../../../lib/ia/servico';

export type RespostaDaTela = { id: string; texto: string; tipo: string; avisoEscola: boolean; modoProva?: boolean } | { erro: string };

/** O roteiro é escolhido no servidor; daqui só vão a pergunta e o número da etapa. A liberação da turma é conferida no serviço. */
export async function perguntar(pergunta: string, etapaAtual: number): Promise<RespostaDaTela> {
  if (typeof pergunta !== 'string' || typeof etapaAtual !== 'number') return { erro: 'Não entendi a pergunta. Tente de novo.' };
  const r = await responderProfessorIa({ pergunta, etapaAtual });
  if (!r.ok) return { erro: r.mensagem };
  return { id: r.valor.reportar.idResposta, texto: r.valor.texto, tipo: r.valor.tipo, avisoEscola: r.valor.avisoEscola, modoProva: r.valor.modoProva };
}

export async function reportar(idResposta: string): Promise<{ ok: boolean; mensagem: string }> {
  return reportarResposta(idResposta);
}
