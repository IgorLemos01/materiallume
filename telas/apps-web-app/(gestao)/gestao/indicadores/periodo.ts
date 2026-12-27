import { z } from 'zod';

export const PeriodoSchema = z.object({
  modo: z.enum(['ano', 'bimestre', 'historico']),
  ano: z.coerce.number().int().min(2000).max(2100),
  bimestre: z.coerce.number().int().min(1).max(4),
  inicio: z.iso.date().nullable(),
  fim: z.iso.date().nullable(),
}).superRefine((p, ctx) => {
  if (p.modo !== 'historico' && (!p.inicio || !p.fim || p.inicio > p.fim))
    ctx.addIssue({ code: 'custom', message: 'Confira as datas do período.' });
  if (p.modo === 'historico' && (p.inicio || p.fim))
    ctx.addIssue({ code: 'custom', message: 'Histórico completo não tem limites.' });
});
export type Periodo = z.infer<typeof PeriodoSchema>;
export const anoAtual = () => Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(new Date()));
export function periodoPadrao(ano = anoAtual(), modo: Periodo['modo'] = 'ano', bimestre = 1): Periodo {
  const mes = (bimestre - 1) * 3 + 1;
  return PeriodoSchema.parse({ modo, ano, bimestre,
    inicio: modo === 'historico' ? null : `${ano}-${String(modo === 'ano' ? 1 : mes).padStart(2, '0')}-01`,
    fim: modo === 'historico' ? null : modo === 'ano' ? `${ano}-12-31` : `${ano}-${String(mes + 2).padStart(2, '0')}-${mes === 1 || mes === 10 ? 31 : 30}` });
}
export function lerPeriodo(params: URLSearchParams): Periodo {
  const base = periodoPadrao(Number(params.get('ano') ?? anoAtual()), (params.get('modo') ?? 'ano') as Periodo['modo'], Number(params.get('bimestre') ?? 1));
  return PeriodoSchema.parse({ ...base, inicio: params.get('inicio') ?? base.inicio, fim: params.get('fim') ?? base.fim });
}
const dia = (s: string) => s.split('-').reverse().join('/');
export function rotuloPeriodo(p: Periodo) {
  return p.modo === 'historico' ? 'Histórico completo · todas as datas' : `${dia(p.inicio!)} a ${dia(p.fim!)}`;
}
export function parametrosPeriodo(p: Periodo) {
  return { modo: p.modo, ano: String(p.ano), bimestre: String(p.bimestre), ...(p.inicio && p.fim ? { inicio: p.inicio, fim: p.fim } : {}) };
}
export function nomeCsvPeriodo(p: Periodo) {
  return p.modo === 'historico' ? 'indicadores-historico-completo.csv' : `indicadores-${dia(p.inicio!).replaceAll('/', '-')}-a-${dia(p.fim!).replaceAll('/', '-')}.csv`;
}
export const AVISO_FUNCAO = 'Indicadores por período ainda não disponíveis no banco. As outras telas continuam disponíveis.';
export function funcaoAusente(erro: unknown) {
  return !!erro && typeof erro === 'object' && 'code' in erro && ['PGRST202', '42883'].includes(String(erro.code));
}
