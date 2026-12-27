import { z } from 'zod';

/** Passos da instalação da escola. Novos passos entram aqui; hoje só existe a média de aprovação. */
export const PASSOS = [{ id: 'media', titulo: 'Média de aprovação' }] as const;

export const MediaSchema = z.object({
  definida: z.boolean(),
  media: z.number().min(0).max(10).nullable(),
  definidaEm: z.string().nullable().optional(),
  anoEncerrado: z.boolean(),
});
export type Media = z.infer<typeof MediaSchema>;

export const RegistroSchema = z.object({
  id: z.uuid(), criadoEm: z.string(), anoLetivo: z.number().int(),
  mediaAntes: z.number().nullable(), mediaDepois: z.number(), motivo: z.string().nullable(), alunosMudam: z.number().int(),
});
export type Registro = z.infer<typeof RegistroSchema>;
export const RegistrosSchema = z.object({ itens: z.array(RegistroSchema), temMais: z.boolean() });
export const SimulacaoSchema = z.object({ alunosMudam: z.number().int().min(0), anoEncerrado: z.boolean() });
export const ResultadoSchema = z.object({ media: z.number(), alunosMudam: z.number().int(), repetido: z.boolean() });

export type Dados =
  | { estado: 'sem-permissao' }
  | { estado: 'ok'; escolas: { id: string; nome: string }[]; escolaId: string; ano: number; media: Media; podeDefinir: boolean; registros: Registro[]; temMaisRegistros: boolean; indisponivel?: boolean };

export const EscolaSchema = z.object({ id: z.uuid(), nome: z.string() });

/** Uma casa decimal, 0 a 10. Aceita vírgula. Devolve null se inválido. */
export function lerMedia(texto: string): number | null {
  const t = texto.trim().replace(',', '.');
  if (!/^(10(\.0)?|[0-9](\.[0-9])?)$/.test(t)) return null;
  return Number(t);
}
export const formatarMedia = (n: number) => n.toFixed(1).replace('.', ',');
/** Data DD/MM/AAAA no fuso da escola. */
export function formatarData(iso: string, fuso = 'America/Sao_Paulo') {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));
}

export const EntradaSimularSchema = z.object({ escola: z.uuid(), ano: z.number().int().min(2000).max(2100), media: z.number().min(0).max(10) });
export const EntradaDefinirSchema = EntradaSimularSchema.extend({
  pedido: z.uuid(), motivo: z.string().trim().max(500).optional(), alunosMudam: z.number().int().min(0).optional(),
});
export type EntradaDefinir = z.infer<typeof EntradaDefinirSchema>;

export type Resposta<T> = { ok: true; dados: T } | { ok: false; tipo: 'indisponivel' | 'permissao' | 'mudou' | 'invalido' | 'bloqueio' | 'falha'; mensagem: string };
export function erroRpc(code?: string, mensagem = ''): Extract<Resposta<never>, { ok: false }> {
  if (['PGRST202', '42883'].includes(code ?? '')) return { ok: false, tipo: 'indisponivel', mensagem: 'A instalação da escola ainda não está disponível neste banco.' };
  if (code === '42501') return { ok: false, tipo: 'permissao', mensagem: 'Sem permissão. Só a direção define a média, com o segundo fator.' };
  if (code === '22023') return { ok: false, tipo: 'invalido', mensagem: 'Confira a média e o motivo.' };
  if (code === '40001') return { ok: false, tipo: 'mudou', mensagem: 'Os alunos mudaram. Simule de novo.' };
  if (code === '55000') return { ok: false, tipo: 'bloqueio', mensagem: mensagem.toLowerCase().includes('encerrado') ? 'Este ano já foi encerrado pela virada. A média não muda.' : 'Não foi possível salvar agora.' };
  return { ok: false, tipo: 'falha', mensagem: 'Não foi possível concluir. Tente de novo.' };
}
