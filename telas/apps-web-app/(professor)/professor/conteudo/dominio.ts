import { contemNome } from '../../../../../../packages/ia/src/roteador/pseudonimizar';
import { ItemConteudoSchema, type ItemConteudo } from '../../../../../../packages/contracts/src/conteudo';
import { dataParaIso } from '../provas/nova/dominio';
export { ItemConteudoSchema, type ItemConteudo };
export const LIMITE_ARQUIVO_BYTES = 10 * 1024 * 1024;
export const LIMITE_MATERIAL = 20_000;
export const dataVisivel = (iso: string) => iso.split('-').reverse().join('/');
export const SEM_CORRETOR = { spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off', autoComplete: 'off' } as const;
export type LinhaPrevia = { linha: number; tema: string; habilidade: string; inicio: string; fim: string; erro: string | null };
export function lerPlanilha(texto: string): LinhaPrevia[] {
  return texto.split(/\r?\n/).flatMap((raw, i) => {
    if (!raw.trim()) return [];
    const colunas = raw.split('\t');
    const [tema = '', habilidade = '', inicio = '', fim = ''] = colunas.map(s => s.trim());
    let erro: string | null = null;
    if (colunas.length !== 4) erro = 'Cole quatro colunas: tema, habilidade, início e fim.';
    else if (!tema) erro = 'Informe o tema.';
    else if (habilidade && !/^(EI|EF|EM)\d{2}[A-Z]{2,3}\d{2,3}$/.test(habilidade)) erro = 'Habilidade BNCC inválida.';
    else if (!dataParaIso(inicio) || !dataParaIso(fim)) erro = 'Data inválida. Use DD/MM/AAAA.';
    else if (dataParaIso(fim)! < dataParaIso(inicio)!) erro = 'O fim deve ser igual ou posterior ao início.';
    return [{ linha: i + 1, tema, habilidade, inicio, fim, erro }];
  });
}
/** Escolhe os campos: a linha da prévia traz `linha` e `erro`, que o esquema estrito recusa. */
export function montarItem({ id, turmaId, disciplina, tema, habilidade, inicio, fim, material }: { id: string; turmaId: string; disciplina: string; tema: string; habilidade: string; inicio: string; fim: string; material: string }) {
  return ItemConteudoSchema.safeParse({ id, turmaId, disciplina, tema, material, habilidade: habilidade.trim() || null, inicio: dataParaIso(inicio), fim: dataParaIso(fim), situacao: 'previsto' });
}

const semAcento = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const celulasDaLinha = (linha: string) => {
  const t = linha.replace(/\u00a0/g, ' ').trim();
  if (t.includes('\t')) return t.split('\t').map(c => c.trim());
  if (t.includes('|')) return t.split('|').map(c => c.trim());
  if (t.includes(';')) return t.split(';').map(c => c.trim());
  return t.split(/\s{2,}/).map(c => c.trim()).filter(Boolean);
};
const NOMES_COLUNA = {
  tema: ['tema', 'conteudo', 'assunto'],
  habilidade: ['habilidade', 'bncc'],
  inicio: ['inicio', 'comeco', 'data inicial', 'data de inicio'],
  fim: ['fim', 'termino', 'data final', 'data de fim'],
} as const;
const HABILIDADE = '(?:EI|EF|EM)\\d{2}[A-Z]{2,3}\\d{2,3}';
const DATA = '\\d{2}\\/\\d{2}\\/\\d{4}';
const LINHA_COM_DATAS = new RegExp(`^(.+?)(?:\\s+(${HABILIDADE}))?\\s+(${DATA})(?:\\s*(?:a|à|até|ate|-|–)\\s*|\\s+)(${DATA})$`, 'i');

function linhaDoCronograma(linha: string) {
  const m = LINHA_COM_DATAS.exec(linha.replace(/\s+/g, ' ').trim());
  if (!m) return null;
  const [, tema = '', habilidade = '', inicio = '', fim = ''] = m;
  return tema.trim() ? { tema: tema.trim(), habilidade: habilidade.trim(), inicio, fim } : null;
}

/**
 * Reconhece uma tabela de cronograma no texto extraído. Só devolve quando há cabeçalho
 * inequívoco e todas as linhas viram datas válidas; na dúvida, o texto fica no material.
 * O retorno já está no formato de quatro colunas da prévia do F3-1.5.
 */
export function lerCronogramaDoTexto(texto: string): string | null {
  const linhas = texto.replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/\u00a0/g, ' ').trim());
  const iCabecalho = linhas.findIndex(l => {
    const c = semAcento(l);
    return c.includes('tema')
      && (c.includes('inicio') || c.includes('comeco') || c.includes('data inicial'))
      && (c.includes('fim') || c.includes('termino') || c.includes('data final'));
  });
  if (iCabecalho < 0) return null;
  const cabecalho = celulasDaLinha(linhas[iCabecalho]!);
  const coluna = Object.fromEntries((Object.keys(NOMES_COLUNA) as (keyof typeof NOMES_COLUNA)[])
    .map(chave => [chave, cabecalho.findIndex(c => NOMES_COLUNA[chave].some(nome => semAcento(c).includes(nome)))])) as Record<keyof typeof NOMES_COLUNA, number>;
  const indices = Object.values(coluna);
  const porColunas = indices.every(i => i >= 0) && new Set(indices).size === indices.length;

  const saida: string[] = [];
  for (const linha of linhas.slice(iCabecalho + 1)) {
    // Linha em branco depois de uma tabela encerra a leitura: o resto é texto do documento.
    if (!linha) {
      if (saida.length) break;
      continue;
    }
    if (!/\d{2}\/\d{2}\/\d{4}/.test(linha)) {
      // Cabeçalho repetido é ignorado; outra linha antes da primeira faz desistir.
      if (saida.length) break;
      if (semAcento(linha) === semAcento(linhas[iCabecalho]!)) continue;
      return null;
    }
    let item: { tema: string; habilidade: string; inicio: string; fim: string } | null = null;
    if (porColunas) {
      const c = celulasDaLinha(linha);
      const tema = c[coluna.tema]?.trim() ?? '';
      const habilidade = c[coluna.habilidade]?.trim() ?? '';
      const inicio = c[coluna.inicio]?.trim() ?? '';
      const fim = c[coluna.fim]?.trim() ?? '';
      if (tema && dataParaIso(inicio) && dataParaIso(fim)) item = { tema, habilidade, inicio, fim };
    }
    item ??= linhaDoCronograma(linha);
    if (!item || !item.tema || !dataParaIso(item.inicio) || !dataParaIso(item.fim)) return null;
    saida.push(`${item.tema}\t${item.habilidade}\t${item.inicio}\t${item.fim}`);
  }
  if (!saida.length) return null;
  const previa = lerPlanilha(saida.join('\n'));
  return previa.length === saida.length && previa.every(l => !l.erro) ? saida.join('\n') : null;
}

/** Mesma detecção do copiloto, sem enviar material a modelo. */
export function conteudoCitaAluno(item: Pick<ItemConteudo, 'tema' | 'material'>, nomes: { id: string; nome: string }[]) {
  const texto = `${item.tema}\n${item.material}`;
  return contemNome(texto, nomes) || /\baluno_[0-9a-f]{6}(?:[0-9a-f]{10})?\b/i.test(texto);
}
