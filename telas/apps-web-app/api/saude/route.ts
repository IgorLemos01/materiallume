import { criarLimite, verificarSaude } from './saude';

export const dynamic = 'force-dynamic';
const limitar = criarLimite();

export async function GET() {
  const repetirApos = limitar();
  const headers = { 'Cache-Control': 'no-store' };
  if (repetirApos) {
    return Response.json({ erro: 'limite_de_taxa' }, {
      status: 429,
      headers: { ...headers, 'Retry-After': String(repetirApos) },
    });
  }
  const saude = await verificarSaude();
  return Response.json(saude, { status: saude.ok ? 200 : 503, headers });
}
