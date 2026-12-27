import { z } from 'zod';

export const HABILIDADE = /^(EI|EF|EM)[0-9]{2}[A-Z]{2,3}[0-9]{2,3}$/;
export const MAX_OBJETIVAS = 20; // limite do gerador de folhas
export const MAX_ESCRITAS = 2;

export const LETRAS = ['A', 'B', 'C', 'D', 'E'] as const;
export type Alternativas = Record<(typeof LETRAS)[number], string>;
export type QuestaoEntrada = { numero: number; tipo: 'objetiva' | 'escrita'; gabarito?: string; habilidade?: string; enunciado?: string; alternativas?: Alternativas };

/** DD/MM/AAAA → AAAA-MM-DD; null se a data não existir. */
export function dataParaIso(txt: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(txt.trim());
  if (!m) return null;
  const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const x = new Date(Date.UTC(a, mes - 1, d));
  return x.getUTCFullYear() === a && x.getUTCMonth() === mes - 1 && x.getUTCDate() === d ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/**
 * Uma questão por linha, só teclado:
 *   B                       objetiva, gabarito B
 *   C EF06MA01              objetiva com habilidade BNCC
 *   escrita: resposta       escrita, resposta esperada opcional
 *   escrita: resposta | EF06MA01
 */
export function lerQuestoes(texto: string): { ok: true; questoes: QuestaoEntrada[] } | { ok: false; mensagem: string } {
  const linhas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const questoes: QuestaoEntrada[] = [];
  for (const [i, linha] of linhas.entries()) {
    const numero = i + 1;
    const esc = /^escrita\s*:?\s*(.*)$/i.exec(linha);
    if (esc) {
      const [resp = "", hab = ""] = (esc[1] ?? "").split('|').map(s => s.trim());
      if (hab && !HABILIDADE.test(hab.toUpperCase())) return { ok: false, mensagem: `Questão ${numero}: habilidade inválida.` };
      questoes.push({ numero, tipo: 'escrita', ...(resp ? { gabarito: resp } : {}), ...(hab ? { habilidade: hab.toUpperCase() } : {}) });
      continue;
    }
    const obj = /^([A-Ea-e])(?:\s+(\S+))?$/.exec(linha);
    if (!obj) return { ok: false, mensagem: `Questão ${numero}: use uma letra de A a E ou "escrita:".` };
    if (obj[2] && !HABILIDADE.test(obj[2].toUpperCase())) return { ok: false, mensagem: `Questão ${numero}: habilidade inválida.` };
    questoes.push({ numero, tipo: 'objetiva', gabarito: (obj[1] ?? "").toUpperCase(), ...(obj[2] ? { habilidade: obj[2].toUpperCase() } : {}) });
  }
  if (!questoes.length) return { ok: false, mensagem: 'Informe ao menos uma questão.' };
  if (questoes.length > 50) return { ok: false, mensagem: 'No máximo 50 questões.' };
  return { ok: true, questoes };
}

export const PedidoSchema = z.object({
  avaliacaoId: z.uuid(),
  turmaId: z.uuid(),
  disciplina: z.string().trim().min(1, 'Informe a disciplina.').max(100),
  titulo: z.string().trim().min(1, 'Informe o título.').max(150),
  data: z.string(),
  questoes: z.array(z.object({
    tipo: z.enum(['objetiva', 'escrita']),
    enunciado: z.string().max(4000).optional(),
    alternativas: z.record(z.string(), z.string().max(1000)).optional(),
    gabarito: z.string().max(2000).optional(),
    habilidade: z.string().max(20).optional(),
  })).max(50),
});

export type Folha = { alunoId: string; matricula: string; nome: string; pagina: number };
export const RetornoSchema = z.object({
  avaliacaoId: z.uuid(), criada: z.boolean(),
  folhas: z.array(z.object({ alunoId: z.uuid(), matricula: z.string(), nome: z.string(), pagina: z.number().int().min(1) })),
});

/** O gerador cobre até 20 objetivas e 2 escritas por folha. */
export function cabeNaFolha(q: { tipo: 'objetiva' | 'escrita' }[]) {
  return q.filter(x => x.tipo === 'objetiva').length <= MAX_OBJETIVAS && q.filter(x => x.tipo === 'escrita').length <= MAX_ESCRITAS;
}

/** O layout numera as bolhas antes das caixas escritas. */
export function ordemDaFolha(q: { tipo: 'objetiva' | 'escrita' }[]) {
  const primeiraEscrita = q.findIndex(x => x.tipo === 'escrita');
  return primeiraEscrita < 0 || q.slice(primeiraEscrita).every(x => x.tipo === 'escrita');
}

/** Questões do editor → formato da prova. Enunciado e alternativas são opcionais, mas vêm juntos. */
export function lerEditor(entrada: z.infer<typeof PedidoSchema>['questoes']): { ok: true; questoes: QuestaoEntrada[] } | { ok: false; mensagem: string } {
  if (!entrada.length) return { ok: false, mensagem: 'Informe ao menos uma questão.' };
  const questoes: QuestaoEntrada[] = [];
  for (const [i, q] of entrada.entries()) {
    const numero = i + 1;
    const enunciado = q.enunciado?.trim() ?? '';
    const gabarito = q.gabarito?.trim() ?? '';
    const habilidade = q.habilidade?.trim().toUpperCase() ?? '';
    if (habilidade && !HABILIDADE.test(habilidade)) return { ok: false, mensagem: `Questão ${numero}: habilidade inválida.` };
    const base = { numero, tipo: q.tipo, ...(habilidade ? { habilidade } : {}), ...(enunciado ? { enunciado } : {}) };
    if (q.tipo === 'escrita') {
      questoes.push({ ...base, ...(gabarito ? { gabarito } : {}) });
      continue;
    }
    if (!/^[A-E]$/.test(gabarito.toUpperCase())) return { ok: false, mensagem: `Questão ${numero}: escolha o gabarito de A a E.` };
    const alt = Object.fromEntries(LETRAS.map(l => [l, q.alternativas?.[l]?.trim() ?? '']));
    const preenchidas = LETRAS.filter(l => alt[l]).length;
    if (enunciado && preenchidas < 5) return { ok: false, mensagem: `Questão ${numero}: preencha as 5 alternativas ou apague o enunciado.` };
    if (!enunciado && preenchidas) return { ok: false, mensagem: `Questão ${numero}: escreva o enunciado das alternativas.` };
    questoes.push({ ...base, gabarito: gabarito.toUpperCase(), ...(enunciado ? { alternativas: alt as Alternativas } : {}) });
  }
  return { ok: true, questoes };
}
