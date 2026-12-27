import { z } from 'zod';
import type { ItemCorrecaoLida } from '../../../../lib/correcao/leitura';
const dia = z.preprocess(v => typeof v === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(v) ? v.split('/').reverse().join('-') : v, z.iso.date());
const opcional = <T extends z.ZodType>(schema: T) => z.preprocess(v => v === '' ? undefined : v, schema.optional());
export const Filtro = z.object({ de: opcional(dia), ate: opcional(dia), turmaId: opcional(z.uuid()), professorId: opcional(z.uuid()) }).refine(f => !f.de || !f.ate || f.de <= f.ate, 'O início deve vir antes do fim.');
export type Filtros = z.infer<typeof Filtro>;
export const diaVisivel = (dia?: string) => dia?.split('-').reverse().join('/') ?? '';
export function dataVisivel(valor: string, fuso = 'America/Sao_Paulo') {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso }).format(new Date(valor));
}
export function csv(itens: ItemCorrecaoLida[], fuso = 'America/Sao_Paulo') {
  const celula = (v: unknown) => {
    const texto = String(v ?? '');
    return '"' + (/^[\s\u0000-\u001f]*[=+@-]/u.test(texto) ? "'" + texto : texto).replaceAll('"', '""') + '"';
  };
  return '\uFEFF' + [['Turma','Avaliação','Aluno','Antes','Depois','Justificativa','Professor','Data'], ...itens.map(i => [i.turma,i.titulo,i.aluno,i.ausenteAntes ? 'Ausente' : i.valorAntes,i.valorDepois,i.justificativa,i.professor,dataVisivel(i.corrigidaEm, fuso)])].map(l => l.map(celula).join(';')).join('\r\n');
}
