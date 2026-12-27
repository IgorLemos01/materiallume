// Dados artificiais, exclusivamente no modo E2E autenticado. Nunca usado em produção.
import { cookies } from 'next/headers';
import { cookieSessaoTeste, lerContextoTeste, modoTesteAtivo } from '../../../../../lib/sessao-teste';
import { FalhaDesligamento } from './dados';
import { mensagemErro, type Alvo, type Previa, type Pedido, type Estado } from './modelo';
export const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const g = globalThis as typeof globalThis & { desligamentosTeste?: Map<string, { pedido: Pedido; evento: string }> };
async function contexto() {
  const token = (await cookies()).get(cookieSessaoTeste)?.value;
  const c = lerContextoTeste(token);
  if (!modoTesteAtivo() || c?.perfil !== 'direcao' || c.escopo !== 'turma-principal') throw new FalhaDesligamento(mensagemErro('42501'));
  if (c.cenario === 'ausente') throw new FalhaDesligamento(mensagemErro('42883'));
  return token!;
}
const mapa = () => g.desligamentosTeste ??= new Map();
export async function listar(escola: string): Promise<Alvo[]> {
  const token = await contexto();
  if (escola !== id(1)) throw new FalhaDesligamento(mensagemErro('42501'));
  return mapa().has(token) ? [] : [{ id:id(20), pessoa_id:id(2), nome:'Professor de demonstração', perfil:'professor', desde:'2026-01-01' }, { id:id(22), pessoa_id:id(5), nome:'Coordenação de demonstração', perfil:'coordenacao', desde:'2026-01-01' }];
}
export async function carregar(vinculo: string) {
  const token = await contexto();
  if (![id(20), id(22)].includes(vinculo) || mapa().has(token)) throw new FalhaDesligamento(mensagemErro('42501'));
  if (vinculo === id(22)) return { previa: { vinculo, pessoa:id(5), nome:'Coordenação de demonstração', perfil:'coordenacao', escola:id(1), escolaNome:'Escola de demonstração', hoje: new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date()), turmas:[], aulasAbertas:0, senhasRevogadas:0, chavesMestras:0, convitesPendentes:0 } as Previa, substitutos:[] };
  const previa: Previa = { vinculo, pessoa:id(2), nome:'Professor de demonstração', perfil:'professor', escola:id(1), escolaNome:'Escola de demonstração', hoje: new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date()), turmas:[{id:id(21),turma:id(4),nome:'Turma de demonstração',componente:'Matemática'}],aulasAbertas:1,senhasRevogadas:1,chavesMestras:0,convitesPendentes:2 };
  return { previa, substitutos:[{id:id(3),nome:'Professor substituto'}] };
}
export async function desligar(p: Pedido): Promise<Estado> {
  try {
    const token = await contexto();
    const anterior = mapa().get(token);
    if (anterior) return JSON.stringify(anterior.pedido) === JSON.stringify(p) ? { sucesso:true,evento:anterior.evento,mensagem:'Desligamento confirmado. Este pedido já havia sido concluído.',resultadoPendente:true } : {mensagem:mensagemErro('22023')};
    const { previa } = await carregar(p.vinculoId);
    if (p.confirmacao !== previa.nome || p.data > previa.hoje || p.substitutoId && p.substitutoId !== id(3)) return {mensagem:'Confira o nome, a data e o substituto.'};
    const evento = crypto.randomUUID();
    mapa().set(token,{pedido:p,evento});
    return {sucesso:true,evento,mensagem:'Desligamento confirmado.',semProfessor:p.substitutoId ? [] : previa.turmas};
  } catch (e) { return {mensagem:e instanceof FalhaDesligamento ? e.message : 'Não foi possível desligar.'}; }
}
