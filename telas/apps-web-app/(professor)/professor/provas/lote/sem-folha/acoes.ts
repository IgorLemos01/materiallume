'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { carregarResultados } from '../../resultados/dados';
import { contextoProfessor, desmarcarAusente, gravarDigitacao, lerRespostasDigitadas, marcarAusente, type ResultadoAusencia } from './dados';
import { apagadas, diferencas, FRASES, FRASES_AUSENCIA, FRASES_ERRO, lerDigitacao, type DiferencaDeResposta } from './dominio';

export type EstadoDigitacao = {
  ok?: boolean;
  mensagem?: string;
  valores?: Record<string, string>;
  tentativa?: number;
  /** Código estável para a tela decidir entre conflito, confirmação de branco e erro comum. */
  codigo?: string;
  /** Quantas respostas já salvas seriam apagadas; a tela confirma exatamente esse número. */
  apagaria?: number;
  conflito?: DiferencaDeResposta[];
  /** Versão nova depois de uma gravação bem-sucedida; a tela atualiza o campo escondido. */
  versao?: string;
};
export type EstadoAusencia = { ok?: boolean; mensagem?: string; tentativa?: number };
const Id = z.uuid();

/** Marcar/desfazer ausente. Cada envio autentica de novo; a prova é conferida contra a lista do professor. */
export async function acaoAusente(anterior: EstadoAusencia, dados: FormData): Promise<EstadoAusencia> {
  const tentativa = (anterior.tentativa ?? 0) + 1;
  const falha = (r: ResultadoAusencia): EstadoAusencia => ({ ok: FRASES_AUSENCIA[r].ok, mensagem: FRASES_AUSENCIA[r].texto, tentativa });
  try {
    const operacao = z.enum(['marcar', 'desmarcar']).safeParse(dados.get('operacao'));
    const avaliacaoId = Id.safeParse(dados.get('avaliacaoId'));
    const alunoId = Id.safeParse(dados.get('alunoId'));
    if (!operacao.success || !avaliacaoId.success || !alunoId.success) return falha('sem_acesso');
    const c = await contextoProfessor();
    if (!c) return falha('sem_acesso');
    const prova = (await carregarResultados()).dados?.find(p => p.avaliacao.id === avaliacaoId.data);
    if (!prova) return falha('sem_acesso');
    const r = operacao.data === 'marcar'
      ? await marcarAusente(c, avaliacaoId.data, alunoId.data)
      : await desmarcarAusente(c, avaliacaoId.data, alunoId.data);
    if (r === 'marcada' || r === 'desmarcada' || r === 'ja_ausente' || r === 'nao_ausente') {
      revalidatePath('/professor/provas/lote/sem-folha');
      revalidatePath('/professor/provas/resultados');
    }
    return falha(r);
  } catch {
    return falha('indisponivel');
  }
}

export async function digitarRespostas(anterior: EstadoDigitacao, dados: FormData): Promise<EstadoDigitacao> {
  const tentativa = (anterior.tentativa ?? 0) + 1;
  const falha = (mensagem: string, valores?: Record<string, string>, codigo?: string): EstadoDigitacao => ({ ok: false, mensagem, valores, tentativa, codigo });
  try {
    const avaliacaoId = Id.safeParse(dados.get('avaliacaoId')); const alunoId = Id.safeParse(dados.get('alunoId'));
    if (!avaliacaoId.success || !alunoId.success) return falha('Escolha a prova e o aluno de novo.');
    const c = await contextoProfessor();
    if (!c) return falha('Sem permissão. Entre com seu perfil de professor.');
    const prova = (await carregarResultados()).dados?.find(p => p.avaliacao.id === avaliacaoId.data);
    if (!prova) return falha('Sem permissão para esta prova.');
    const lido = lerDigitacao(prova.questoes, dados);
    if (!lido.ok) return falha(lido.erro, lido.valores);
    const brutoVersao = dados.get('versao');
    const versao = typeof brutoVersao === 'string' ? brutoVersao.trim() : '';
    if (!versao) return falha(FRASES.versao_ausente.texto, lido.valores, 'versao_ausente');
    const confirmar = z.coerce.number().int().min(0).max(50).safeParse(dados.get('confirmarBranco') ?? '0');
    const r = await gravarDigitacao(c, avaliacaoId.data, alunoId.data, lido.respostas, versao,
      confirmar.success ? confirmar.data : 0);
    if (r === 'sem_funcao') return falha(FRASES_ERRO.sem_funcao, lido.valores, 'sem_funcao');
    if (r === 'conflito') {
      const atual = await lerRespostasDigitadas(c, avaliacaoId.data, alunoId.data, prova.questoes);
      return {
        ok: false, codigo: 'conflito', mensagem: FRASES.conflito.texto, valores: lido.valores, tentativa,
        conflito: atual.ok ? diferencas(atual.dados.respostas, lido.respostas, prova.questoes) : [],
      };
    }
    if (r === 'branco_nao_confirmado') {
      const atual = await lerRespostasDigitadas(c, avaliacaoId.data, alunoId.data, prova.questoes);
      const quantas = atual.ok ? apagadas(atual.dados.respostas, lido.respostas) : 0;
      return {
        ok: false, codigo: 'branco_nao_confirmado', valores: lido.valores, tentativa, apagaria: quantas,
        mensagem: quantas > 0
          ? `${quantas} resposta(s) já salva(s) seriam apagadas. Confirme para salvar assim.`
          : 'Há respostas já salvas que seriam apagadas. Recarregue a página e confira antes de salvar.',
      };
    }
    if (r in FRASES) {
      const f = FRASES[r as keyof typeof FRASES];
      const atual = f.ok ? await lerRespostasDigitadas(c, avaliacaoId.data, alunoId.data, prova.questoes) : null;
      return { ok: f.ok, mensagem: f.texto, valores: lido.valores, tentativa, versao: atual?.ok ? atual.dados.versao : undefined };
    }
    return falha(FRASES_ERRO[r as keyof typeof FRASES_ERRO], lido.valores);
  } catch {
    return falha(FRASES_ERRO.indisponivel);
  }
}
