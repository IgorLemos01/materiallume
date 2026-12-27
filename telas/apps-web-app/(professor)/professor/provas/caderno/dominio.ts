import { z } from 'zod';
import { LETRAS, type Alternativas } from '../nova/dominio';

export type QuestaoCaderno = { numero: number; tipo: 'objetiva' | 'escrita'; enunciado: string | null; alternativas: Alternativas | null; gabarito?: string | null };
export type ProvaCaderno = { titulo: string; disciplina: string; data: string; questoes: QuestaoCaderno[] };

const Alternativas5 = z.object(Object.fromEntries(LETRAS.map(l => [l, z.string()])) as Record<(typeof LETRAS)[number], z.ZodString>);

/** AAAA-MM-DD (banco) → DD/MM/AAAA (tela), sem passar por fuso. */
export const dataBr = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso); return m ? `${m[3]}/${m[2]}/${m[1]}` : iso; };

/** Linha do banco → questão da tela. Alternativas fora do formato viram "sem alternativas". */
export function lerLinha(l: { numero: number; tipo: string; enunciado: string | null; alternativas: unknown; gabarito?: string | null }): QuestaoCaderno {
  const alt = Alternativas5.safeParse(l.alternativas);
  return { numero: l.numero, tipo: l.tipo === 'escrita' ? 'escrita' : 'objetiva', enunciado: l.enunciado?.trim() || null,
    alternativas: alt.success ? alt.data : null, ...('gabarito' in l ? { gabarito: l.gabarito ?? null } : {}) };
}

/** Provas criadas antes da 0046 não têm enunciado: o caderno não foi guardado. */
export const cadernoGuardado = (p: ProvaCaderno) => p.questoes.some(q => q.enunciado);
