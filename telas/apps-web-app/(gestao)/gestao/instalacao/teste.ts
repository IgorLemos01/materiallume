// Repositório de demonstração do modo E2E, sem banco remoto. Imita o contrato da 0088, em pequeno.
import { cookies } from 'next/headers';
import { cookieSessaoTeste, lerContextoTeste, modoTesteAtivo } from '../../../../lib/sessao-teste';
import { erroRpc, type Dados, type EntradaDefinir, type Registro, type Resposta } from './modelo';

const ESCOLA = '00000000-0000-4000-8000-000000000001';
const ANO = 2026;
const NOTAS = [5.5, 6.5, 7]; // médias dos alunos de demonstração
type Estado = { media: number | null; definidaEm: string | null; registros: Registro[]; pedidos: Map<string, number> };
const g = globalThis as typeof globalThis & { instalacaoTeste?: Map<string, Estado> };
async function estado() {
  if (!modoTesteAtivo()) throw new Error('Teste indisponível');
  const token = (await cookies()).get(cookieSessaoTeste)?.value;
  const c = lerContextoTeste(token);
  if (!c || c.perfil !== 'direcao') return null;
  const mapa = g.instalacaoTeste ??= new Map<string, Estado>();
  if (!mapa.has(token!)) mapa.set(token!, { media: null, definidaEm: null, registros: [], pedidos: new Map() });
  return { c, e: mapa.get(token!)! };
}
const mudam = (antes: number | null, nova: number) => antes === null ? 0 : NOTAS.filter(n => (n >= antes) !== (n >= nova)).length;

export async function carregarTeste(escola?: string): Promise<Dados | null> {
  const s = await estado();
  if (!s) return { estado: 'sem-permissao' };
  if (escola && escola !== ESCOLA) return { estado: 'sem-permissao' };
  if (s.c.cenario === 'ausente') return { estado: 'ok', escolas: [{ id: ESCOLA, nome: 'Escola de demonstração' }], escolaId: ESCOLA, ano: ANO, media: { definida: false, media: null, anoEncerrado: false }, podeDefinir: true, registros: [], temMaisRegistros: false, indisponivel: true };
  if (s.c.cenario === 'tristeza') throw new Error('Falha simulada');
  return { estado: 'ok', escolas: [{ id: ESCOLA, nome: 'Escola de demonstração' }], escolaId: ESCOLA, ano: ANO,
    media: { definida: s.e.media !== null, media: s.e.media, definidaEm: s.e.definidaEm, anoEncerrado: s.c.cenario === 'isolamento' },
    podeDefinir: true, registros: s.e.registros, temMaisRegistros: false };
}
export async function faltandoTeste() { const s = await estado(); return !!s && s.e.media === null && s.c.cenario !== 'isolamento' && s.c.cenario !== 'ausente'; }
export async function simularTeste(e: { escola: string; media: number }): Promise<Resposta<{ alunosMudam: number; anoEncerrado: boolean }>> {
  const s = await estado();
  if (!s || e.escola !== ESCOLA) return erroRpc('42501');
  return { ok: true, dados: { alunosMudam: mudam(s.e.media, e.media), anoEncerrado: false } };
}
export async function definirTeste(e: EntradaDefinir): Promise<Resposta<{ media: number; alunosMudam: number; repetido: boolean }>> {
  const s = await estado();
  if (!s || e.escola !== ESCOLA) return erroRpc('42501');
  if (s.c.cenario === 'isolamento') return erroRpc('55000', 'ano letivo encerrado');
  const anterior = s.e.pedidos.get(e.pedido);
  if (anterior !== undefined) return anterior === e.media ? { ok: true, dados: { media: e.media, alunosMudam: s.e.registros.find(r => r.id === e.pedido)?.alunosMudam ?? 0, repetido: true } } : erroRpc('22023');
  const n = mudam(s.e.media, e.media);
  if (s.e.media !== null) {
    if (s.e.media === e.media || !e.motivo || e.motivo.length < 10) return erroRpc('22023');
    if (e.alunosMudam !== n) return erroRpc('40001');
  }
  s.e.registros = [{ id: e.pedido, criadoEm: new Date().toISOString(), anoLetivo: ANO, mediaAntes: s.e.media, mediaDepois: e.media, motivo: e.motivo ?? null, alunosMudam: n }, ...s.e.registros];
  s.e.pedidos.set(e.pedido, e.media);
  s.e.media = e.media; s.e.definidaEm = new Date().toISOString();
  return { ok: true, dados: { media: e.media, alunosMudam: n, repetido: false } };
}
