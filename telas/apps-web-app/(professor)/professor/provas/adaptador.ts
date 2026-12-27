import { RespostaComModeloSchema, type RespostaComModelo } from '../../../../lib/professor/leitura';
import { AvaliacaoSchema, QuestaoSchema, NotaSchema, LIMITE_CONFIANCA, type Avaliacao, type Questao, type Nota } from '../../../../../../packages/contracts/src/provas';

export type Item = { resposta: RespostaComModelo; questao: Questao; dupla: boolean; recorte: string; zero: boolean };
export type Revisao = { avaliacao: Avaliacao; turma: string; itens: Item[]; notas: Nota[] };
export interface AdaptadorRevisao {
  listar(): Promise<Revisao[]>;
  decidir(avaliacao: string, resposta: string, acao: 'aceitar' | 'corrigir' | 'zerar', texto: string, pontos: number): Promise<Revisao[]>;
  confirmar(avaliacao: string): Promise<Revisao[]>;
  publicar(avaliacao: string): Promise<Revisao[]>;
}
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const instante = '2026-12-10T12:00:00Z';
export const pendente = (i: Item) => i.resposta.fonte !== 'professor' && (i.dupla || i.resposta.confianca < LIMITE_CONFIANCA || i.resposta.revisaoPendente);
function recorte(texto: string): string {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="160" viewBox="0 0 480 160"><rect width="480" height="160" fill="#fffdf5"/><path d="M20 60H460M20 110H460" stroke="#cbd5df"/><text x="30" y="98" font-family="serif" font-style="italic" font-size="32" fill="#18334c">${texto}</text></svg>`)}`;
}
export function criarAdaptadorMemoria(cenario = ''): AdaptadorRevisao {
  let dados: Revisao[] = [1, 2].map((n) => {
    const avaliacao = AvaliacaoSchema.parse({ id: id(n), turmaId: id(10 + n), titulo: n === 1 ? 'Frações e proporções' : 'Leitura e interpretação', disciplina: n === 1 ? 'Matemática' : 'Português', data: '2026-12-10', criadoEm: instante });
    const itens = [1, 2, 3].map((k): Item => {
      const objetiva = k === 2;
      const questao = QuestaoSchema.parse({ id: id(n * 100 + k), avaliacaoId: avaliacao.id, numero: k, tipo: objetiva ? 'objetiva' : 'escrita', gabarito: objetiva ? 'B' : null, peso: 2, habilidade: 'EF06MA01' });
      return { questao, dupla: objetiva, zero: false, recorte: recorte(objetiva ? 'A ●    B ●    C ○' : k === 1 ? '3 / 4' : '1 / 2'), resposta: RespostaComModeloSchema.parse({ id: id(n * 1000 + k), questaoId: questao.id, alunoId: id(20), lida: objetiva ? 'A, B' : k === 1 ? '3/4' : '1/2', confianca: objetiva ? 0.96 : k === 1 ? 0.72 : 0.99, fonte: objetiva ? 'omr' : 'ocr', revisaoPendente: k === 1, lidaEm: instante, lidoPorModelo: objetiva ? null : k === 1 ? 'local:visao-escola' : 'gemini-2.5-flash' }) };
    });
    return { avaliacao, turma: 'Turma de demonstração', itens, notas: [NotaSchema.parse({ id: id(n + 50), avaliacaoId: avaliacao.id, alunoId: id(20), valor: 0, estado: 'rascunho', confirmadaPor: null, confirmadaEm: null })] };
  });
  // Pontuação explícita: OCR transcreve, não atribui nota a respostas escritas.
  const pontos = new Map<string, number>();
  const ler = () => structuredClone(dados);
  function acesso() { if (cenario === 'sem-permissao') throw new Error('Sem permissão para revisar esta turma.'); }
  function obter(avaliacao: string) { acesso(); const r = dados.find(d => d.avaliacao.id === avaliacao); if (!r) throw new Error('Avaliação não encontrada.'); return r; }
  return {
    async listar() { acesso(); if (cenario === 'erro') throw new Error('Não foi possível carregar as avaliações.'); return cenario === 'vazio' ? [] : ler(); },
    async decidir(avaliacao, resposta, acao, texto, valor) {
      const r = obter(avaliacao);
      if (r.notas.some(n => n.estado !== 'rascunho')) throw new Error('As notas já foram confirmadas.');
      const i = r.itens.find(i => i.resposta.id === resposta);
      if (!i) throw new Error('Resposta não encontrada.');
      const lida = acao === 'zerar' ? '' : acao === 'aceitar' ? i.resposta.lida : texto.trim();
      if (acao !== 'zerar' && (!lida || lida.length > 2000)) throw new Error('Informe uma resposta de até 2.000 caracteres.');
      if (i.questao.tipo === 'objetiva' && acao !== 'zerar' && !/^[A-E]$/.test(lida)) throw new Error('Escolha uma única alternativa de A a E.');
      if (!Number.isFinite(valor) || valor < 0 || valor > i.questao.peso) throw new Error('A pontuação deve estar entre zero e o peso da questão.');
      pontos.set(resposta, acao === 'zerar' ? 0 : i.questao.tipo === 'objetiva' ? Number(lida === i.questao.gabarito) * i.questao.peso : valor);
      i.resposta = RespostaComModeloSchema.parse({ ...i.resposta, lida, fonte: 'professor', confianca: 1, revisaoPendente: false });
      i.dupla = false; i.zero = acao === 'zerar';
      r.notas = r.notas.map(n => NotaSchema.parse({ ...n, valor: r.itens.filter(i => i.resposta.alunoId === n.alunoId).reduce((s, i) => s + (pontos.get(i.resposta.id) ?? 0), 0) }));
      return ler();
    },
    async confirmar(avaliacao) {
      const r = obter(avaliacao);
      if (r.itens.some(pendente) || r.itens.some(i => !pontos.has(i.resposta.id))) throw new Error('Revise e pontue todas as respostas antes de confirmar.');
      r.notas = r.notas.map(n => n.estado !== 'rascunho' ? n : NotaSchema.parse({ ...n, estado: 'confirmada', confirmadaPor: id(99), confirmadaEm: new Date().toISOString() }));
      return ler();
    },
    async publicar(avaliacao) {
      const r = obter(avaliacao);
      if (r.notas.some(n => n.estado === 'rascunho')) throw new Error('Confirme as notas antes de publicar.');
      r.notas = r.notas.map(n => NotaSchema.parse({ ...n, estado: 'publicada' })); return ler();
    },
  };
}
