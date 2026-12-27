import { Vazio } from '../../../../components/estado';
import { HabilidadeBncc } from '../../../../components/habilidade-bncc';
import styles from './componentes.module.css';
import {
  FALTAS_SEGUIDAS_RISCO,
  LIMITE_RISCO_PERCENTUAL,
  MIN_HABILIDADES_RISCO,
  PRESENCA_MINIMA_PERCENTUAL,
  type LinhaHabilidade,
  type LinhaPresenca,
  type LinhaRisco,
  type PainelTurma,
} from "./dominio";

// Gráfico de uma série só: magnitude, então um tom sequencial (azul) e sem legenda.
// O título da seção diz o que é a série. O código e a descrição ficam no rótulo, em
// coluna própria: nunca cobrem a barra. A tabela logo abaixo repete os números.
export function GraficoHabilidades({ linhas }: { linhas: LinhaHabilidade[] }) {
  return (
    <>
      <p className={styles.legenda}>Linha tracejada: limite de risco {LIMITE_RISCO_PERCENTUAL}%.</p>
      <ul className={styles.grafico} aria-label="Barras do gráfico" data-grafico="bncc">
        {linhas.map((linha) => (
          <li key={linha.habilidade} className={styles.linha}>
            <div className={styles.rotulo}>
              <HabilidadeBncc codigo={linha.habilidade} bloco />
            </div>
            <div className={styles.trilho} aria-hidden="true" data-barra="true">
              {linha.percentual === null ? null : (
                <div className={styles.barra} style={{ width: `${Math.max(linha.percentual, 0)}%` }} />
              )}
              <span className={styles.limite} style={{ left: `${LIMITE_RISCO_PERCENTUAL}%` }} />
            </div>
            <strong className={styles.valor}>{linha.percentual === null ? 'Sem dado' : linha.rotulo}</strong>
          </li>
        ))}
      </ul>
    </>
  );
}

export function SecaoHabilidades({ linhas }: { linhas: LinhaHabilidade[] }) {
  return (
    <section aria-labelledby="titulo-habilidades">
      <h2 id="titulo-habilidades">Acerto por habilidade BNCC</h2>
      <p className="introducao">
        Percentual de acerto nas questões objetivas de avaliações confirmadas ou publicadas.
      </p>
      {linhas.length === 0 ? (
        <Estado titulo="Sem provas neste período" detalhe="O acerto aparece quando houver prova confirmada neste período." />
      ) : (
        <>
          <GraficoHabilidades linhas={linhas} />
          <div className="tabela-rolavel" role="region" aria-label="Acerto por habilidade BNCC desta turma" tabIndex={0}><table className="tabela-indicadores">
            <caption>Acerto por habilidade BNCC desta turma</caption>
            <thead>
              <tr>
                <th scope="col">Habilidade</th>
                <th scope="col">Acerto</th>
                <th scope="col">Alunos avaliados</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((linha) => (
                <tr key={linha.habilidade}>
                  <th scope="row"><HabilidadeBncc codigo={linha.habilidade} /></th>
                  <td>{linha.rotulo}</td>
                  <td>{linha.alunos}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </>
      )}
    </section>
  );
}

export function SecaoRisco({ alunos, emRisco }: { alunos: LinhaRisco[]; emRisco: number }) {
  return (
    <section aria-labelledby="titulo-risco">
      <h2 id="titulo-risco">Alunos em risco por habilidade</h2>
      <p className="introducao">
        Em risco: abaixo de {LIMITE_RISCO_PERCENTUAL}% de acerto em pelo menos {MIN_HABILIDADES_RISCO} habilidades.
      </p>
      {alunos.length === 0 ? (
        <Estado titulo="Nenhum aluno avaliado ainda" detalhe="A lista aparece quando houver avaliações corrigidas." />
      ) : (
        <>
          <p>
            <strong>{emRisco}</strong> de {alunos.length} alunos em risco.
          </p>
          <div className="tabela-rolavel" role="region" aria-label="Situação de cada aluno nas habilidades desta turma" tabIndex={0}><table className="tabela-indicadores">
            <caption>Situação de cada aluno nas habilidades desta turma</caption>
            <thead>
              <tr>
                <th scope="col">Aluno</th>
                <th scope="col">Habilidades abaixo do limite</th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              {alunos.map((aluno) => (
                <tr key={aluno.pseudonimo}>
                  <th scope="row">{aluno.pseudonimo}</th>
                  <td>
                    {aluno.habilidadesAbaixo} de {aluno.habilidadesAvaliadas}
                  </td>
                  <td>
                    <Situacao emRisco={aluno.emRisco} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </>
      )}
    </section>
  );
}

function Situacao({ emRisco }: { emRisco: boolean }) {
  return emRisco ? (
    <>
      <span aria-hidden="true">▲ </span>Em risco
    </>
  ) : (
    "Sem risco"
  );
}

export function SecaoPresenca({ geral, alunos }: PainelTurma["presenca"]) {
  return (
    <section aria-labelledby="titulo-presenca">
      <h2 id="titulo-presenca">Presença</h2>
      <p className="introducao">
        Em risco: frequência abaixo de {PRESENCA_MINIMA_PERCENTUAL}% ou {FALTAS_SEGUIDAS_RISCO} faltas seguidas ou mais.
      </p>
      {geral === null ? (
        <Estado titulo="Nenhuma aula registrada ainda" detalhe="A presença aparece quando o professor registrar a primeira aula." />
      ) : (
        <>
          <p>
            Presença da turma: <strong>{geral.rotulo}</strong>. <strong>{geral.alunosEmRisco}</strong> de {geral.alunos}{" "}
            alunos em risco por presença.
          </p>
          <div className="tabela-rolavel" role="region" aria-label="Presença de cada aluno nesta turma" tabIndex={0}><table className="tabela-indicadores">
            <caption>Presença de cada aluno nesta turma</caption>
            <thead>
              <tr>
                <th scope="col">Aluno</th>
                <th scope="col">Presença</th>
                <th scope="col">Faltas</th>
                <th scope="col">Faltas seguidas</th>
                <th scope="col">Última falta</th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              {alunos.map((aluno) => (
                <LinhaPresencaView key={aluno.pseudonimo} linha={aluno} />
              ))}
            </tbody>
          </table></div>
        </>
      )}
    </section>
  );
}

function LinhaPresencaView({ linha }: { linha: LinhaPresenca }) {
  return (
    <tr>
      <th scope="row">{linha.pseudonimo}</th>
      <td>{linha.rotuloPercentual}</td>
      <td>{linha.faltas}</td>
      <td>{linha.faltasConsecutivas}</td>
      <td>{linha.ultimaFalta}</td>
      <td>
        <Situacao emRisco={linha.emRisco} />
        {linha.motivos.length > 0 ? <span className="motivo">: {linha.motivos.join("; ")}</span> : null}
      </td>
    </tr>
  );
}

export function PainelTurmaView({ painel }: { painel: PainelTurma }) {
  return (
    <>
      <SecaoHabilidades linhas={painel.habilidades} />
      <SecaoRisco alunos={painel.risco} emRisco={painel.alunosEmRiscoHabilidades} />
      <SecaoPresenca geral={painel.presenca.geral} alunos={painel.presenca.alunos} />
    </>
  );
}

export function Estado({ titulo, detalhe }: { titulo: string; detalhe: string }) {
  return (
    <Vazio>
      <span className="estado-marca" aria-hidden="true">—</span>
      <h3>{titulo}</h3>
      <p>{detalhe}</p>
    </Vazio>
  );
}
