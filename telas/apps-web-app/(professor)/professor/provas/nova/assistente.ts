'use server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { HabilidadeBnccSchema } from '../../../../../../../packages/contracts/src/provas';
import { QuestaoSugeridaSchema, type ItemConteudo, type QuestaoSugerida } from '../../../../../../../packages/contracts/src/conteudo';
import { responderProva } from '../../../../../lib/ia/servico';
import { contexto } from '../../copiloto/dados';
import { repositorio } from '../../conteudo/repositorio';
import { dataParaIso, LETRAS, MAX_ESCRITAS, MAX_OBJETIVAS } from './dominio';
import type { QuestaoTela, RespostaAssistente, RespostaCronograma } from './assistente-tipos';

const SEM_CRONOGRAMA = 'Sem cronograma cadastrado.';
const dataVisivel = (iso: string) => iso.split('-').reverse().join('/');
const periodo = (i: ItemConteudo) => `${dataVisivel(i.inicio)} a ${dataVisivel(i.fim)}`;
const erroTela = (e: unknown, padrao: string) => e instanceof Error && e.message.startsWith('Você não') ? e.message : padrao;

const Escopo = z.object({ turmaId: z.uuid(), disciplina: z.string().trim().min(1).max(100) });

/** Temas do cronograma da turma, lidos no servidor. Sem o material: ele não precisa ir ao navegador. */
export async function listarTemas(entrada: unknown): Promise<RespostaCronograma> {
  const p = Escopo.safeParse(entrada);
  if (!p.success) return { ok: false, mensagem: 'Escolha a turma e a disciplina.' };
  try {
    const itens = await (await repositorio(p.data.turmaId)).listar(p.data.disciplina);
    return { ok: true, temas: itens.map(i => ({ id: i.id, tema: i.tema, periodo: periodo(i), situacao: i.situacao, habilidade: i.habilidade ?? '' })) };
  } catch (e) { return { ok: false, mensagem: erroTela(e, 'Não foi possível ler o cronograma. Tente novamente.') }; }
}

const QuestaoRascunho = z.object({
  tipo: z.enum(['objetiva', 'escrita']),
  enunciado: z.string().max(4000),
  alternativas: z.record(z.string(), z.string().max(1000)),
  gabarito: z.string().max(2000),
  habilidade: z.string().max(20),
  dificuldade: z.enum(['facil', 'media', 'dificil']),
  conteudoId: z.uuid().optional(),
  trecho: z.string().max(20000).optional(),
});
const Pedido = Escopo.extend({
  data: z.string(),
  rascunho: z.array(QuestaoRascunho).max(22),
  pedido: z.discriminatedUnion('tipo', [
    z.object({ tipo: z.literal('dicas') }),
    z.object({ tipo: z.enum(['sugerir', 'montar']), itemIds: z.array(z.uuid()).min(1).max(200), objetivas: z.number().int().min(0).max(MAX_OBJETIVAS), escritas: z.number().int().min(0).max(MAX_ESCRITAS), dificuldade: z.enum(['facil', 'media', 'dificil']).optional(), } ),
  ]),
});

/** Questão do rascunho no formato do agente. Sem tema conhecido, não entra no cálculo das dicas. */
function paraAgente(q: z.infer<typeof QuestaoRascunho>, n: number, cronograma: ItemConteudo[]): QuestaoSugerida | null {
  const hab = q.habilidade.trim().toUpperCase();
  const conteudoId = q.conteudoId ?? cronograma.find(i => hab && i.habilidade === hab)?.id;
  if (!conteudoId) return null;
  const alt = Object.fromEntries(LETRAS.map(l => [l, q.alternativas[l]?.trim() || '-']));
  const habilidade = HabilidadeBnccSchema.safeParse(hab).success ? hab : null;
  const base = { enunciado: q.enunciado.trim() || `Questão ${n}`, habilidade, conteudoId, trechoFonte: q.trecho?.trim() || '-', dificuldade: q.dificuldade };
  const r = QuestaoSugeridaSchema.safeParse(q.tipo === 'objetiva'
    ? { ...base, tipo: 'objetiva', alternativas: alt, gabarito: LETRAS.includes(q.gabarito as never) ? q.gabarito : 'A' }
    : { ...base, tipo: 'escrita', gabarito: q.gabarito.trim() || '-' });
  return r.success ? r.data : null;
}

/** Só para o E2E: sem rede e sem modelo, a resposta nasce do material cadastrado. */
function respostaDeTeste(itens: ItemConteudo[], itemIds: string[], objetivas: number, escritas: number): QuestaoSugerida[] {
  const item = itens.find(i => itemIds.includes(i.id)) ?? itens[0]!;
  const trechoFonte = item.material.slice(0, Math.max(15, Math.min(60, item.material.length)));
  const alternativas = { A: 'Parte de um todo', B: 'O dobro', C: 'Nenhuma', D: 'Todas', E: 'Metade de nada' };
  const obj = Array.from({ length: Math.min(objetivas, 3) }, (_, n): QuestaoSugerida => ({ tipo: 'objetiva', enunciado: `Pergunta de teste ${n + 1} sobre ${item.tema}`, alternativas, gabarito: 'A', habilidade: item.habilidade, conteudoId: item.id, trechoFonte, dificuldade: 'media' }));
  const esc = Array.from({ length: Math.min(escritas, 1) }, (_, n): QuestaoSugerida => ({ tipo: 'escrita', enunciado: `Explique de teste ${n + 1} sobre ${item.tema}`, gabarito: 'Resposta esperada de teste', habilidade: item.habilidade, conteudoId: item.id, trechoFonte, dificuldade: 'dificil' }));
  return [...obj, ...esc];
}

export async function consultarAssistente(entrada: unknown): Promise<RespostaAssistente> {
  const p = Pedido.safeParse(entrada);
  if (!p.success) return { ok: false, mensagem: 'Confira turma, disciplina e pedido.' };
  const dataProva = dataParaIso(p.data.data);
  if (!dataProva) return { ok: false, mensagem: 'Informe a data da prova em DD/MM/AAAA.' };
  try {
    const c = await contexto();
    const cronograma = await (await repositorio(p.data.turmaId)).listar(p.data.disciplina);
    if (!cronograma.length) return { ok: false, mensagem: SEM_CRONOGRAMA };
    const { pedido } = p.data;
    const teste = c.teste ? (await cookies()).get('lume_e2e_prova_ia')?.value : undefined;
    if (teste === 'fora') return { ok: false, mensagem: 'A IA não está disponível agora. Você pode seguir sem ela.' };

    if (pedido.tipo === 'dicas') {
      const rascunho = p.data.rascunho.flatMap((q, i) => paraAgente(q, i + 1, cronograma) ?? []);
      const r = await responderProva({ tipo: 'dicas', cronograma, dataProva, rascunho });
      if (!r.ok) return { ok: false, mensagem: r.mensagem };
      return { ok: true, tipo: 'dicas', dicas: 'dicas' in r.valor ? r.valor.dicas.map(d => d.texto) : [] };
    }

    const jaNoRascunho = p.data.rascunho.map(q => q.enunciado.trim()).filter(Boolean);
    let questoes: QuestaoSugerida[];
    const avisos: string[] = [];
    let revisar = false;
    let conferir = new Set<number>();
    if (teste === 'ok') {
      questoes = respostaDeTeste(cronograma, pedido.itemIds, pedido.objetivas, pedido.escritas);
      if (pedido.tipo === 'montar') conferir = new Set([1]);
    } else {
      const r = await responderProva({ tipo: pedido.tipo, cronograma, dataProva, itemIds: pedido.itemIds, objetivas: pedido.objetivas, escritas: pedido.escritas, ...(pedido.dificuldade ? { dificuldade: pedido.dificuldade } : {}), jaNoRascunho });
      if (!r.ok) return { ok: false, mensagem: r.mensagem };
      if (!('prova' in r.valor)) return { ok: false, mensagem: 'A IA não respondeu como esperado.' };
      const v = r.valor.prova;
      questoes = v.questoes;
      conferir = new Set(v.questoes.flatMap((q, i) => (q as { conferirGabarito?: boolean }).conferirGabarito ? [i] : []));
      revisar = v.rascunho;
      for (const s of v.semMaterial) avisos.push(`O tema "${s.tema}" não tem material suficiente.`);
      if (v.foraDaData.length) avisos.push('Algum tema escolhido só começa depois da prova.');
      if (v.descartadas.length) avisos.push(`${v.descartadas.length} ${v.descartadas.length === 1 ? 'sugestão foi descartada' : 'sugestões foram descartadas'} na conferência.`);
    }
    const porId = new Map(cronograma.map(i => [i.id, i]));
    let saida: QuestaoTela[] = questoes.map((q, i) => {
      const item = porId.get(q.conteudoId);
      return {
        uid: crypto.randomUUID(), tipo: q.tipo, enunciado: q.enunciado, gabarito: q.gabarito, habilidade: q.habilidade ?? '', dificuldade: q.dificuldade,
        alternativas: q.tipo === 'objetiva' ? q.alternativas : { A: '', B: '', C: '', D: '', E: '' },
        origem: { conteudoId: q.conteudoId, tema: item?.tema ?? 'Tema', periodo: item ? periodo(item) : '', trecho: q.trechoFonte },
        ...(conferir.has(i) ? { conferirGabarito: true } : {}),
      };
    });
    // Com IA de verdade a dificuldade já foi pedida ao agente; o filtro fica só na resposta de teste.
    if (pedido.dificuldade && teste === 'ok') {
      const antes = saida.length;
      saida = saida.filter(q => q.dificuldade === pedido.dificuldade);
      if (saida.length < antes) avisos.push('Mostrando só a dificuldade escolhida.');
    }
    // Medição de 12/12/2026: a IA rotula certo, mas a questão "difícil" costuma sair mais fácil.
    if (pedido.dificuldade && teste !== 'ok' && saida.length) avisos.push('Confira se o nível das questões é o que você quer. A IA costuma errar para o mais fácil.');
    if (!saida.length) avisos.push('Nenhuma questão válida veio desta vez. Tente de novo ou escreva a sua.');
    return { ok: true, tipo: 'questoes', questoes: saida, avisos, revisar };
  } catch (e) { return { ok: false, mensagem: erroTela(e, 'Não foi possível consultar o assistente agora. Você pode seguir sem ele.') }; }
}
