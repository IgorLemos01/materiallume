// Repositório de demonstração exclusivo do modo E2E autenticado, sem banco remoto. Imita o contrato da 0072, em pequeno.
import { cookies } from 'next/headers';
import { cookieSessaoTeste, lerContextoTeste, modoTesteAtivo } from '../../../../lib/sessao-teste';
import { chaveSerie, codigoDestino, serieConclui, serieDestino, temEnsinoMedio } from './serie';
import { erroRpc, type Dados, type Entrada, type Movimento, type Referencias, type ResultadoAplicar, type Resposta, type Simulacao, type Virada } from './modelo';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ESCOLA = id(1);
const ORIGEM = 2026;
const turmasOrigem = [
  { id: id(10), codigo: 'EF1-MA', nome: '1º ano A', serie: '1º ano', turno: 'manha' as const },
  { id: id(11), codigo: 'EF2-MA', nome: '2º ano A', serie: '2º ano', turno: 'manha' as const },
  { id: id(12), codigo: 'EF9-MA', nome: '9º ano A', serie: '9º ano', turno: 'manha' as const },
];
const alunos = [
  { id: id(100), nome: 'Aluno de demonstração 1', matricula: 'D001', turma: id(10) },
  { id: id(101), nome: 'Aluno de demonstração 2', matricula: 'D002', turma: id(10) },
  { id: id(102), nome: 'Aluno de demonstração 3', matricula: 'D003', turma: id(10) },
  { id: id(103), nome: 'Aluno de demonstração 4', matricula: 'D004', turma: id(11) },
  { id: id(104), nome: 'Aluno de demonstração 5', matricula: 'D005', turma: id(11) },
  { id: id(105), nome: 'Aluno de demonstração 6', matricula: 'D006', turma: id(12) },
];
type Estado = { viradas: { virada: Virada; pedido: string; plano: string }[]; lancado: boolean };
const g = globalThis as typeof globalThis & { viradaTeste?: Map<string, Estado> };
async function contexto() {
  if (!modoTesteAtivo()) throw new Error('Teste indisponível');
  const token = (await cookies()).get(cookieSessaoTeste)?.value;
  const c = lerContextoTeste(token);
  if (!c || c.perfil !== 'direcao') return null;
  const mapa: Map<string, Estado> = g.viradaTeste ??= new Map();
  if (!mapa.has(token!)) mapa.set(token!, { viradas: [], lancado: false });
  return { c, estado: mapa.get(token!)! };
}
export async function carregarTeste(escola?: string): Promise<Dados | null> {
  const ctx = await contexto();
  if (!ctx || escola && escola !== ESCOLA) return null;
  return { escolas: [{ id: ESCOLA, nome: 'Escola de demonstração' }], escolaId: ESCOLA, hoje: `${ORIGEM}-12-13`, fuso: 'America/Sao_Paulo', direcao: true, viradas: ctx.estado.viradas.map(v => v.virada), indisponivel: ctx.c.cenario === 'ausente' };
}
export async function referenciasTeste(escola: string): Promise<Resposta<Referencias>> {
  if (!await contexto() || escola !== ESCOLA) return erroRpc('42501');
  return { ok: true, dados: { alunos: alunos.map(({ id, nome, matricula }) => ({ id, nome, matricula })), turmas: turmasOrigem.map(({ id, codigo, nome }) => ({ id, codigo, nome })), professores: [{ id: id(2), nome: 'Professor de demonstração' }] } };
}
function calcular(e: Entrada): Simulacao {
  type Destino = { codigo: string; serie: string | null; turno: Entrada['turmasNovas'][number]['turno']; origens: string[]; conflito: string | null; auto?: boolean };
  const destinos = new Map<string, Destino>();
  const semSucessora: Destino[] = [];
  const medio = temEnsinoMedio(turmasOrigem.map(t => t.serie));
  for (const t of turmasOrigem) {
    const aj = e.turmas.find(x => x.origem === t.id);
    const serie = aj?.serie ?? serieDestino(t.serie, medio);
    const codigo = aj?.codigo ?? (aj?.serie ? t.codigo : codigoDestino(t.codigo, t.serie, medio));
    const turno = aj?.turno ?? t.turno;
    // Sem sucessora: aparece como conflito, mas não reserva o código nem passa o conflito a outra turma.
    if (!serie) { semSucessora.push({ codigo, serie: null, turno, origens: [t.id], conflito: serieConclui(t.serie, medio) ? 'serie_conclui' : 'serie_sem_sucessor' }); continue; }
    const antigo = destinos.get(codigo);
    if (antigo) {
      antigo.origens.push(t.id);
      // Dois destinos no mesmo código: série ou turno diferentes divergem; o resto só junta se a direção pediu.
      antigo.conflito ??= chaveSerie(antigo.serie) !== chaveSerie(serie) || antigo.turno !== turno ? 'destinos_divergentes' : antigo.auto || !aj?.codigo ? 'codigo_repetido' : null;
    } else destinos.set(codigo, { codigo, serie, turno, origens: [t.id], conflito: null, auto: !aj?.codigo });
  }
  for (const n of e.turmasNovas) destinos.set(n.codigo, { ...n, origens: [], conflito: null });
  const movimentos: Movimento[] = alunos.map(a => {
    const d = e.alunos.find(x => x.aluno === a.id);
    const origem = turmasOrigem.find(t => t.id === a.turma)!;
    const base = { matricula: id(1000 + Number(a.id.slice(-3))), aluno: a.id, origem: a.turma };
    if (d?.acao === 'saiu') return { ...base, acao: 'saiu', destino: null, motivo: null };
    if (d?.acao === 'retido' || d?.acao === 'outra_turma') {
      const alvo = destinos.get(d.destino ?? '');
      const motivo = !alvo ? 'destino_inexistente' : d.acao === 'retido' && chaveSerie(alvo.serie) !== chaveSerie(origem.serie) ? 'retencao_exige_mesma_serie' : null;
      return { ...base, acao: d.acao, destino: d.destino ?? null, motivo };
    }
    const proprio = [...destinos.values(), ...semSucessora].find(x => x.origens.includes(a.turma))!;
    return { ...base, acao: 'promovido', destino: proprio.conflito ? null : proprio.codigo, motivo: proprio.conflito };
  });
  const turmas = [...destinos.values(), ...semSucessora].map(t => {
    const lista = movimentos.filter(m => m.destino === t.codigo && !m.motivo).map(m => m.aluno);
    return { codigo: t.codigo, serie: t.serie ?? '', turno: t.turno, destino: null, origens: t.origens, criar: lista.length > 0, conflito: t.conflito, alunos: lista };
  });
  const conta = (a: Movimento['acao']) => movimentos.filter(m => m.acao === a && !m.motivo).length;
  const versao = String([...JSON.stringify(e.turmasNovas)].length + (JSON.stringify(e.turmas).length));
  return { escola: ESCOLA, origem: e.origem, destino: e.destino, versao: `v-${versao}`, turmas, movimentos,
    conflitos: turmas.filter(t => t.conflito).map(t => ({ codigo: t.codigo, origens: t.origens, conflito: t.conflito! })),
    lotacoesPropostas: [{ origem: id(11), destino: turmas.find(t => t.origens.includes(id(11)))?.codigo ?? 'EF3-MA', pessoa: id(2), componente: 'Matemática' }],
    resumo: { alunos: movimentos.length, promovidos: conta('promovido'), retidos: conta('retido'), outraTurma: conta('outra_turma'), saem: conta('saiu'), semDestino: movimentos.filter(m => m.motivo).length, turmasCriadas: turmas.filter(t => t.criar).length } };
}
export async function simularTeste(e: Entrada): Promise<Resposta<Simulacao>> {
  const ctx = await contexto();
  if (!ctx || e.escola !== ESCOLA) return erroRpc('42501');
  if (ctx.c.cenario === 'ausente') return erroRpc('42883');
  return { ok: true, dados: calcular(e) };
}
export async function aplicarTeste(p: { entrada: Entrada; versao: string; pedido: string }): Promise<Resposta<ResultadoAplicar>> {
  const ctx = await contexto();
  if (!ctx || p.entrada.escola !== ESCOLA) return erroRpc('42501');
  const previa = ctx.estado.viradas.find(v => v.pedido === p.pedido);
  const sim = calcular(p.entrada);
  if (previa) return { ok: true, dados: { virada: previa.virada.virada, matriculasEncerradas: sim.resumo.alunos, matriculasCriadas: sim.resumo.promovidos + sim.resumo.retidos + sim.resumo.outraTurma, turmasCriadas: sim.resumo.turmasCriadas, lotacoesPropostas: sim.lotacoesPropostas, desfeita: false } };
  if (sim.versao !== p.versao) return erroRpc('40001');
  if (sim.resumo.semDestino > 0 || ctx.estado.viradas.some(v => !v.virada.desfeitaEm)) return erroRpc('55000', 'Esta escola já virou este ano');
  const criadas = sim.resumo.promovidos + sim.resumo.retidos + sim.resumo.outraTurma;
  const virada: Virada = { virada: id(5000 + ctx.estado.viradas.length), origem: p.entrada.origem, destino: p.entrada.destino, aplicadaEm: new Date().toISOString(), desfeitaEm: null, matriculasCriadas: criadas, turmasCriadas: sim.resumo.turmasCriadas, motivoSemDesfazer: null };
  ctx.estado.viradas.push({ virada, pedido: p.pedido, plano: p.versao });
  return { ok: true, dados: { virada: virada.virada, matriculasEncerradas: sim.resumo.alunos, matriculasCriadas: criadas, turmasCriadas: sim.resumo.turmasCriadas, lotacoesPropostas: sim.lotacoesPropostas, desfeita: false } };
}
export async function desfazerTeste(p: { escola: string; virada: string }): Promise<Resposta<{ desfeita: true }>> {
  const ctx = await contexto();
  if (!ctx || p.escola !== ESCOLA) return erroRpc('42501');
  const v = ctx.estado.viradas.find(x => x.virada.virada === p.virada);
  if (!v) return erroRpc('22023');
  v.virada.desfeitaEm ??= new Date().toISOString();
  return { ok: true, dados: { desfeita: true } };
}
