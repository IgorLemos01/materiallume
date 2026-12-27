// Regra da série seguinte e do código da turma na virada do ano. Espelho do banco (0091: virada_serie_* e virada_codigo_destino).
// A tela só usa isto no modo de demonstração e para comparar séries; no banco real quem decide é a simulação.
export const chaveSerie = (s: string | null | undefined) => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
  .replace(/^(\d+) ?[º°o] ano$/, '$1º ano').replace(/^(\d+) ?[ªa°] s[eé]rie$/, '$1ª série') || null;
const ehPrimeiraSerie = (s: string) => /^1 ?[ªa°] s[eé]rie$/.test(chaveSerie(s) ?? '');

/** "6" vira "7"; "6º ano" (também "6o" e "6°") vira "7º ano"; "1ª série" vira "2ª série". Texto desconhecido: null. */
export function serieProxima(serie: string): string | null {
  const c = chaveSerie(serie);
  if (!c) return null;
  if (/^[1-8]$/.test(c)) return String(Number(c) + 1);
  const ano = /^([1-9]) ?[º°o] ano$/.exec(c);
  if (ano) return ano[1] === '9' ? '1ª série' : `${Number(ano[1]) + 1}º ano`;
  const medio = /^([1-3]) ?[ªa°] s[eé]rie$/.exec(c);
  return medio && medio[1] !== '3' ? `${Number(medio[1]) + 1}ª série` : null;
}
/** Conclui: 3ª série sempre; 9º ano quando a escola não tem 1ª série na origem nem no destino. */
export const serieConclui = (serie: string, temMedio: boolean) => /^3 ?[ªa°] s[eé]rie$/.test(chaveSerie(serie) ?? '') || (!temMedio && /^9 ?[º°o] ano$/.test(chaveSerie(serie) ?? ''));
export const serieDestino = (serie: string, temMedio: boolean) => serieConclui(serie, temMedio) ? null : serieProxima(serie);
export const temEnsinoMedio = (series: string[]) => series.some(ehPrimeiraSerie);

/** Código do ano novo: o número do código acompanha a série quando o código tem um só número e ele é o da série. */
export function codigoDestino(codigo: string, serie: string, temMedio: boolean): string {
  const nova = serieDestino(serie, temMedio);
  if (!nova) return codigo;
  const antigo = /^\d+/.exec(chaveSerie(serie) ?? '')?.[0];
  const numero = /^\d+/.exec(nova)?.[0];
  const numeros = codigo.match(/\d+/g) ?? [];
  return antigo && numero && numeros.length === 1 && numeros[0] === antigo 
    // EF9-MA vira EM1-MA, porque EF1-MA é do 1º ano.
    ? (antigo === '9' ? codigo.replace(/^EF/, 'EM') : codigo).replace(/\d+/, numero) : codigo;
}
