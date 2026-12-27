import type { ErroLinha } from '../../../../../../packages/server/src/importador';

export function mensagemDeLinha(erro: ErroLinha): string {
  const campos: Record<string, string> = {
    nome: erro.arquivo === 'alunos' ? 'o nome do aluno' : 'o nome da série',
    matricula: 'a matrícula do aluno', turma_id: 'o código da turma',
    serie_id: 'o código da série', id: erro.arquivo === 'turmas' ? 'o código da turma' : 'o código da série',
    turno: 'o turno', etapa: 'a etapa de ensino',
  };
  if (!erro.linha) return 'Faltam colunas no cabeçalho. Confira os nomes das colunas indicados abaixo de cada arquivo.';
  if (erro.mensagem.includes('repetid')) return `Há repetição: ${campos[erro.campo ?? ''] ?? 'o código'} deve aparecer uma única vez no arquivo.`;
  if (erro.mensagem.includes('não existe em series.csv')) return 'A série desta turma não foi encontrada. Confira o código em series.csv.';
  if (erro.mensagem.includes('não existe em turmas.csv')) return 'A turma deste aluno não foi encontrada. Confira o código e os erros em turmas.csv.';
  if (erro.campo === 'turno') return 'Preencha o turno com manhã, tarde, integral ou noite.';
  if (erro.mensagem.includes('32')) return `Use até 32 caracteres para ${campos[erro.campo ?? ''] ?? 'este campo'}.`;
  return `Falta preencher ${campos[erro.campo ?? ''] ?? 'um campo obrigatório'}.`;
}
