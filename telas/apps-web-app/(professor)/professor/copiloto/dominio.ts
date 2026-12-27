import { z } from 'zod';
import { HabilidadeTurmaSchema, PlanoSchema, type Plano } from '../../../../../../packages/ia/src/guardrails/copiloto-tipos';
import type { ItemConteudo } from '../../../../../../packages/contracts/src/conteudo';
import { contemNome } from '../../../../../../packages/ia/src/roteador/pseudonimizar';
/** Aceita somente as colunas agregadas. Nenhum dado individual cruza esta fronteira. */
export function agregarIndicadores(linhas: { habilidade: string; percentual: number; alunos: number }[]) {
  return linhas.map(h => HabilidadeTurmaSchema.parse({ codigo: h.habilidade, acerto: h.percentual / 100, alunos: h.alunos }));
}

const PSEUDONIMO = /\baluno_[0-9a-f]{6}\b/i;
/** Checagem do servidor antes de gravar: nome de aluno da turma ou pseudônimo no texto do plano. */
export function planoCitaAluno(plano: Plano, nomes: { id: string; nome: string }[]) {
  const texto = [plano.titulo, plano.objetivo, ...plano.etapas.flatMap(e => [e.titulo, e.descricao])].join('\n');
  return PSEUDONIMO.test(texto) || contemNome(texto, nomes);
}

/** DD/MM/AAAA no fuso da escola. */
export function dataDaEscola(iso: string) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));
}

/** Linha devolvida por planos_aula_listar. Lixo vindo do banco é erro, nunca lista vazia. */
export const PlanoSalvoSchema = z.object({
  plano_id: z.uuid(),
  versao: z.number().int().positive(),
  turma_id: z.uuid(),
  titulo: z.string(),
  conteudo: PlanoSchema,
  aprovado_em: z.string().min(1),
});
export type PlanoSalvo = z.infer<typeof PlanoSalvoSchema>;
export const ListaPlanosSchema = z.array(PlanoSalvoSchema);

export const AVISOS = {
  nome: 'O plano cita um aluno. Tire o nome e aprove de novo.',
  salvar: 'Não foi possível salvar o plano. Tente novamente.',
  arquivado: 'Este plano foi arquivado. Gere um novo rascunho.',
  listar: 'Não foi possível carregar seus planos.',
  arquivar: 'Não foi possível arquivar o plano. Tente novamente.',
} as const;

/** Tema do cronograma como a tela do copiloto o recebe. Sem material: o navegador não o vê nem o devolve. */
export type TemaCronograma = { id: string; tema: string; habilidade: string | null; inicio: string; fim: string; situacao: 'previsto' | 'dado'; naSemana: boolean };
export const LIMITE_TEMAS = 10;
/** Material do cronograma que entra no pedido: por tema e no total. */
export const LIMITE_MATERIAL_TEMA = 3000;
export const LIMITE_MATERIAL_TOTAL = 6000;

/** Data civil de hoje (AAAA-MM-DD) no fuso da escola. */
export const hojeDaEscola = (agora = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
const somarDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** Segunda a domingo da semana de `hoje`. */
export function semanaDe(hoje: string) {
  const dia = new Date(`${hoje}T00:00:00Z`).getUTCDay();
  const inicio = somarDias(hoje, -((dia + 6) % 7));
  return { inicio, fim: somarDias(inicio, 6) };
}
/** Temas da semana primeiro; depois os previstos por data; os já dados por último. */
export function ordenarTemas(itens: ItemConteudo[], hoje = hojeDaEscola()): TemaCronograma[] {
  const s = semanaDe(hoje);
  return itens
    .map(i => ({ id: i.id, tema: i.tema, habilidade: i.habilidade, inicio: i.inicio, fim: i.fim, situacao: i.situacao, naSemana: i.inicio <= s.fim && i.fim >= s.inicio }))
    .sort((a, b) => Number(b.naSemana) - Number(a.naSemana) || Number(a.situacao === 'dado') - Number(b.situacao === 'dado') || a.inicio.localeCompare(b.inicio) || a.tema.localeCompare(b.tema, 'pt-BR'));
}
/** Texto de material para o pedido: um bloco por tema, cortado por tema e no total. */
export function materialDosTemas(itens: Pick<ItemConteudo, 'tema' | 'material'>[]) {
  let total = '';
  for (const i of itens) {
    if (!i.material.trim()) continue;
    const bloco = `Tema: ${i.tema}\n${i.material.trim().slice(0, LIMITE_MATERIAL_TEMA)}`;
    total = (total ? `${total}\n\n` : '') + bloco;
    if (total.length >= LIMITE_MATERIAL_TOTAL) return total.slice(0, LIMITE_MATERIAL_TOTAL);
  }
  return total;
}
export const CODIGO_BNCC = /^(EI|EF|EM)\d{2}[A-Z]{2,3}\d{2,3}$/;
