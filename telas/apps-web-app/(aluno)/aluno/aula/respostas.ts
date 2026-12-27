/** Uma consulta de 10 s nunca apaga o que a mesa marcou e ainda não salvou. */
export function selecoesDaMesa(salvas:Record<string,number>, pendentes:Record<string,number>, encerrada:boolean) {
  return encerrada ? {...salvas} : {...salvas,...pendentes};
}
/** Só limpa a opção confirmada; uma escolha posterior continua pendente. */
export function confirmarSelecao(pendentes:Record<string,number>, questao:number, valor:number) {
  const copia={...pendentes};if(copia[questao]===valor)delete copia[questao];return copia;
}
