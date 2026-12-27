'use client';
import { useFocoErro } from '../../../../components/envio-formulario';
import { useState, useTransition } from 'react';
import { corrigirPresencaAcao } from './acoes';
import {
  estadoDaPresenca, formatarDia, horaDaAula, resumoDaChamada, nomesIndisponiveis, situacaoDe, situacoesIndisponiveis,
  SITUACOES, voltaSemMesa, type AulaNaChamadaView,
} from './dominio';
import type { SituacaoDaPresenca } from '../../../../../../packages/server/src/sala/tipos';
import type { TurmaDoProfessor } from '../aula/dominio';
import { BaixarPlanilha } from '../../../../lib/planilha/botao';
import css from './chamada.module.css';

function textoDaCorrecao(situacao: SituacaoDaPresenca, nome: string, mesa: number | null): string {
  const onde = situacao === 'presente' || situacao === 'atrasado'
    ? voltaSemMesa({ numeroDaMesa: mesa }) ? ' sem mesa' : ` na mesa ${mesa}`
    : '';
  switch (situacao) {
    case 'presente': return `${nome} marcado presente${onde}.`;
    case 'atrasado': return `${nome} marcado atrasado${onde}.`;
    case 'faltou': return `${nome} marcado com falta.`;
    case 'falta_justificada': return `${nome} marcado com falta justificada.`;
  }
}

export function Painel({ turmas, turmaId, dia, chamadasIniciais }: {
  turmas: TurmaDoProfessor[]; turmaId: string; dia: string; chamadasIniciais: AulaNaChamadaView[];
}) {
  const [chamadas, setChamadas] = useState(chamadasIniciais);
  const [ocupado, comecar] = useTransition();
  const [aviso, setAviso] = useState('');
  const [falhou, setFalhou] = useState(false);
  const [aulaDoAviso, setAulaDoAviso] = useState('');
  // Escolha local enquanto o servidor responde; some quando a lista chega.
  const [escolhas, setEscolhas] = useState<Record<string, SituacaoDaPresenca>>({});
  const erroRef = useFocoErro(!ocupado && falhou && aviso, ocupado);
  const semSituacoes = situacoesIndisponiveis(chamadas);

  const corrigir = (aulaId: string, alunoId: string, situacao: SituacaoDaPresenca, antes: SituacaoDaPresenca, nome: string, mesa: number | null) => {
    const chave = `${aulaId}:${alunoId}`;
    setEscolhas((e) => ({ ...e, [chave]: situacao }));
    comecar(async () => {
      setAulaDoAviso(aulaId); setAviso('');
      const r: Awaited<ReturnType<typeof corrigirPresencaAcao>> = await corrigirPresencaAcao({ turmaId, dia, aulaId, alunoId, situacao, antes }).catch(() => ({ turmas, erro: 'Não foi possível corrigir. Seus filtros continuam selecionados.' }));
      setEscolhas((e) => {
        const proximo = { ...e };
        delete proximo[chave];
        return proximo;
      });
      setFalhou(!!r.erro);
      // Conflito entre abas também devolve a lista recarregada; aplicar sempre.
      if (r.chamadas) setChamadas(r.chamadas);
      if (r.erro) setAviso(r.erro);
      else setAviso(textoDaCorrecao(situacao, nome, mesa));
    });
  };

  return (
    <>
      <section className={css.cartao} aria-labelledby="filtro-titulo">
        <h2 id="filtro-titulo">Escolher turma e dia</h2>
        {turmas.length === 0 ? <p>Você não tem turma com lotação vigente.</p> : (
          <form method="get" className={css.filtros}>
            <div>
              <label htmlFor="turma">Turma</label>
              <select id="turma" name="turma" defaultValue={turmaId} required>
                <option value="">Escolha a turma</option>
                {turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="dia">Dia</label>
              <input id="dia" name="dia" type="date" defaultValue={dia} required />
            </div>
            <button type="submit">Ver chamada</button>
          </form>
        )}
      </section>

      {semSituacoes && (
        <p className={css.alerta}>
          Novas situações ainda não estão disponíveis no banco. Por enquanto, use Presente ou Faltou.
        </p>
      )}
      {nomesIndisponiveis(chamadas) && (
        <p className={css.alerta} role="status">
          O banco ainda não manda o nome de quem saiu da turma. Esses alunos aparecem como "Aluno".
        </p>
      )}
      <p className={css.regra}>Atrasado conta como presente; falta justificada conta como falta e aparece separada.</p>
      <p className={css.regra}>Não escreva motivo de saúde.</p>

      {chamadas.length > 0 && <BaixarPlanilha url={`/professor/chamada/planilha?${new URLSearchParams({ turma: turmaId, dia })}`} nome="chamada.csv" />}
      {!turmaId ? <section className={css.cartao}><p>Escolha a turma e o dia para ver a chamada.</p></section>
        : chamadas.length === 0 ? (
          <section className={css.cartao} aria-live="polite">
            <h2>Nenhuma aula neste dia</h2>
            <p>Abra a aula em <a href="/professor/aula">Abrir aula</a> e a chamada aparece aqui.</p>
          </section>
        ) : chamadas.map((aula, indice) => {
          const resumo = resumoDaChamada(aula);
          return (
            <section key={aula.aulaId} className={css.cartao}
              aria-label={`Aula ${indice + 1} das ${horaDaAula(aula.abertaEm)} · ${formatarDia(aula.abertaEm)}`}>
              <h2>Aula das {horaDaAula(aula.abertaEm)} · {formatarDia(aula.abertaEm)}</h2>
              <p className={css.resumo}>
                {resumo.presentes} presente{resumo.presentes === 1 ? '' : 's'} ·{' '}
                {resumo.ausentes} ausente{resumo.ausentes === 1 ? '' : 's'}
                {resumo.atrasados > 0 ? ` · ${resumo.atrasados} atrasado${resumo.atrasados === 1 ? '' : 's'}` : ''}
                {resumo.justificadas > 0 ? ` · ${resumo.justificadas} falta${resumo.justificadas === 1 ? '' : 's'} justificada${resumo.justificadas === 1 ? '' : 's'}` : ''}
                {resumo.semMesa > 0 ? ` · ${resumo.semMesa} sem mesa` : ''}.
              </p>
              <p>Correção até {formatarDia(aula.corrigivelAte)}.</p>
              <p ref={aulaDoAviso === aula.aulaId ? erroRef : undefined} tabIndex={-1} role="status" aria-live="polite" className={css.aviso}>{aulaDoAviso === aula.aulaId ? aviso : ""}</p>
              <ul className={css.lista}>
                {aula.alunos.map((aluno) => {
                  const antes = situacaoDe(aluno);
                  const escolhida = escolhas[`${aula.aulaId}:${aluno.alunoId}`] ?? antes;
                  return (
                    <li key={aluno.alunoId} className={css.linha}>
                      <span className={css.nome}>{aluno.nome}</span>
                      <span className={css.estado}>{estadoDaPresenca(aluno)}</span>
                      <select className={css.situacao} aria-label={`Situação de ${aluno.nome}`}
                        value={escolhida} disabled={ocupado}
                        onChange={(e) => corrigir(aula.aulaId, aluno.alunoId, e.target.value as SituacaoDaPresenca, antes, aluno.nome, aluno.numeroDaMesa)}>
                        {SITUACOES.map((s) => (
                          <option key={s.valor} value={s.valor}
                            disabled={semSituacoes && (s.valor === 'atrasado' || s.valor === 'falta_justificada')}>
                            {s.rotulo}
                          </option>
                        ))}
                      </select>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
    </>
  );
}
