// Imagens sintéticas para testes do lote; nenhum dado de aluno.
import { deflateSync } from 'node:zlib';
export function blocoPngTeste(tipo: string, dados: Buffer): Buffer {
  const nome = Buffer.from(tipo);
  const corpo = Buffer.concat([nome, dados]);
  let crc = 0xffffffff;
  for (const byte of corpo) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  const tamanho = Buffer.alloc(4); tamanho.writeUInt32BE(dados.length);
  const soma = Buffer.alloc(4); soma.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([tamanho, corpo, soma]);
}
export function pngTeste(texto = ''): Buffer {
  const pixels = Buffer.from(texto || 'x', 'latin1');
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(pixels.length); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8;
  return Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]), blocoPngTeste('IHDR', ihdr),
    // Nível zero permite ao leitor fictício do E2E achar QR[...] nos pixels.
    blocoPngTeste('IDAT', deflateSync(Buffer.concat([Buffer.from([0]), pixels]), { level: 0 })),
    blocoPngTeste('IEND', Buffer.alloc(0)),
  ]);
}
