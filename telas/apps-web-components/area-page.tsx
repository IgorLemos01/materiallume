import { Inicio } from './inicio';
import { type Area } from '../lib/perfis';
import { acesso, listar, exemplos } from '../lib/acolhimento/dados';
import { criarRepositorioProvas } from '../lib/professor/provas';
import { lerSessao } from '../lib/sessao/ler';
import { avisosEmAberto, provasARevisar } from '../lib/inicio';
import { chavesAtivas, notasRecentes, reportesPendentes, semConsentimento } from '../lib/inicio/fontes';
import { professor } from '../lib/inicio/professor';
import { modoTesteAtivo } from '../lib/sessao-teste';

async function avisos(area: Area) {
  const c = await acesso(area === 'gestao' ? 'direcao' : 'professor');
  if (!c.permitido) throw new Error('Sem permissão');
  if (!c.cliente && modoTesteAtivo()) return avisosEmAberto(exemplos());
  if (!c.cliente) throw new Error('Indisponível');
  return avisosEmAberto(await listar(c.cliente));
}
async function provas() {
  const c = await acesso('professor');
  if (!c.permitido || !c.cliente) throw new Error('Indisponível');
  const sessao = await lerSessao(c.cliente);
  if (sessao?.perfil !== 'professor') throw new Error('Sem permissão');
  return provasARevisar(await criarRepositorioProvas(c.cliente, sessao.usuarioId).listar());
}
export async function AreaPage({ area }: { area: Area }) {
  return <Inicio area={area} fontes={{ avisos, provas, professor, notasRecentes, reportesPendentes, semConsentimento, chavesAtivas }} />;
}
