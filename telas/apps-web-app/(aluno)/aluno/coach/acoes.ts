'use server';
import { reportarResposta, responderCoach } from '../../../../lib/ia/servico';

export type RespostaDaTela = { id: string; texto: string; tipo: string; avisoEscola: boolean; modoProva?: boolean; paraPraticar?: { id: string; titulo: string; url: string }[] } | { erro: string };

/** O contexto de prova, as habilidades e as atividades são consultados no serviço, pela sessão. */
export async function perguntar(pergunta: string): Promise<RespostaDaTela> {
  if (typeof pergunta !== 'string') return { erro: 'Não entendi a pergunta. Tente de novo.' };
  const r = await responderCoach({ pergunta });
  if (!r.ok) return { erro: r.mensagem };
  return { id: r.valor.reportar.idResposta, texto: r.valor.texto, tipo: r.valor.tipo, avisoEscola: r.valor.avisoEscola, modoProva: r.valor.modoProva, paraPraticar: r.valor.paraPraticar };
}

export async function reportar(idResposta: string): Promise<{ ok: boolean; mensagem: string }> {
  return reportarResposta(idResposta);
}
