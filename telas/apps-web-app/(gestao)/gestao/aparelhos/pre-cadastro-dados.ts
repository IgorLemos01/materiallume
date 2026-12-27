import { createHash } from 'node:crypto';
import { configSupabase, escolherModo } from '../../../../lib/sessao/modo';
import { criarClienteServidor } from '../../../../lib/sessao/servidor';
import type { EstadoAparelho, TipoAparelho } from '../../../../../../packages/contracts/src/aparelho-identidade';

export type TipoPreCadastro = Exclude<TipoAparelho, 'mesa'>;
export interface EquipamentoDaEscola { aparelhoId: string; tipo: TipoPreCadastro; serie: string; modelo: string; salaId: string; estado: EstadoAparelho }
export type ResultadoPreCadastro = 'pre_cadastrado' | 'repetido' | 'serie_repetida' | 'etiqueta_repetida' | 'sala_inativa' | 'equipamento_baixado' | 'equipamento_em_uso';
export interface DadosPreCadastro { tipo: TipoPreCadastro; serie: string; modelo: string; codigo: string; salaId: string }

/** O QR traz um endereço (`.../e/K7P2-9XQM`); digitado, vem só o código. Devolve null se não for um código válido. */
export function codigoDaEtiqueta(entrada: string): string | null {
  const t = entrada.trim().replace(/[?#].*$/, '').replace(/\/+$/, '');
  const c = (t.includes('/') ? t.slice(t.lastIndexOf('/') + 1) : t).toUpperCase().replace(/\s+/g, '');
  return /^[A-Z0-9]{4}-?[A-Z0-9]{4}$/.test(c) ? c.replace('-', '').replace(/^(.{4})(.{4})$/, '$1-$2') : null;
}

/** O código em claro nunca vai ao banco: só este resumo (64 hexadecimais). */
export const resumoDaEtiqueta = (codigo: string) => createHash('sha256').update(codigo).digest('hex');

/** UUID estável por etiqueta: reenviar o mesmo formulário repete a mesma chamada (a função do banco é idempotente). */
export function idDerivado(resumo: string, papel: 'equipamento' | 'aparelho'): string {
  const h = createHash('sha256').update(`${papel}:${resumo}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export interface PedidoDeEntrada { id: string; tipo: TipoPreCadastro; serie: string; criadoEm: string; expiraEm: string; tentativas: number }
export type ResultadoAceite = 'aprovado' | 'repetido' | 'revogado' | 'chave_repetida' | 'equipamento_baixado' | 'codigo_errado' | 'bloqueado' | 'expirado' | 'tipo_diferente';
export type ResultadoSimples = 'alterada' | 'repetido' | 'sala_inativa' | 'revogado';

export interface GestorDeEquipamentos {
  /** Pedidos de entrada ainda abertos (a RLS esconde os vencidos e os de servidor, que só a Crânios vê). */
  pedidos(escolaId: string): Promise<PedidoDeEntrada[]>;
  /** `codigo` só quando a série do pedido não bate com a do pré-cadastro; o banco decide. */
  aceitar(escolaId: string, pedidoId: string, aparelhoId: string, codigo?: string): Promise<{ resultado: ResultadoAceite; tentativasRestantes?: number }>;
  recusar(escolaId: string, pedidoId: string): Promise<void>;
  mudarSala(escolaId: string, aparelhoId: string, salaId: string): Promise<ResultadoSimples>;
  perdido(escolaId: string, aparelhoId: string): Promise<ResultadoSimples>;
  listar(escolaId: string): Promise<EquipamentoDaEscola[]>;
  preCadastrar(escolaId: string, d: DadosPreCadastro): Promise<ResultadoPreCadastro>;
}

const memoria = new Map<string, Map<string, EquipamentoDaEscola & { resumo: string }>>();

function emMemoria(): GestorDeEquipamentos {
  const da = (e: string) => memoria.get(e) ?? memoria.set(e, new Map()).get(e)!;
  return {
    async listar(e) { return [...da(e).values()].map(({ resumo: _, ...r }) => r); },
    async pedidos() { return []; },
    async aceitar() { return { resultado: 'expirado' as const }; },
    async recusar() {},
    async mudarSala(e, id, salaId) {
      const a = da(e).get(id);
      if (!a || a.estado === 'revogado') return 'revogado';
      if (a.salaId === salaId) return 'repetido';
      a.salaId = salaId; return 'alterada';
    },
    async perdido(e, id) {
      const a = da(e).get(id);
      if (!a) throw new Error('sem_permissao');
      if (a.estado === 'revogado') return 'repetido';
      a.estado = 'revogado'; return 'alterada';
    },
    async preCadastrar(e, d) {
      const m = da(e); const resumo = resumoDaEtiqueta(d.codigo); const aparelhoId = idDerivado(resumo, 'aparelho');
      if (m.has(aparelhoId)) return 'repetido';
      if ([...m.values()].some((x) => x.serie === d.serie)) return 'serie_repetida';
      m.set(aparelhoId, { aparelhoId, tipo: d.tipo, serie: d.serie, modelo: d.modelo, salaId: d.salaId, estado: 'pendente', resumo });
      return 'pre_cadastrado';
    },
  };
}

type Resp = { data: unknown; error: unknown };
const resultadoDe = (r: Resp) => (r.data as { resultado?: string } | null)?.resultado;

function emSupabase(): GestorDeEquipamentos | null {
  if (!configSupabase()) return null;
  return {
    async listar(escolaId) {
      const c = await criarClienteServidor();
      if (!c) throw new Error('equipamentos_sem_sessao');
      const { data, error } = await c.from('aparelhos').select('id, tipo, sala_id, estado, equipamento_id').eq('escola_id', escolaId).in('tipo', ['lousa', 'servidor']).not('equipamento_id', 'is', null).order('id').limit(1000);
      if (error) throw new Error('equipamentos_nao_lidos');
      const ids = [...new Set(data.map((a) => a.equipamento_id as string))];
      const eq = ids.length ? await c.from('equipamentos').select('id, numero_serie, fabricante_modelo').in('id', ids) : { data: [], error: null };
      if (eq.error) throw new Error('equipamentos_nao_lidos');
      const por = new Map((eq.data ?? []).map((e) => [e.id as string, e]));
      return data.map((a) => ({ aparelhoId: a.id, tipo: a.tipo as TipoPreCadastro, serie: por.get(a.equipamento_id)?.numero_serie ?? '', modelo: por.get(a.equipamento_id)?.fabricante_modelo ?? '', salaId: a.sala_id, estado: a.estado as EstadoAparelho }));
    },
    async pedidos(escolaId) {
      const c = await criarClienteServidor();
      if (!c) throw new Error('pedidos_sem_sessao');
      const { data, error } = await c.from('pedidos_de_entrada').select('id, tipo, numero_serie, criado_em, expira_em, tentativas, aparelho_id').eq('escola_id', escolaId).is('aparelho_id', null).gt('expira_em', new Date().toISOString()).order('criado_em').limit(200);
      if (error) throw new Error('pedidos_nao_lidos');
      return data.map((p) => ({ id: p.id, tipo: p.tipo as TipoPreCadastro, serie: p.numero_serie, criadoEm: p.criado_em, expiraEm: p.expira_em, tentativas: p.tentativas }));
    },
    async aceitar(escolaId, pedidoId, aparelhoId, codigo) {
      const c = await criarClienteServidor();
      if (!c) throw new Error('pedidos_sem_sessao');
      const r = await c.rpc('gestao_pedido_entrada_aceitar', { p_escola: escolaId, p_pedido: pedidoId, p_aparelho: aparelhoId, p_codigo_resumo: codigo ? resumoDaEtiqueta(codigo) : null });
      const d = r.data as { resultado?: string; tentativasRestantes?: number } | null;
      if (r.error || !d?.resultado) throw new Error('pedido_nao_aceito');
      return { resultado: d.resultado as ResultadoAceite, ...(d.tentativasRestantes === undefined ? {} : { tentativasRestantes: d.tentativasRestantes }) };
    },
    async recusar(escolaId, pedidoId) {
      const c = await criarClienteServidor();
      const r = c ? await c.rpc('gestao_pedido_entrada_recusar', { p_escola: escolaId, p_pedido: pedidoId }) : { error: true };
      if (r.error) throw new Error('pedido_nao_recusado');
    },
    async mudarSala(escolaId, aparelhoId, salaId) {
      const c = await criarClienteServidor();
      if (!c) throw new Error('sem_sessao');
      const r = await c.rpc('gestao_aparelho_mudar_sala', { p_escola: escolaId, p_id: aparelhoId, p_sala: salaId });
      const x = resultadoDe(r);
      if (r.error || !x) throw new Error('sala_nao_mudada');
      return x as ResultadoSimples;
    },
    async perdido(escolaId, aparelhoId) {
      const c = await criarClienteServidor();
      if (!c) throw new Error('sem_sessao');
      const r = await c.rpc('gestao_aparelho_identidade_revogar', { p_escola: escolaId, p_id: aparelhoId, p_motivo: 'perdido_ou_roubado' });
      const x = resultadoDe(r);
      if (r.error || !x) throw new Error('nao_revogado');
      return x === 'revogado' ? 'alterada' : 'repetido';
    },
    async preCadastrar(escolaId, d) {
      const c = await criarClienteServidor();
      if (!c) throw new Error('equipamentos_sem_sessao');
      const resumo = resumoDaEtiqueta(d.codigo); const equipamento = idDerivado(resumo, 'equipamento');
      const eq = await c.rpc('gestao_equipamento_cadastrar', { p_escola: escolaId, p_id: equipamento, p_numero_serie: d.serie, p_fabricante_modelo: d.modelo, p_etiqueta_resumo: resumo });
      const r1 = resultadoDe(eq);
      if (eq.error || !r1) throw new Error('equipamento_nao_salvo');
      if (r1 === 'serie_repetida' || r1 === 'etiqueta_repetida') return r1;
      const ap = await c.rpc('gestao_aparelho_pre_cadastrar', { p_escola: escolaId, p_id: idDerivado(resumo, 'aparelho'), p_tipo: d.tipo, p_equipamento: equipamento, p_sala: d.salaId });
      const r2 = resultadoDe(ap);
      if (ap.error || !r2) throw new Error('aparelho_nao_pre_cadastrado');
      return r2 as ResultadoPreCadastro;
    },
  };
}

export function gestorDeEquipamentos(): GestorDeEquipamentos | null {
  return escolherModo() === 'memoria' ? emMemoria() : emSupabase();
}
