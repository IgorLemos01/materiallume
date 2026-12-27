import type { Alternativas } from './dominio';

export type Dificuldade = 'facil' | 'media' | 'dificil';
export const NOME_DIFICULDADE: Record<Dificuldade, string> = { facil: 'Fácil', media: 'Média', dificil: 'Difícil' };

/** De onde a IA tirou a questão: tema, período e trecho do material do professor. */
export type Origem = { conteudoId: string; tema: string; periodo: string; trecho: string };

/** Questão no editor. `origem` marca a que veio da IA (só na tela; não vai para o banco). */
export type QuestaoTela = {
  uid: string;
  tipo: 'objetiva' | 'escrita';
  enunciado: string;
  alternativas: Alternativas;
  gabarito: string;
  habilidade: string;
  dificuldade: Dificuldade;
  /** Tema do cronograma a que a questão pertence (ajuda as dicas). */
  temaId?: string;
  origem?: Origem;
  /** A conferência por código não achou o mesmo gabarito: o professor decide. */
  conferirGabarito?: boolean;
};

export type TemaTela = { id: string; tema: string; periodo: string; situacao: 'previsto' | 'dado'; habilidade?: string };

export type RespostaCronograma =
  | { ok: true; temas: TemaTela[] }
  | { ok: false; mensagem: string };

export type RespostaAssistente =
  | { ok: true; tipo: 'dicas'; dicas: string[] }
  | { ok: true; tipo: 'questoes'; questoes: QuestaoTela[]; avisos: string[]; revisar: boolean }
  | { ok: false; mensagem: string };
