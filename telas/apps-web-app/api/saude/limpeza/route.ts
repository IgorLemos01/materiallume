import { criarLimite } from '../saude';
import { consultaPadrao, responder } from './limpeza';

export const dynamic = 'force-dynamic';
const limitar = criarLimite();

export async function GET(pedido: Request) {
  return responder(pedido, consultaPadrao(), limitar);
}
