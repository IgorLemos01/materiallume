import React, { type ReactNode } from 'react';
import Link from 'next/link';
import { perfis, type Area } from '../lib/perfis';
import { tentar, ordenarTurmas, type Resultado } from '../lib/inicio/resumo';
import { ListaNotas } from '../app/(aluno)/aluno/notas/lista';
import { formatarDia } from '../app/(professor)/professor/chamada/dominio';
import type { professor } from '../lib/inicio/professor';
import type { Nota } from '../app/(aluno)/aluno/notas/dados';
export type FontesInicio = {
  avisos(area: Area): Promise<number>; provas(): Promise<number>;
  notasRecentes(): Promise<Nota[]>; /** `null`: não é deste perfil (a secretaria não vê reportes nem chave mestra) e o cartão some. */
  reportesPendentes(): Promise<number | null>;
  semConsentimento(): Promise<number>; chavesAtivas(): Promise<string | null>;
  professor: typeof professor;
};
function Fonte<T>({ dados, children }: { dados: Resultado<T>; children: (valor: T) => ReactNode }) {
  return dados.ok ? children(dados.valor) : <p role="status">Não carregou. Tente novamente.</p>;
}
function Cartao({ titulo, href, children }: { titulo: string; href: string; children: ReactNode }) {
  return <li><h3>{titulo}</h3>{children}<p><Link className="acao secundario" href={href} aria-label={`Ver: ${titulo}`}>Ver</Link></p></li>;
}
export async function Inicio({ area, fontes }: { area: Area; fontes: FontesInicio }) {
  const perfil = perfis[area];
  let conteudo;
  if (area === 'aluno') {
    const notas = await tentar(fontes.notasRecentes);
    conteudo = <><section className="secao" aria-labelledby="aula-titulo"><h2 id="aula-titulo">Sua próxima aula</h2><p>Use a senha informada pelo professor.</p><Link className="acao aula" href="/aluno/aula">Entrar na aula</Link></section>
      <section aria-labelledby="notas-titulo"><h2 id="notas-titulo">Últimas notas publicadas</h2><Fonte dados={notas}>{n => <ListaNotas notas={[...n].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 5)} />}</Fonte><Link className="acao secundario" href="/aluno/notas">Ver todas as notas</Link></section></>;
  } else if (area === 'gestao') {
    const [acolhimento, ia, consentimento, chave] = await Promise.all([tentar(() => fontes.avisos(area)), tentar(fontes.reportesPendentes), tentar(fontes.semConsentimento), tentar(fontes.chavesAtivas)]);
    conteudo = <section aria-labelledby="atencao-titulo"><h2 id="atencao-titulo">O que pede atenção hoje</h2><ul className="perfis">
      <Cartao titulo="Avisos de acolhimento em aberto" href="/gestao/acolhimento"><Fonte dados={acolhimento}>{n => <p><strong className="contagem">{n}</strong> em aberto</p>}</Fonte></Cartao>
      {!(ia.ok && ia.valor === null) && <Cartao titulo="Respostas de IA sem análise" href="/gestao/ia-reportes"><Fonte dados={ia}>{n => <p><strong className="contagem">{n}</strong> sem análise</p>}</Fonte></Cartao>}
      <Cartao titulo="Alunos sem consentimento" href="/gestao/consentimentos"><Fonte dados={consentimento}>{n => <p><strong className="contagem">{n}</strong> sem consentimento vigente para uso pedagógico</p>}</Fonte></Cartao>
      {!(chave.ok && chave.valor === null) && <Cartao titulo="Chave mestra" href="/gestao/professor-ia"><Fonte dados={chave}>{texto => <p>{texto}</p>}</Fonte></Cartao>}
    </ul></section>;
  } else {
    const [dados, acolhimento, revisao] = await Promise.all([tentar(fontes.professor), tentar(() => fontes.avisos(area)), tentar(fontes.provas)]);
    conteudo = <><section aria-labelledby="turmas-titulo"><h2 id="turmas-titulo">Suas turmas nesta semana</h2><Fonte dados={dados}>{d => <>
      {d.erroAula && <p role="status">A aula aberta não carregou. <Link className="acao" href="/professor/aula">Consultar aula</Link></p>}
      {!d.turmas.length ? <p>Nenhuma turma vinculada.</p> : <ul className="perfis">{ordenarTurmas(d.turmas, d.aberta).map(t => <li key={t.id}><h3>{t.nome}</h3>
        <h4>Conteúdo da semana</h4><Fonte dados={t.conteudo}>{itens => itens.length ? <p>{itens.join(" · ")}</p> : <p>Nenhum conteúdo previsto para esta semana.</p>}</Fonte>
        <h4>Última aula</h4><Fonte dados={t.ultima}>{a => a ? <p><time dateTime={a.data}>{formatarDia(a.data)}</time> · {a.presentes} presentes</p> : <p>Nenhuma aula registrada.</p>}</Fonte>
        <p><Link className="acao aula" href={`/professor/aula?turma=${encodeURIComponent(t.id)}`}>{d.aberta === t.id ? 'Voltar para a aula' : 'Abrir aula'}</Link></p>
        <p><Link className="acao secundario" href={`/professor/chamada?turma=${encodeURIComponent(t.id)}`}>Fazer a chamada</Link></p>
      </li>)}</ul>}</>}</Fonte></section>
      <section aria-labelledby="atencao-titulo"><h2 id="atencao-titulo">O que pede atenção hoje</h2><ul className="perfis">
        <Cartao titulo="Avisos de acolhimento em aberto" href="/professor/acolhimento"><Fonte dados={acolhimento}>{n => <p><strong className="contagem">{n}</strong> em aberto</p>}</Fonte></Cartao>
        <Cartao titulo="Provas a revisar" href="/professor/provas"><Fonte dados={revisao}>{n => <p><strong className="contagem">{n}</strong> para revisar</p>}</Fonte></Cartao>
      </ul></section></>;
  }
  return <><h1>{perfil.secao}</h1><p className="introducao">{perfil.resumo}</p>{conteudo}</>;
}
