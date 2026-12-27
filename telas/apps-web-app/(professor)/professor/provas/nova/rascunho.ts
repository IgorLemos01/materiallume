import type { QuestaoTela } from './assistente-tipos';

export type Campos = { titulo: string; turmaId: string; disciplina: string; data: string };
export type Rascunho = { avaliacaoId: string; campos: Campos; questoes: QuestaoTela[]; sugestoes: QuestaoTela[] };

const PREFIXO = 'lume:prova-rascunho:';
const guardado = () => { try { return window.sessionStorage; } catch { return null; } };

/** Rascunho só desta aba: volta ao recarregar e some ao fechar (o gabarito não fica em computador compartilhado). Outro usuário nunca vê o de quem saiu: as demais chaves são apagadas ao ler. */
export function lerRascunho(usuario: string): Rascunho | null {
  const s = guardado();
  if (!s) return null;
  try {
    for (const k of Object.keys(s)) if (k.startsWith(PREFIXO) && k !== PREFIXO + usuario) s.removeItem(k);
    const bruto = s.getItem(PREFIXO + usuario);
    const r = bruto ? (JSON.parse(bruto) as Rascunho) : null;
    return r && typeof r.avaliacaoId === 'string' && Array.isArray(r.questoes) && Array.isArray(r.sugestoes) && r.campos ? r : null;
  } catch { return null; }
}
export function gravarRascunho(usuario: string, r: Rascunho) {
  try { guardado()?.setItem(PREFIXO + usuario, JSON.stringify(r)); } catch { /* cota cheia: a tela segue */ }
}
export function apagarRascunhos() {
  const s = guardado();
  if (s) for (const k of Object.keys(s)) if (k.startsWith(PREFIXO)) s.removeItem(k);
}
