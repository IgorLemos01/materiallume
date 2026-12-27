import { ClienteOcr } from '../../../../../../../packages/server/src/provas/lote/servico-ocr';
import type { Folha } from './dominio';

export interface Impressora {
  disponivel(): boolean;
  gerar(p: { avaliacaoId: string; objetivas: number; escritas: number; folhas: Folha[] }): Promise<{ ok: true; pdf: string } | { ok: false }>;
}

/** A chave do QR fica no serviço. Nomes seguem apenas no corpo autenticado. */
export function impressoraDoAmbiente(env: Record<string, string | undefined> = process.env): Impressora {
  const url = env.LUME_OCR_URL;
  const segredo = env.LUME_OCR_SEGREDO;
  return {
    disponivel: () => !!url && !!segredo && segredo.length >= 32,
    async gerar(p) {
      if (!url || !segredo || segredo.length < 32) return { ok: false };
      try {
        const pdf = await new ClienteOcr({ url, segredo }).folhas({
          avaliacaoId: p.avaliacaoId, escola: 'Sala Lume', objetivas: p.objetivas, escritas: p.escritas,
          alunos: p.folhas.map(f => ({ alunoId: f.alunoId, nome: f.nome })),
        });
        return { ok: true, pdf: Buffer.from(pdf).toString('base64') };
      } catch { return { ok: false }; }
    },
  };
}
