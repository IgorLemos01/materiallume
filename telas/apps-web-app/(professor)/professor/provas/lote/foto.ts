/**
 * Conferência da foto na tela, antes do envio. É um aviso: o serviço de leitura
 * refaz a conferência e manda a folha para a revisão do professor quando a foto
 * não presta. Nada aqui lê o conteúdo das respostas nem grava a imagem.
 */

export const DEFEITOS_FOTO = ['escura', 'tremida', 'cortada', 'sem_marcadores'] as const;
export type DefeitoFoto = typeof DEFEITOS_FOTO[number];

export const INSTRUCOES_FOTO: Record<DefeitoFoto, string> = {
  escura: 'A foto está escura. Acenda a luz ou aproxime da janela e fotografe de novo.',
  tremida: 'A foto saiu tremida. Apoie o celular na mesa e toque na tela para focar.',
  cortada: 'A folha saiu cortada. Enquadre as quatro bordas e os marcadores dos cantos.',
  sem_marcadores: 'Não achei os quatro marcadores dos cantos. Afaste um pouco e fotografe a folha inteira.',
};

export type DiagnosticoFoto = {
  defeitos: DefeitoFoto[];
  instrucoes: string[];
  metricas: { brilhoMedio: number; brilhoP90: number; nitidez: number };
  revisar: boolean;
};

// Limiares iguais aos do serviço (services/ocr/manuscrito/manuscrito/foto.py).
const LIMIAR_ESCURA = 78;
const LIMIAR_P90 = 105;
const LIMIAR_TREMIDA = 300;
const AREA_MINIMA_FOLHA = 0.30;
const AREA_MINIMA_MARCADOR = 0.00005;
const AREA_MAXIMA_MARCADOR = 0.01;

/** Uma foto só é "boa" na tela quando não há defeito medido. O serviço decide de novo. */
export function analisarCinza(
  cinza: Uint8Array | Uint8ClampedArray,
  largura: number,
  altura: number,
): DiagnosticoFoto {
  if (!Number.isInteger(largura) || !Number.isInteger(altura) || largura < 1 || altura < 1 || cinza.length !== largura * altura) {
    throw new Error('Imagem inválida');
  }
  const total = largura * altura;
  const histograma = new Uint32Array(256);
  let soma = 0;
  for (let i = 0; i < total; i++) {
    const v = cinza[i]!;
    histograma[v]!++;
    soma += v;
  }
  const media = soma / total;
  let acumulado = 0;
  let p90 = 255;
  const alvo = total * 0.9;
  for (let v = 0; v < 256; v++) {
    acumulado += histograma[v]!;
    if (acumulado >= alvo) { p90 = v; break; }
  }

  // Laplaciano 4-vizinhos: mede o quanto a imagem perdeu de borda (tremida/desfocada).
  let somaNitidez = 0;
  let somaQuadrados = 0;
  let n = 0;
  for (let y = 1; y < altura - 1; y++) {
    const linha = y * largura;
    for (let x = 1; x < largura - 1; x++) {
      const i = linha + x;
      const v = 4 * cinza[i]! - cinza[i - 1]! - cinza[i + 1]! - cinza[i - largura]! - cinza[i + largura]!;
      somaNitidez += v;
      somaQuadrados += v * v;
      n++;
    }
  }
  const mediaNitidez = n ? somaNitidez / n : 0;
  const nitidez = n ? somaQuadrados / n - mediaNitidez * mediaNitidez : 0;

  const defeitos: DefeitoFoto[] = [];
  if (media < LIMIAR_ESCURA || p90 < LIMIAR_P90) defeitos.push('escura');
  if (nitidez < LIMIAR_TREMIDA) defeitos.push('tremida');
  const falta = problemaDosMarcadores(cinza, largura, altura);
  if (falta) defeitos.push(falta);

  const unicos = [...new Set(defeitos)];
  return {
    defeitos: unicos,
    instrucoes: unicos.map(d => INSTRUCOES_FOTO[d]),
    metricas: {
      brilhoMedio: Math.round(media * 10) / 10,
      brilhoP90: p90,
      nitidez: Math.round(nitidez * 10) / 10,
    },
    revisar: unicos.length > 0,
  };
}

type Candidato = { x: number; y: number; area: number };

/** Acha quatro blocos escuros, um em cada quadrante, e confere se a folha foi enquadrada. */
function problemaDosMarcadores(cinza: Uint8Array | Uint8ClampedArray, largura: number, altura: number): 'cortada' | 'sem_marcadores' | null {
  const total = largura * altura;
  const limiar = 95;
  const visitado = new Uint8Array(total);
  const pilha = new Int32Array(total);
  const candidatos: Candidato[] = [];
  const areaMinima = total * AREA_MINIMA_MARCADOR;
  const areaMaxima = total * AREA_MAXIMA_MARCADOR;

  for (let inicio = 0; inicio < total; inicio++) {
    if (visitado[inicio] || cinza[inicio]! >= limiar) continue;
    let topo = 0;
    pilha[topo++] = inicio;
    visitado[inicio] = 1;
    let area = 0;
    let minX = largura, maxX = -1, minY = altura, maxY = -1;
    while (topo > 0) {
      const i = pilha[--topo]!;
      const x = i % largura;
      const y = (i / largura) | 0;
      area++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x > 0 && !visitado[i - 1] && cinza[i - 1]! < limiar) { visitado[i - 1] = 1; pilha[topo++] = i - 1; }
      if (x + 1 < largura && !visitado[i + 1] && cinza[i + 1]! < limiar) { visitado[i + 1] = 1; pilha[topo++] = i + 1; }
      if (y > 0 && !visitado[i - largura] && cinza[i - largura]! < limiar) { visitado[i - largura] = 1; pilha[topo++] = i - largura; }
      if (y + 1 < altura && !visitado[i + largura] && cinza[i + largura]! < limiar) { visitado[i + largura] = 1; pilha[topo++] = i + largura; }
    }
    if (area < areaMinima || area > areaMaxima) continue;
    const larguraCaixa = maxX - minX + 1;
    const alturaCaixa = maxY - minY + 1;
    const razao = Math.max(larguraCaixa, alturaCaixa) / Math.max(1, Math.min(larguraCaixa, alturaCaixa));
    if (razao > 2.5 || area / (larguraCaixa * alturaCaixa) < 0.55) continue;
    candidatos.push({ x: minX + larguraCaixa / 2, y: minY + alturaCaixa / 2, area });
  }

  const quadrantes: Candidato[] = [];
  for (const [esquerda, topo] of [[true, true], [false, true], [true, false], [false, false]] as const) {
    const noQuadrante = candidatos.filter(c => (c.x < largura / 2) === esquerda && (c.y < altura / 2) === topo);
    if (!noQuadrante.length) return 'sem_marcadores';
    quadrantes.push(noQuadrante.reduce((maior, c) => c.area > maior.area ? c : maior));
  }
  const xs = quadrantes.map(c => c.x), ys = quadrantes.map(c => c.y);
  const caixa = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
  if (caixa < total * AREA_MINIMA_FOLHA) return 'cortada';
  const margem = Math.min(largura, altura) * 0.012;
  if (quadrantes.some(c => c.x < margem || c.y < margem || c.x > largura - margem || c.y > altura - margem)) return 'cortada';
  return null;
}

export type ResultadoEnvioOk = {
  estado: 'ok';
  reenvio: boolean;
  paginas: number;
  lidas: number;
  duplicadas: number;
  fila: { arquivo: string; motivo: string }[];
  recusas: { nome: string; motivo: string }[];
  escritas?: { lidas: number; manuais: number; motivos: Record<string, number> };
  ausenciasLidas?: number;
};

/** Junta as respostas de vários envios (uma foto por vez) num resultado só. */
export function somarEnvios(partes: ResultadoEnvioOk[]): ResultadoEnvioOk {
  const motivos: Record<string, number> = {};
  for (const p of partes) for (const [m, n] of Object.entries(p.escritas?.motivos ?? {})) motivos[m] = (motivos[m] ?? 0) + n;
  const escritas = partes.some(p => p.escritas)
    ? {
        lidas: partes.reduce((n, p) => n + (p.escritas?.lidas ?? 0), 0),
        manuais: partes.reduce((n, p) => n + (p.escritas?.manuais ?? 0), 0),
        motivos,
      }
    : undefined;
  const ausencias = partes.reduce((n, p) => n + (p.ausenciasLidas ?? 0), 0);
  return {
    estado: 'ok',
    reenvio: partes.every(p => p.reenvio),
    paginas: partes.reduce((n, p) => n + p.paginas, 0),
    lidas: partes.reduce((n, p) => n + p.lidas, 0),
    duplicadas: partes.reduce((n, p) => n + p.duplicadas, 0),
    fila: partes.flatMap(p => p.fila),
    recusas: partes.flatMap(p => p.recusas),
    ...(escritas ? { escritas } : {}),
    ...(ausencias ? { ausenciasLidas: ausencias } : {}),
  };
}
