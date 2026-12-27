import { lerPeriodo, periodoPadrao, rotuloPeriodo, parametrosPeriodo, AVISO_FUNCAO, funcaoAusente, type Periodo } from '../../../(gestao)/gestao/indicadores/periodo';
import { PeriodoForm } from './periodo-form';
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Erro } from '../../../../components/estado';
import { escolherModo } from "../../../../lib/sessao/modo";
import { criarClienteServidor, obterSessao } from "../../../../lib/sessao/servidor";
import { ProvasSupabase } from "../../../../../../packages/server/src/provas/supabase";
import { montarPainel, resolverTurma, rotuloDaTurma, type PainelTurma } from "./dominio";
import { adaptarIndicadores, repositorioPadrao } from "./repositorio";
import { carregarTurmas } from "./turmas";
import { Estado, PainelTurmaView } from "./componentes";
import { FocoAoTrocarDeTurma, SeletorTurma } from "./seletor-turma";

export const metadata: Metadata = { title: "Indicadores · Professor" };
export const dynamic = 'force-dynamic';

async function carregarPainel(turmaId: string, periodo: Periodo): Promise<{ painel?: PainelTurma; erro?: string }> {
  try {
    if (escolherModo() === 'memoria') return { painel: await montarPainel(repositorioPadrao, turmaId) };
    const sessao = await obterSessao();
    if (!sessao || sessao.perfil !== 'professor') return { erro: 'Sem permissão para consultar esta turma.' };
    const cliente = await criarClienteServidor();
    if (!cliente) return { erro: 'Conexão indisponível.' };
    // Detecta a 0063 ausente antes de chamar RPCs antigas que ignorariam as datas.
    const prova = await cliente.rpc('indicadores_turma_habilidade_periodo', { p_inicio: periodo.inicio, p_fim: periodo.fim }).eq('turma_id', turmaId).limit(1);
    if (prova.error) throw prova.error;
    const recortado = { rpc: (funcao: string, args: Record<string, unknown>) => cliente.rpc(funcao, {
      ...args, p: { ...(args.p as Record<string, unknown>), inicio: periodo.inicio, fim: periodo.fim },
    }) };
    return { painel: await montarPainel(adaptarIndicadores(new ProvasSupabase(recortado)), turmaId) };
  } catch (erro) {
    if (funcaoAusente(erro)) return { erro: AVISO_FUNCAO };
    return { erro: 'Não foi possível consultar a turma. Confira seu acesso e tente novamente.' };
  }
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { turma } = params;
  let periodo: Periodo;
  try { periodo = lerPeriodo(new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === 'string'))); }
  catch { return <><h1>Indicadores da turma</h1><p role="alert">Confira as datas do período.</p><PeriodoForm inicial={periodoPadrao()} turma={typeof turma === 'string' ? turma : ''} /></>; }
  const pedida = typeof turma === 'string' ? turma : '';
  const { turmas, erro: erroLista } = await carregarTurmas();
  const tentarNovamente = (turmaId?: string) => (
    <a href={turmaId ? `/professor/indicadores?${new URLSearchParams({ turma: turmaId, ...parametrosPeriodo(periodo) })}` : '/professor/indicadores'}>
      Tentar novamente
    </a>
  );

  let conteudo: ReactNode;
  if (erroLista) {
    conteudo = (
      <Erro tentarNovamente={tentarNovamente()}>
        <h2>Indicadores indisponíveis</h2>
        <p>{erroLista}</p>
      </Erro>
    );
  } else if (turmas.length === 0) {
    conteudo = (
      <Estado
        titulo="Nenhuma turma com lotação vigente"
        detalhe="Peça à escola para conferir sua lotação e o período."
      />
    );
  } else {
    const { turma: escolhida, erro: erroTurma } = resolverTurma(turmas, pedida);
    const seletor = turmas.length > 1 ? (
      <SeletorTurma
        turmas={turmas.map((t) => ({ id: t.id, rotulo: rotuloDaTurma(t) }))}
        turmaId={escolhida?.id ?? ''}
        periodo={periodo}
      />
    ) : null;

    if (!escolhida) {
      conteudo = erroTurma ? (
        <>
          <div data-foco-ao-trocar tabIndex={-1}>
            <Erro tentarNovamente={tentarNovamente()}>
              <h2>Turma não encontrada</h2>
              <p>{erroTurma}</p>
            </Erro>
          </div>
          {seletor}
        </>
      ) : seletor;
    } else {
      const { painel, erro } = await carregarPainel(escolhida.id, periodo);
      conteudo = (
        <>
          {seletor}
          {erro ? (
            <div data-foco-ao-trocar tabIndex={-1}>
              <Erro tentarNovamente={tentarNovamente(escolhida.id)}>
                <h2>Indicadores indisponíveis</h2>
                <p>{erro}</p>
              </Erro>
            </div>
          ) : painel ? (
            <>
              <h2 id="titulo-painel" tabIndex={-1}>{rotuloDaTurma(escolhida)}</h2>
              <p>{rotuloPeriodo(periodo)}</p><PainelTurmaView painel={painel} />
            </>
          ) : null}
        </>
      );
    }
  }

  return (
    <>
      <h1>Indicadores da turma</h1>
      <PeriodoForm key={JSON.stringify(periodo)} inicial={periodo} turma={pedida} />
      {conteudo}
      <FocoAoTrocarDeTurma />
    </>
  );
}
