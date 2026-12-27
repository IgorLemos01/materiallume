import type { ProvaDoBanco } from '../../../../../lib/professor/provas';
import type { PedidoCorrecao } from '../../../../../lib/correcao/correcao';
export type Edicao = { ativa: boolean; lida: string; pontos: string; antes: string; pontuar: boolean };
export function preparar(prova: ProvaDoBanco, alunoId: string, edicoes: Record<string, Edicao>) {
  const ausente = prova.ausentes.includes(alunoId);
  const nota = prova.notas.find(n => n.alunoId === alunoId);
  let total = nota?.valor ?? 0;
  const itens: PedidoCorrecao['itens'] = [];
  for (const q of prova.questoes) {
    const e = edicoes[q.id];
    if (!e && ausente) throw new Error('Confira todas as questões da prova.');
    if (!e || (!e.ativa && !ausente)) continue;
    const lida = e.lida.trim();
    if (q.tipo === 'objetiva' && !/^[A-E]?$/.test(lida)) throw new Error('Escolha A a E ou deixe em branco.');
    const item: PedidoCorrecao['itens'][number] = { questaoId: q.id, lida };
    if (q.tipo === 'objetiva') {
      const anterior = prova.respostas.find(r => r.questaoId === q.id && r.alunoId === alunoId)?.lida.trim().toUpperCase() ?? '';
      total += Number(lida !== '' && lida === q.gabarito) * q.peso - (ausente ? 0 : Number(anterior !== '' && anterior === q.gabarito) * q.peso);
    } else if (e.pontuar || ausente) {
      const pontos = Number(e.pontos), antes = ausente ? 0 : Number(e.antes);
      if (!e.pontos.trim() || (!ausente && !e.antes.trim()) || !Number.isFinite(pontos) || !Number.isFinite(antes) || pontos < 0 || antes < 0 || pontos > q.peso || antes > q.peso)
        throw new Error(`Confira os pontos da questão ${q.numero}: de zero a ${q.peso}.`);
      Object.assign(item, { pontos, ...(ausente ? {} : { pontosAntes: antes }) });
      total += pontos - antes;
    }
    itens.push(item);
  }
  total = Math.round((total + Number.EPSILON) * 100) / 100;
  if (!itens.length) throw new Error('Marque ao menos uma questão para corrigir.');
  if (total < 0 || total > prova.questoes.reduce((s, q) => s + q.peso, 0)) throw new Error('O total ficou fora do limite da prova. Confira os pontos anteriores.');
  return { itens, total, valorEsperado: ausente ? null : nota?.valor ?? null };
}
