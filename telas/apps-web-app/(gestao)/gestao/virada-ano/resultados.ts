import type { ResultadoAno } from '@lume/contracts';
import { chaveSerie } from './serie';
import type { Ajustes, Movimento, Simulacao } from './modelo';

type Turno = Simulacao['turmas'][number]['turno'];
/** Turma do ano novo que já existe. A simulação só lista as que recebem alguém. */
export type TurmaPronta = { codigo: string; serie: string; turno: Turno };
/** Só ids e situação. `usaResultado` é falso quando a escola não definiu a média: a virada segue como antes. */
export type Sugestoes = { usaResultado: boolean; passou: string[]; retidos: Record<string, { serie: string; turno: Turno }>; prontas: TurmaPronta[] };

/** Uma decisão vigente prevalece. Sem todas as matérias fechadas e aprovadas, a escola precisa decidir. */
export function sugerirResultados(turmas: { serie: string; turno: Turno; resultado: ResultadoAno }[], prontas: TurmaPronta[] = []): Sugestoes {
  const s: Sugestoes = { usaResultado: false, passou: [], retidos: {}, prontas };
  for (const t of turmas) for (const a of t.resultado.itens) {
    if (a.decisao || a.materias.some(m => m.situacao !== null)) s.usaResultado = true;
    if (a.decisao) s.retidos[a.alunoId] = { serie: t.serie, turno: t.turno };
    else if (a.materias.length && a.materias.every(m => !m.previa && (m.situacao === 'aprovado' || m.situacao === 'aprovado_na_recuperacao'))) s.passou.push(a.alunoId);
  }
  return s;
}

/**
 * Ajustes iniciais, só para quem está na simulação. O retido vai para a turma comum da mesma série e turno no ano novo;
 * com mais de uma opção, ou nenhuma, a direção escolhe. Nunca se cria turma só de retidos.
 */
export function ajustesIniciais(sim: Pick<Simulacao, 'turmas' | 'movimentos'>, s: Sugestoes): Ajustes {
  const passou = new Set(s.passou);
  const alunos: Ajustes['alunos'] = {};
  const turmas = [...sim.turmas.filter(t => !t.conflito), ...s.prontas.filter(p => !sim.turmas.some(t => t.codigo === p.codigo))];
  for (const { aluno } of sim.movimentos) {
    const r = s.retidos[aluno];
    if (r) {
      const opcoes = turmas.filter(t => chaveSerie(t.serie) === chaveSerie(r.serie) && t.turno === r.turno);
      alunos[aluno] = opcoes.length === 1 ? { acao: 'retido', destino: opcoes[0]!.codigo } : { acao: 'retido' };
    } else if (!s.usaResultado || passou.has(aluno)) alunos[aluno] = { acao: 'promovido' };
  }
  return { turmas: {}, novas: [], alunos };
}

/** Falta decidir: ninguém escolheu a situação, ou a situação pede uma turma que não foi escolhida. */
export function faltaEscolher(m: Pick<Movimento, 'aluno'>, a: Ajustes): boolean {
  const d = a.alunos[m.aluno];
  return !d || ((d.acao === 'retido' || d.acao === 'outra_turma') && !d.destino);
}
