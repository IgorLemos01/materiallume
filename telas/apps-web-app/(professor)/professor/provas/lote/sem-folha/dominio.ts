import type { ResultadoDigitacao } from '../../../../../../../../packages/server/src/provas/tipos';
import type { ResultadoAusencia } from './dados';

export type QuestaoDigitavel = { id: string; numero: number; tipo: 'objetiva' | 'escrita'; peso: number };
export type RespostaDigitada = { questaoId: string; lida: string };
export const campoDaQuestao = (id: string) => `q-${id}`;

/**
 * Lê o formulário contra as questões da prova (nunca contra o que o navegador mandou): toda questão entra,
 * a ausente vira em branco. Objetiva é A a E ou em branco; escrita, texto de até 2.000 caracteres.
 */
export function lerDigitacao(questoes: QuestaoDigitavel[], dados: FormData):
  | { ok: true; respostas: RespostaDigitada[]; valores: Record<string, string> }
  | { ok: false; erro: string; valores: Record<string, string> } {
  const valores: Record<string, string> = {};
  const respostas: RespostaDigitada[] = [];
  let erro = '';
  for (const q of [...questoes].sort((a, b) => a.numero - b.numero)) {
    const bruto = dados.get(campoDaQuestao(q.id));
    const texto = (typeof bruto === 'string' ? bruto : '').trim();
    valores[campoDaQuestao(q.id)] = typeof bruto === 'string' ? bruto : '';
    const lida = q.tipo === 'objetiva' ? texto.toUpperCase() : texto;
    if (!erro && q.tipo === 'objetiva' && !/^[A-E]?$/.test(lida)) erro = `Questão ${q.numero}: use A, B, C, D, E ou deixe em branco.`;
    if (!erro && q.tipo === 'escrita' && lida.length > 2000) erro = `Questão ${q.numero}: use até 2.000 caracteres.`;
    respostas.push({ questaoId: q.id, lida });
  }
  if (!questoes.length) return { ok: false, erro: 'Esta prova não tem questões.', valores };
  return erro ? { ok: false, erro, valores } : { ok: true, respostas, valores };
}

export type RespostaAtual = { questaoId: string; numero: number; lida: string; fonte: 'omr' | 'ocr' | 'professor' };
export type DiferencaDeResposta = { numero: number; enviado: string; atual: string };

/** Respostas que existiam no banco com texto e chegariam em branco agora. A confirmação usa esta contagem. */
export function apagadas(antigas: RespostaAtual[], novas: RespostaDigitada[]): number {
  const antes = new Map(antigas.map(r => [r.questaoId, r.lida]));
  return novas.filter(n => (antes.get(n.questaoId) ?? '').trim() !== '' && n.lida.trim() === '').length;
}

/** O que mudou entre o que a tela enviou e o que o banco tem agora. */
export function diferencas(antigas: RespostaAtual[], novas: RespostaDigitada[], questoes: QuestaoDigitavel[]): DiferencaDeResposta[] {
  const antes = new Map(antigas.map(r => [r.questaoId, r.lida]));
  const numero = new Map(questoes.map(q => [q.id, q.numero]));
  return novas
    .filter(n => (antes.get(n.questaoId) ?? '') !== n.lida)
    .map(n => ({ numero: numero.get(n.questaoId) ?? 0, enviado: n.lida, atual: antes.get(n.questaoId) ?? '' }));
}

export const FRASES: Record<ResultadoDigitacao, { ok: boolean; texto: string }> = {
  criada: { ok: true, texto: 'Respostas salvas. O aluno já aparece na revisão.' },
  atualizada: { ok: true, texto: 'Respostas atualizadas.' },
  sem_mudanca: { ok: true, texto: 'Nada mudou: estas respostas já estavam salvas.' },
  bloqueada: { ok: false, texto: 'A nota deste aluno já foi confirmada. Não dá para mudar as respostas.' },
  sem_consentimento: { ok: false, texto: 'Este aluno não tem autorização de uso pedagógico. Nada foi salvo.' },
  sem_questoes: { ok: false, texto: 'Esta prova não tem questões.' },
  conflito: { ok: false, texto: 'Outra aba ou o lote mudou as respostas. Nada foi salvo. Confira o que mudou e recarregue a página.' },
  branco_nao_confirmado: { ok: false, texto: 'Há respostas já salvas que seriam apagadas. Confirme a quantidade antes de salvar.' },
  versao_ausente: { ok: false, texto: 'Recarregue a página antes de salvar: esta tela não sabe qual versão das respostas carregou.' },
};
export const FRASES_ERRO = {
  sem_acesso: 'Você não tem acesso a este aluno nesta prova. Nada foi salvo.',
  sem_consentimento: 'Este aluno não tem autorização de uso pedagógico. Nada foi salvo.',
  invalido: 'As respostas não conferem com a prova. Atualize a página e tente de novo.',
  indisponivel: 'Não foi possível salvar. O que você digitou continua aqui. Tente de novo.',
  sem_funcao: 'O banco ainda não tem a conferência de respostas. Nada foi salvo. A lista e a ausência continuam funcionando.',
} as const;

/** Frases da marcação de ausente. O nome e a prova aparecem na confirmação da própria tela. */
export const FRASES_AUSENCIA: Record<ResultadoAusencia, { ok: boolean; texto: string }> = {
  marcada: { ok: true, texto: 'Ausência registrada. O aluno não recebe nota nesta prova.' },
  ja_ausente: { ok: true, texto: 'Este aluno já estava marcado como ausente.' },
  desmarcada: { ok: true, texto: 'Ausência desfeita.' },
  nao_ausente: { ok: true, texto: 'Este aluno não estava marcado como ausente.' },
  folha_lida: { ok: false, texto: 'A folha deste aluno já foi lida. A folha vale; não é preciso marcar ausência.' },
  tem_respostas: { ok: false, texto: 'Não dá para marcar: este aluno já tem respostas nesta prova.' },
  tem_nota: { ok: false, texto: 'Não dá para marcar: este aluno já tem nota nesta prova.' },
  sem_consentimento: { ok: false, texto: 'Este aluno não tem autorização de uso pedagógico. Nada foi salvo.' },
  sem_acesso: { ok: false, texto: 'Você não tem acesso a este aluno nesta prova. Nada foi salvo.' },
  segunda_chamada_feita: { ok: false, texto: 'A falta não pode ser desmarcada: o aluno já fez a segunda chamada.' },
  aluno_fora_da_lista: { ok: false, texto: 'Esse aluno não está na lista desta prova.' },
  indisponivel: { ok: false, texto: 'Não foi possível salvar agora. Tente de novo.' },
  sem_funcao: { ok: false, texto: 'A marcação de ausente ainda não está disponível no banco. O resto da tela continua funcionando.' },
};
