import { z } from 'zod';
import { AlunoSchema } from '../../../../../../packages/contracts/src/organizacao';
const Codigo = z.string().regex(/^\d{6}$/);
// Exclusão: nome digitado pela direção e chave do pedido (a mesma chave repete o resultado, sem refazer).
export const Pedido = z.discriminatedUnion('acao', [
  z.object({ aluno: AlunoSchema.shape.id, acao: z.enum(['exportar', 'previa']), codigo: Codigo }).strict(),
  z.object({ aluno: AlunoSchema.shape.id, acao: z.literal('excluir'), codigo: Codigo, nome: z.string().trim().min(1).max(200), pedido: z.uuid() }).strict(),
]);
const Json: z.ZodType<unknown> = z.lazy(() => z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(Json), z.record(z.string(), Json)]));
export const Exportacao = z.object({ versao: z.literal(1), aluno_id: z.uuid(), gerado_em: z.string(), cadastro: z.record(z.string(), Json), nao_incluido: z.array(z.object({ dado: z.string(), motivo: z.string() })) }).catchall(Json);
const Linhas = z.number().int().min(0);
const ExclusaoBase = z.object({ versao: z.literal(1), aluno_id: z.uuid(), base_legal: z.string(), inteligencia_artificial: z.string(),
  mantido: z.array(z.object({ tabela: z.string(), dado: z.string(), linhas: Linhas, motivo: z.string() })),
  anonimizado: z.array(z.object({ tabela: z.string(), dado: z.string(), o_que_saiu: z.string(), linhas: Linhas })),
  apagado: z.array(z.object({ tabela: z.string(), dado: z.string(), linhas: Linhas })) });
export const Previa = ExclusaoBase.extend({ previa: z.literal(true), gerado_em: z.string() });
export const Exclusao = ExclusaoBase.extend({ pedido: z.uuid(), excluido_em: z.string(), repetido: z.boolean() });
export type Previsto = z.infer<typeof Previa>;
export type Excluido = z.infer<typeof Exclusao>;
const rotulos: Record<string, string> = { versao: 'Versão', gerado_em: 'Gerado em', aluno_id: 'Identificador do aluno', cadastro: 'Cadastro', nome: 'Nome', matricula: 'Matrícula', pseudonimo: 'Pseudônimo', ativo: 'Ativo', criado_em: 'Criado em', escola: 'Escola', matriculas: 'Matrículas', presenca: 'Presença', respostas: 'Respostas', respostas_quiz: 'Respostas de quiz', folhas_de_prova: 'Folhas de prova', notas: 'Notas', consentimentos: 'Consentimentos', avisos_acolhimento: 'Avisos de acolhimento', aparelhos_atribuidos: 'Aparelhos atribuídos', contas_de_acesso: 'Contas de acesso', fontes: 'Fontes consultadas (quantidade de registros)', nao_incluido: 'O que não foi incluído e por quê', dado: 'Dado', motivo: 'Motivo', ano_letivo: 'Ano letivo', serie: 'Série', questao: 'Questão', avaliacao: 'Avaliação', responsavel: 'Responsável', versao_termo: 'Versão do termo', finalidades: 'Finalidades', confianca: 'Confiança', pagina: 'Página', observacao: 'Observação', situacao: 'Situação', disciplina: 'Disciplina', ocorrencias: 'Ocorrências', conselho_tutelar_comunicado_em: 'Conselho Tutelar comunicado em' };
export const rotular = (k: string) => rotulos[k] ?? (k.charAt(0).toUpperCase() + k.slice(1)).replaceAll('_', ' ');
export const escapar = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
function valor(v: string) {
  if (/^\d{4}-\d{2}-\d{2}(?:T[\d:.+-]+Z?)?$/.test(v) && !Number.isNaN(Date.parse(v))) {
    // Dia civil não sofre deslocamento de fuso.
    if (v.length === 10) return v.split('-').reverse().join('/');
    return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(v));
  }
  return v;
}
function renderizar(v: unknown): string {
  if (v === null) return 'Não informado';
  if (typeof v === 'string') return escapar(valor(v));
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.length ? `<ol>${v.map(x => `<li>${renderizar(x)}</li>`).join('')}</ol>` : '<p>Nenhum registro.</p>';
  return `<dl>${Object.entries(v as Record<string, unknown>).map(([k, x]) => `<dt>${escapar(rotular(k))}</dt><dd>${renderizar(x)}</dd>`).join('')}</dl>`;
}
export function arquivoHtml(dados: z.infer<typeof Exportacao>) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>Dados do aluno — Pedido da família</title><style>body{font:16px sans-serif;max-width:70rem;margin:2rem auto;padding:1rem;overflow-wrap:anywhere}dt{font-weight:bold;margin-top:1rem}dd{margin-left:1rem}li{margin-bottom:1rem}@media print{body{margin:0;padding:0}dt{break-after:avoid}}</style></head><body><h1>Dados do aluno</h1><p>Pedido da família. Datas no horário de Brasília. Este documento contém dados pessoais: entregue somente ao responsável autorizado.</p>${renderizar(dados)}</body></html>`;
}
const lista = (itens: string[]) => itens.length ? `<ul>${itens.map(i => `<li>${i}</li>`).join('')}</ul>` : '<p>Nada.</p>';
// Arquivo que a família recebe: o que foi mantido e por quê, o que foi anonimizado e o que foi apagado.
export function arquivoExclusaoHtml(r: Excluido) {
  const mantido = lista(r.mantido.map(m => `<strong>${escapar(m.dado)}</strong>: ${escapar(m.motivo)}`));
  const anonimizado = lista(r.anonimizado.filter(a => a.linhas > 0).map(a => `<strong>${escapar(a.dado)}</strong>: saiu ${escapar(a.o_que_saiu.charAt(0).toLowerCase() + a.o_que_saiu.slice(1))}.`));
  const apagado = lista([...r.apagado.filter(a => a.linhas > 0).map(a => escapar(a.dado)), escapar(r.inteligencia_artificial)]);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>Exclusão de dados do aluno — Pedido da família</title><style>body{font:16px sans-serif;max-width:70rem;margin:2rem auto;padding:1rem;overflow-wrap:anywhere}li{margin-bottom:.5rem}@media print{body{margin:0;padding:0}}</style></head><body><h1>Exclusão de dados do aluno</h1><p>Pedido da família atendido em ${escapar(valor(r.excluido_em))}. Número do pedido: ${escapar(r.pedido)}.</p><h2>O que mantivemos e por quê</h2><p>A escola é obrigada por lei a guardar o histórico escolar. Base legal: ${escapar(r.base_legal)}</p>${mantido}<h2>O que ficou sem o texto livre</h2>${anonimizado}<h2>O que foi apagado</h2>${apagado}</body></html>`;
}
