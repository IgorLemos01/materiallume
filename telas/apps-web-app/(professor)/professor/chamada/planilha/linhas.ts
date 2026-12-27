import { formatarDia, horaDaAula, rotuloDaSituacao, situacaoDe, type AulaNaChamadaView } from '../dominio';

export function linhasDaChamada(chamadas: AulaNaChamadaView[]) {
  return chamadas.flatMap(aula => aula.alunos.map(aluno => {
    const presente = aluno.presente;
    return [
      formatarDia(aula.abertaEm), horaDaAula(aula.abertaEm), aluno.nome,
      rotuloDaSituacao(situacaoDe(aluno)),
      presente ? (aluno.semMesa ? 'Sem mesa' : aluno.numeroDaMesa ?? '') : '',
    ];
  }));
}
