/** `prova.pdf#3` (separador de PDF) → arquivo e página. Imagem solta tem uma página só. */
export function arquivoEPagina(arquivo: string): { arquivo: string; pagina: number } {
  const m = /^(.*\.pdf)#([1-9][0-9]{0,3})$/i.exec(arquivo);
  return m ? { arquivo: m[1]!, pagina: Number(m[2]) } : { arquivo, pagina: 1 };
}
export const descreverFolha = (arquivo: string) => {
  const f = arquivoEPagina(arquivo);
  return `${f.arquivo}, página ${f.pagina}`;
};
