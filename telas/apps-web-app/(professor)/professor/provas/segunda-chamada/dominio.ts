import type { SegundaChamadaQuestao } from '../../../../../../../packages/contracts/src/segunda-chamada';
import { LETRAS } from '../nova/dominio';
import type { QuestaoTela, TemaTela } from '../nova/assistente-tipos';

/** DD/MM/AAAA → AAAA-MM-DD; vazio se incompleta ou se o dia não existe. */
export function dataIso(texto: string): string {
  const iso = /^\d{2}\/\d{2}\/\d{4}$/.test(texto.trim()) ? texto.trim().split('/').reverse().join('-') : '';
  const d = new Date(`${iso}T00:00:00Z`);
  return iso && !Number.isNaN(d.getTime()) && d.toISOString().startsWith(iso) ? iso : '';
}

/** Lugar de uma questão da origem: a nova ocupa o mesmo número, tipo, peso e habilidade. */
export type Vaga = { numero: number; tipo: 'objetiva' | 'escrita'; peso: number; habilidade: string | null };
export type Grupo = { chave: string; tipo: Vaga['tipo']; habilidade: string | null; numeros: number[]; itemIds: string[]; mesmaHabilidade: boolean };

/** Um pedido ao assistente por (tipo, habilidade). Só temas já dados; os de mesma habilidade vêm primeiro, os outros só como reserva. */
export function agrupar(vagas: Vaga[], temas: TemaTela[]): Grupo[] {
  const dados = temas.filter(t => t.situacao === 'dado');
  const mapa = new Map<string, Grupo>();
  for (const v of vagas) {
    const chave = `${v.tipo}|${v.habilidade ?? ''}`;
    const casam = v.habilidade ? dados.filter(t => t.habilidade === v.habilidade) : [];
    const g = mapa.get(chave) ?? { chave, tipo: v.tipo, habilidade: v.habilidade, numeros: [], itemIds: (casam.length ? casam : dados).map(t => t.id), mesmaHabilidade: casam.length > 0 };
    g.numeros.push(v.numero); mapa.set(chave, g);
  }
  return [...mapa.values()];
}

/** Questão aprovada → formato do contrato. Número, tipo e peso são da vaga; a habilidade é a da vaga quando o tema casa. */
export function paraContrato(v: Vaga, q: QuestaoTela, mesmaHabilidade: boolean): SegundaChamadaQuestao {
  const habilidade = (mesmaHabilidade ? v.habilidade : (q.habilidade.trim().toUpperCase() || v.habilidade)) || null;
  const enunciado = q.enunciado.trim();
  return {
    numero: v.numero, tipo: v.tipo, peso: v.peso, ...(habilidade ? { habilidade } : {}), ...(enunciado ? { enunciado } : {}),
    gabarito: q.gabarito.trim(),
    ...(v.tipo === 'objetiva' && enunciado ? { alternativas: Object.fromEntries(LETRAS.map(l => [l, q.alternativas[l].trim()])) as never } : {}),
  };
}

/** Só segue quando toda vaga tem questão aprovada (ou escrita pelo professor). */
export function montar(vagas: Vaga[], aprovadas: Record<number, QuestaoTela | undefined>, mesma: Record<number, boolean>): SegundaChamadaQuestao[] | null {
  if (!vagas.length) return null;
  const saida: SegundaChamadaQuestao[] = [];
  for (const v of vagas) {
    const q = aprovadas[v.numero];
    if (!q) return null;
    saida.push(paraContrato(v, q, mesma[v.numero] ?? false));
  }
  return saida;
}
