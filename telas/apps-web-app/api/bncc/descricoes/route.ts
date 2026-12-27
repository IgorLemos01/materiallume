import { NextResponse } from 'next/server';
import { z } from 'zod';
import { buscarDescricoes } from '../../../../lib/bncc/servidor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Consulta = z.object({
  codigos: z.string()
    .trim()
    .min(1, 'Informe ao menos um código.')
    .max(4000, 'Lista de códigos muito longa.')
    .refine((valor) => /^[A-Za-z0-9,;\s-]+$/.test(valor), 'Lista de códigos inválida.'),
});

const MAX_CODIGOS = 400;
const json = (dados: unknown, status = 200) =>
  NextResponse.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });

/**
 * Descrições oficiais da BNCC para os códigos da tela.
 * O arquivo inteiro fica no servidor: a resposta traz apenas os códigos pedidos.
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const consulta = Consulta.safeParse({ codigos: url.searchParams.get('codigos') ?? '' });
    if (!consulta.success) {
      return json({ erro: consulta.error.issues[0]?.message ?? 'Consulta inválida.' }, 400);
    }
    const codigos = consulta.data.codigos.split(/[,\s;]+/).map((c) => c.trim()).filter(Boolean);
    if (codigos.length > MAX_CODIGOS) {
      return json({ erro: 'Lista de códigos muito longa.' }, 400);
    }
    const descricoes = await buscarDescricoes(codigos);
    return json({ descricoes });
  } catch {
    return json({ erro: 'Não foi possível consultar as descrições da BNCC.' }, 503);
  }
}
