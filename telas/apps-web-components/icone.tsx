/** Ícones da Sala Lume: os mesmos da lousa, mais os das telas que só existem aqui. Grade 24, traço 1,8, pontas redondas.
 *  São sempre decorativos: o texto ao lado é que dá o nome. */
const formas = {
  lume: 'M12 2.2v2.6M12 19.2v2.6M2.2 12h2.6M19.2 12h2.6M5.1 5.1l1.9 1.9M17 17l1.9 1.9M18.9 5.1 17 7M7 17l-1.9 1.9',
  inicio: 'M4 10.8 12 4l8 6.8V20h-5.4v-5.6H9.4V20H4v-9.2Z',
  quadro: 'M5 4.4h14a2.2 2.2 0 0 1 2.2 2.2v8a2.2 2.2 0 0 1-2.2 2.2H5a2.2 2.2 0 0 1-2.2-2.2v-8A2.2 2.2 0 0 1 5 4.4ZM7.4 20.2l4.6-3.4 4.6 3.4M7.4 8.6h5.2',
  presenca: 'M9.2 11.8a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8ZM3.2 20.2a6 6 0 0 1 11-3.3M14.8 13.2l2.2 2.2 4-4.2',
  faisca: 'M11 3.6l1.8 4.9a2.6 2.6 0 0 0 1.5 1.5l4.9 1.8-4.9 1.8a2.6 2.6 0 0 0-1.5 1.5L11 20l-1.8-4.9a2.6 2.6 0 0 0-1.5-1.5l-4.9-1.8L7.7 10a2.6 2.6 0 0 0 1.5-1.5L11 3.6ZM19 3v4M17 5h4',
  cronograma: 'M4 5.2h16M4 12h10.4M4 18.8h13.2M18.4 12h1.6',
  livro: 'M4 5.2A2.2 2.2 0 0 1 6.2 3H12v18H6.2A2.2 2.2 0 0 1 4 18.8V5.2ZM20 3v18h-8M12 3h8',
  lapis: 'M4.4 19.6h4L19.8 8.2a2.2 2.2 0 0 0-3.1-3.1L5.3 16.5l-.9 3.1ZM14.6 7.2l2.9 2.9',
  camadas: 'm12 3 8.4 4.6L12 12.2 3.6 7.6 12 3ZM3.6 12.6l8.4 4.6 8.4-4.6M3.6 17.2l8.4 4.6 8.4-4.6',
  conferir: 'M6 2.8h7.4L19 8.4v12.8H6V2.8ZM13.2 3v5.6H19M9 15l2.3 2.3 4.2-4.6',
  documento: 'M6 2.8h7.4L19 8.4v12.8H6V2.8ZM13.2 3v5.6H19M8.8 12.4h7M8.8 15.8h7',
  calendario: 'M6 5.2h12a2.6 2.6 0 0 1 2.6 2.6V18a2.6 2.6 0 0 1-2.6 2.6H6A2.6 2.6 0 0 1 3.4 18V7.8A2.6 2.6 0 0 1 6 5.2ZM3.6 10.2h16.8M8.2 3.2v4M15.8 3.2v4',
  barras: 'M4 20.4h16M6.4 17V11M12 17V4.6M17.6 17V8.4',
  cuidado: 'M12 20S4 15.4 4 9.6A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 8 2.2C20 15.4 12 20 12 20Z',
  corrigir: 'M9 14.5 4 9.5l5-5M4 9.5h10.5a5.5 5.5 0 0 1 0 11H10',
  pessoas: 'M9.2 11.8a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8ZM3.2 20.2a6 6 0 0 1 12 0M16 5.4a3.2 3.2 0 0 1 0 6.2M17.4 14.6a5.6 5.6 0 0 1 3.4 5.2',
  envelope: 'M5.4 5.2h13.2a2.2 2.2 0 0 1 2.2 2.2v9.2a2.2 2.2 0 0 1-2.2 2.2H5.4a2.2 2.2 0 0 1-2.2-2.2V7.4a2.2 2.2 0 0 1 2.2-2.2ZM3.8 7.4 12 13l8.2-5.6',
  cracha: 'M6.6 5.4h10.8a2.2 2.2 0 0 1 2.2 2.2v10.8a2.2 2.2 0 0 1-2.2 2.2H6.6a2.2 2.2 0 0 1-2.2-2.2V7.6a2.2 2.2 0 0 1 2.2-2.2ZM10 5.4V3.2h4v2.2M12 13.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4ZM8.2 17.6a4 4 0 0 1 7.6 0',
  escudo: 'M12 3.2 19.4 6v5.4c0 4.4-3 7.6-7.4 9.4-4.4-1.8-7.4-5-7.4-9.4V6L12 3.2ZM8.8 12l2.3 2.3 4.2-4.5',
  bandeira: 'M5.4 21V4.2M5.4 4.6h12.8l-2.6 4.2 2.6 4.2H5.4',
  ajustes: 'M4 7.4h5.9M14.1 7.4H20M4 16.6h9.9M18.1 16.6H20M12 9.5a2.1 2.1 0 1 0 0-4.2 2.1 2.1 0 0 0 0 4.2ZM16 18.7a2.1 2.1 0 1 0 0-4.2 2.1 2.1 0 0 0 0 4.2Z',
  baixar: 'M12 3.6v11.6M7.4 10.6l4.6 4.6 4.6-4.6M4.4 19.4h15.2',
  ligar: 'M9.6 14.4l4.8-4.8M11 7l1.6-1.6a4.2 4.2 0 0 1 6 6L17 13M13 17l-1.6 1.6a4.2 4.2 0 0 1-6-6L7 11',
  aparelho: 'M7.2 2.8h9.6A2.2 2.2 0 0 1 19 5v14a2.2 2.2 0 0 1-2.2 2.2H7.2A2.2 2.2 0 0 1 5 19V5a2.2 2.2 0 0 1 2.2-2.2ZM10.6 18h2.8',
  atualizar: 'M20 12a8 8 0 1 1-2.6-5.9M20.4 3.8v4.4H16',
  alerta: 'M12 4 21 19.4H3L12 4ZM12 10v4.2M12 16.8v.1',
  trocar: 'M4 8.4h15.4M15.6 4.6l3.8 3.8-3.8 3.8M20 15.6H4.6M8.4 11.8l-3.8 3.8 3.8 3.8',
} as const;
export type NomeIcone = keyof typeof formas;

export function Icone({ nome, tamanho = 20 }: { nome: NomeIcone; tamanho?: number }) {
  return <svg viewBox="0 0 24 24" width={tamanho} height={tamanho} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {nome === 'lume' && <circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none" />}<path d={formas[nome]} /></svg>;
}

/** Marca da Sala Lume: o sol âmbar da lousa. */
export function Simbolo() {
  return <span className="simbolo" aria-hidden="true"><Icone nome="lume" tamanho={22} /></span>;
}
